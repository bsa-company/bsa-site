import "server-only";
import en from "@/messages/en.json";
import fr from "@/messages/fr.json";
import { IsoDate, SiteRequest } from "@/lib/bsa/contract";
import { callBsa, visitorIpOf, type BsaAnswer } from "@/lib/bsa/client";
import { sendToScript, type ScriptLogo } from "@/lib/demande/courriel";
import {
  CONTRACT_TO_FIELD,
  FIELDS_BY_TYPE,
  POLES,
  REF_RE,
  REQUEST_TYPES,
  fieldsOf,
  todayInParis,
  validateAll,
  type DemandePayload,
  type Field,
  type FieldError,
  type Headcount,
  type ItemPayload,
  type PackPayload,
  type RequestType,
  type TextField,
  type Values,
} from "@/lib/demande/regles";
import { checkAttachment, extensionOf, LOGO_FORMATS, LOGO_MAX_BYTES } from "@/lib/formulaires/fichier";
import { getCatalogue } from "@/lib/goodies/catalogue";
import { PLATFORM_ON, PRIVACY_NOTICE_VERSION } from "@/lib/goodies/config";
import { MIN_DELAY_MS } from "@/lib/formulaires/envoi";

/**
 * Route /api/demande (cahier des pages, B7) : reçoit le formulaire unique (multipart), le valide avec les règles du
 * navigateur puis le contrat, et l'envoie :
 * - phase 1 (`PLATFORM_ON` faux) : au script Google (« e-mail de secours », onglet « Demandes Entreprises ») ;
 * - phase 2 : à la plateforme BSA (logo d'abord, puis la demande, signées), avec le script Google en secours.
 * Le navigateur ne parle jamais à la plateforme. Aucune donnée personnelle dans les journaux.
 */

export type ApiReply =
  | { ok: true }
  | { ok: false; error: "rate" | "send" | "fallback" | "invalid" }
  | { ok: false; errors: { field: Field | "summary" | "general"; message: string }[] };

export type Outcome = { status: number; body: ApiReply };

const reply = (status: number, body: ApiReply): Outcome => ({ status, body });

/* ------------------------------------------------------------------------------------------------------------------ */

function message(lang: "fr" | "en", error: FieldError): string {
  const errors = (lang === "en" ? en : fr).demande.errors;
  const text = errors[error.key];
  if (error.max === undefined) return text;
  const n = new Intl.NumberFormat(lang === "en" ? "en-GB" : "fr-FR").format(error.max).replace(/\u202f/g, "\u00a0");
  return text.replace("{n}", n);
}

const text = (form: FormData, name: string, max = 4000) => {
  const value = form.get(name);
  return typeof value === "string" ? value.slice(0, max) : "";
};
const orNull = (value: string) => (value.trim() === "" ? null : value.trim());

function parseItems(raw: string): ItemPayload[] | "invalide" {
  if (!raw.trim()) return [];
  try {
    const value = JSON.parse(raw) as unknown;
    if (!Array.isArray(value) || value.length > 50) return "invalide";
    const items: ItemPayload[] = [];
    for (const entry of value) {
      const { ref, qty } = (entry ?? {}) as { ref?: unknown; qty?: unknown };
      if (typeof ref !== "string" || !REF_RE.test(ref)) return "invalide";
      if (qty !== null && qty !== undefined && !(Number.isInteger(qty) && (qty as number) >= 1 && (qty as number) <= 1_000_000)) {
        return "invalide";
      }
      if (!items.some((item) => item.ref === ref)) items.push({ ref, qty: (qty as number | null | undefined) ?? null });
    }
    return items;
  } catch {
    return "invalide";
  }
}

function parsePack(raw: string): PackPayload | null | "invalide" {
  if (!raw.trim()) return null;
  try {
    const value = JSON.parse(raw) as Partial<PackPayload>;
    const objects = Array.isArray(value.objects) ? value.objects.filter((key) => typeof key === "string" && /^[A-Za-z0-9_-]{2,40}$/.test(key)) : [];
    if (objects.length < 1 || objects.length > 40) return "invalide";
    if (!["original", "white", "black"].includes(value.logoColor as string)) return "invalide";
    if (!["face", "coeur", "dos"].includes(value.placement as string)) return "invalide";
    const size = value.sizePct;
    if (size !== null && size !== undefined && !(Number.isInteger(size) && size >= 10 && size <= 100)) return "invalide";
    return { objects, logoColor: value.logoColor!, placement: value.placement!, sizePct: size ?? null };
  } catch {
    return "invalide";
  }
}

/** Type réel du fichier, lu dans ses premiers octets (envoi à la plateforme). */
function contentTypeOf(head: Uint8Array, extension: string): string {
  const starts = (bytes: number[]) => bytes.every((byte, index) => head[index] === byte);
  if (starts([0x89, 0x50, 0x4e, 0x47])) return "image/png";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x52, 0x49, 0x46, 0x46])) return "image/webp";
  if (starts([0x25, 0x50, 0x44, 0x46])) return "application/pdf";
  if (starts([0x25, 0x21]) || starts([0xc5, 0xd0, 0xd3, 0xc6])) return "application/postscript";
  return extension === "svg" ? "image/svg+xml" : "application/octet-stream";
}

function safeFileName(name: string): string {
  const extension = extensionOf(name) ?? "bin";
  const base = name
    .replace(/\.[^.]*$/, "")
    .normalize("NFKD")
    .replace(/[^\w .-]+/g, "")
    .trim()
    .slice(0, 80);
  return `${base || "logo"}.${extension}`;
}

type Logo = { name: string; bytes: Buffer; head: Uint8Array; extension: string };

/* ------------------------------------------------------------------------------------------------------------------ */

export async function handleDemande(request: Request): Promise<Outcome> {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return reply(400, { ok: false, error: "invalid" });
  }

  // 1. Champ piège rempli, ou envoi moins de 3 s après l'affichage : « succès » sans rien envoyer.
  if (text(form, "website").trim()) return reply(200, { ok: true });
  const elapsed = Number(text(form, "elapsed"));
  if (!Number.isFinite(elapsed) || elapsed < MIN_DELAY_MS) return reply(200, { ok: true });

  const lang: "fr" | "en" = text(form, "lang") === "en" ? "en" : "fr";
  const type = text(form, "requestType") as RequestType;
  if (!(REQUEST_TYPES as readonly string[]).includes(type)) return reply(400, { ok: false, error: "invalid" });
  const requestId = text(form, "requestId", 60);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId)) {
    return reply(400, { ok: false, error: "invalid" });
  }
  const attempt = text(form, "attempt") === "2" ? 2 : 1;
  const errors: { field: Field | "summary" | "general"; message: string }[] = [];

  // 2. Valeurs du type (les champs absents pour ce type ne sont pas lus).
  const allowed = new Set(fieldsOf(type));
  const values: Values = {
    name: "",
    company: "",
    role: "",
    email: "",
    phone: "",
    companySite: "",
    headcount: "",
    poles: [],
    products: "",
    shippingAddress: "",
    moment: "",
    addresses: "",
    date: "",
    message: "",
  };
  for (const field of allowed) {
    if (field === "poles") values.poles = POLES.filter((pole) => form.getAll("poles").includes(pole));
    else if (field !== "logo") values[field as TextField] = text(form, field);
  }

  // Logo (types qui l'acceptent) : 3 Mo au plus, format et signature réelle.
  let logo: Logo | null = null;
  const file = form.get("logo");
  if (allowed.has("logo") && file instanceof File && file.size > 0) {
    if (file.size > LOGO_MAX_BYTES) errors.push({ field: "logo", message: message(lang, { key: "logoTooLarge" }) });
    else {
      const bytes = Buffer.from(await file.arrayBuffer());
      const head = new Uint8Array(bytes.subarray(0, 1024));
      if (checkAttachment(file.name, file.size, head)) errors.push({ field: "logo", message: message(lang, { key: "logoFormat" }) });
      else logo = { name: safeFileName(file.name), bytes, head, extension: extensionOf(file.name)! };
    }
  }

  // Résumé (sélection, pack, objet). Phase 2 : les lignes qui ne sont plus au catalogue ne partent pas (B5.1), même si la
  // page affichée datait d'avant la dépublication.
  let items = parseItems(text(form, "items", 20_000));
  if (PLATFORM_ON && Array.isArray(items) && items.length) {
    const catalogue = await getCatalogue().catch(() => null);
    if (catalogue) {
      const published = new Set(catalogue.objects.map((object) => object.ref));
      items = items.filter((item) => published.has(item.ref));
    }
  }
  const pack = parsePack(text(form, "pack", 20_000));
  if (items === "invalide" || pack === "invalide") {
    errors.push({ field: "summary", message: message(lang, { key: "summary" }) });
  }
  const summary = text(form, "summary", 6000).trim();

  const fieldErrors = validateAll(type, values, {
    hasLogo: Boolean(logo) || errors.some((error) => error.field === "logo"),
    hasSummary: (Array.isArray(items) && items.length > 0) || (pack !== null && pack !== "invalide"),
    packLinesLength: 0,
    today: todayInParis(),
  });
  for (const [field, error] of Object.entries(fieldErrors)) {
    errors.push({ field: field as Field, message: message(lang, error!) });
  }
  if (errors.length) return reply(400, { ok: false, errors });

  // 3. La demande (contrat, B7) : un champ absent pour le type ou vide part à null.
  const has = (field: Field) => Boolean(FIELDS_BY_TYPE[type][field]);
  const pick = (field: TextField) => (has(field) ? orNull(values[field]) : null);
  const utm: Record<string, string> = {};
  for (const key of ["source", "medium", "campaign", "term", "content"]) {
    const value = orNull(text(form, `utm_${key}`, 150));
    if (value) utm[key] = value;
  }
  const notice = text(form, "privacyNotice", 10);
  const input: DemandePayload = {
    id: requestId,
    type,
    sentAt: new Date().toISOString(),
    lang,
    person: { name: pick("name"), role: pick("role"), email: values.email.trim(), phone: pick("phone") },
    company: { name: pick("company"), website: pick("companySite"), headcount: pick("headcount") as Headcount | null },
    need: {
      message: pick("message"),
      products: pick("products"),
      items: Array.isArray(items) ? items : [],
      pack: pack === "invalide" ? null : pack,
      poles: has("poles") ? values.poles : [],
      neededBy: pick("date"),
      addresses: has("addresses") && values.addresses.trim() ? Number(values.addresses) : null,
      shippingAddress: pick("shippingAddress"),
      moment: pick("moment"),
    },
    origin: {
      page: orNull(text(form, "page", 300)),
      landing: orNull(text(form, "landing", 300)),
      referrer: orNull(text(form, "referrer", 300)),
      utm,
    },
    logoKey: null,
    privacyNotice: IsoDate.safeParse(notice).success ? notice : PRIVACY_NOTICE_VERSION,
  };
  const checked = SiteRequest.safeParse(input);
  if (!checked.success) {
    const contractErrors = checked.error.issues.map((issue) => {
      const known = CONTRACT_TO_FIELD[issue.path.join(".")] as Field | "summary" | undefined;
      const field: Field | "summary" | "general" = known ?? "general";
      return { field, message: field === "general" || field === "summary" ? message(lang, { key: "summary" }) : issue.message };
    });
    return reply(400, { ok: false, errors: contractErrors });
  }

  const scriptLogo: ScriptLogo | null = logo
    ? { name: logo.name, mimeType: LOGO_FORMATS[logo.extension as keyof typeof LOGO_FORMATS], base64: logo.bytes.toString("base64") }
    : null;
  const fallback = async (): Promise<Outcome> => {
    const outcome = await sendToScript({ request: input, summary }, scriptLogo);
    if (outcome === "ok") return reply(200, { ok: true });
    if (outcome === "absent") return reply(503, { ok: false, error: "fallback" });
    return reply(502, { ok: false, error: "send" });
  };

  // 4. Phase 1 : l'« e-mail de secours » (script Google) est le chemin normal.
  if (!PLATFORM_ON) return fallback();

  // 5-7. Phase 2 : plateforme BSA.
  return sendToPlatform(request, input, logo, attempt, lang, fallback);
}

/* ------------------------------------------------------------------------------------------------------------------ */

const DEADLINE_MS = 25_000;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type Answer<T> = BsaAnswer<T>;

/** Appel signé avec 2 nouvelles tentatives (1 s puis 2 s) sur 5xx, absence de réponse ou délai de 8 s ; 25 s au plus. */
async function withRetries<T>(started: number, call: () => Promise<Answer<T>>): Promise<Answer<T>> {
  let answer: Answer<T> = { ok: false, status: 0, error: "aucune réponse" };
  for (const pause of [0, 1000, 2000]) {
    if (pause) {
      if (Date.now() - started + pause > DEADLINE_MS) break;
      await wait(pause);
    }
    try {
      answer = await call();
    } catch {
      answer = { ok: false, status: 0, error: "aucune réponse" };
    }
    if (answer.ok || (answer.status >= 400 && answer.status < 500)) return answer;
    if (Date.now() - started > DEADLINE_MS) break;
  }
  return answer;
}

async function sendToPlatform(
  request: Request,
  input: DemandePayload,
  logo: Logo | null,
  attempt: 1 | 2,
  lang: "fr" | "en",
  fallback: () => Promise<Outcome>,
): Promise<Outcome> {
  const started = Date.now();
  const visitorIp = visitorIpOf(request);
  const rate = (): Promise<Outcome> | Outcome => (attempt === 1 ? reply(429, { ok: false, error: "rate" }) : fallback());

  // Logo d'abord : la clé rendue part dans la demande.
  if (logo) {
    const answer = await withRetries<{ key: string }>(started, () =>
      callBsa<{ key: string }>("POST", "/site/v1/logos", {
        body: logo.bytes,
        contentType: contentTypeOf(logo.head, logo.extension),
        visitorIp,
      }),
    );
    if (answer.ok) input.logoKey = answer.data.key;
    else if (answer.status === 413) return reply(400, { ok: false, errors: [{ field: "logo", message: message(lang, { key: "logoTooLarge" }) }] });
    else if (answer.status === 415) return reply(400, { ok: false, errors: [{ field: "logo", message: message(lang, { key: "logoFormat" }) }] });
    else if (answer.status === 429) return rate();
    else {
      if (answer.status === 401) console.error("site-door 401");
      return fallback();
    }
  }

  const body = Buffer.from(JSON.stringify(input));
  const answer = await withRetries<{ id: string; status: string }>(started, () =>
    callBsa<{ id: string; status: string }>("POST", "/site/v1/demandes", { body, visitorIp }),
  );
  if (answer.ok) return reply(200, { ok: true });
  if (answer.status === 400 && "errors" in answer && answer.errors?.length) {
    const errors = answer.errors.map((error) => {
      const field = CONTRACT_TO_FIELD[error.field];
      return field
        ? { field, message: field === "summary" ? message(lang, { key: "summary" }) : platformFieldMessage(lang, field, error.message) }
        : { field: "general" as const, message: error.message };
    });
    return reply(400, { ok: false, errors });
  }
  if (answer.status === 429) return rate();
  if (answer.status === 401) console.error("site-door 401");
  // 401, 409, 413, 415, 5xx, aucune réponse : envoi de secours.
  return fallback();
}

/** Message d'un champ refusé par la plateforme, dans la langue de la page (B2) : le plus proche de la règle du site. */
function platformFieldMessage(lang: "fr" | "en", field: Field, original: string): string {
  const map: Partial<Record<Field, FieldError>> = {
    name: { key: "nameRequired" },
    company: { key: "companyRequired" },
    email: { key: "emailFormat" },
    phone: { key: "phoneFormat" },
    companySite: { key: "siteFormat" },
    headcount: { key: "headcount" },
    poles: { key: "poles" },
    addresses: { key: "addresses" },
    date: { key: "dateInvalid" },
    shippingAddress: { key: "shippingRequired" },
    logo: { key: "logoFormat" },
  };
  const error = map[field];
  return error ? message(lang, error) : lang === "fr" ? original : message(lang, { key: "summary" });
}
