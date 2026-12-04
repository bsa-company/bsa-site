import fr from "@/messages/fr.json";
import { decodePack } from "@/lib/configurateur/pack";
import { devisEntreprisesSchema } from "@/lib/devis/entreprises-schema";
import { devisSchema } from "@/lib/devis/schema";
import { checkAttachment, extensionOf, LOGO_FORMATS, LOGO_MAX_BYTES } from "@/lib/formulaires/fichier";
import { MIN_DELAY_MS, SERVER_TIMEOUT_MS, type FormKind } from "@/lib/formulaires/envoi";
import { oneShotSchema } from "@/lib/formulaires/oneshot-schema";

/**
 * Côté serveur uniquement (route /api/formulaires) : contrôle de la demande, mise en forme pour le Google Sheet
 * (libellés en français quelle que soit la langue du visiteur, colonne « Langue » à part), relais vers Apps Script.
 * L'URL du script et le secret ne vivent que dans les variables d'environnement (jamais dans le dépôt, qui est public).
 */

/** Mode serveur actif : les deux variables sont définies (sinon, mode de secours : e-mail pré-rempli). */
export function formsServerMode(): boolean {
  return Boolean(process.env.APPS_SCRIPT_URL && process.env.APPS_SCRIPT_SECRET);
}

/** Anti-injection de formules : une valeur qui commence par =, +, -, @ (ou tabulation, retour) reçoit une apostrophe. */
export function sanitizeCell(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

/** Champs envoyés au script : clés = colonnes de l'onglet (voir apps-script/Code.gs, `ONGLETS`). */
export type SheetFields = Record<string, string>;

export type ScriptLogo = { name: string; mimeType: string; base64: string };

export type Prepared =
  | { kind: "spam" }
  | { kind: "invalid" }
  | { kind: "ok"; form: FormKind; fields: SheetFields; logo: ScriptLogo | null; logoStatus: "saved" | "rejected" | "none" };

const str = (value: unknown, max = 500) => (typeof value === "string" ? value.slice(0, max) : "");
const clean = (fields: Record<string, string>): SheetFields =>
  Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, sanitizeCell(value.trim())]));

/** AAAA-MM-JJ → JJ/MM/AAAA. */
function frenchDate(iso: string): string {
  const [year, month, day] = iso.split("-");
  return iso ? `${day}/${month}/${year}` : "";
}

/** Pack du configurateur, lisible : « Mug (Face) : 50 » par ligne. */
export function formatPack(pack: string): string {
  return decodePack(pack)
    .map((item) => {
      const name = fr.configurateur.products[item.product].name;
      const placement = fr.configurateur.placements[item.placement];
      return `${name} (${placement}) : ${item.quantity > 0 ? item.quantity : "quantité à préciser"}`;
    })
    .join("\n");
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

/** Logo joint : 3 Mo au maximum, format et signature réelle contrôlés. Refusé = la demande part sans lui. */
function prepareLogo(raw: unknown): { logo: ScriptLogo | null; status: "saved" | "rejected" | "none" } {
  if (!raw || typeof raw !== "object") return { logo: null, status: "none" };
  const { name, base64 } = raw as { name?: unknown; base64?: unknown };
  if (typeof name !== "string" || typeof base64 !== "string" || !base64) return { logo: null, status: "rejected" };
  // Taille décodée estimée avant de décoder (évite d'allouer un très gros tampon pour rien).
  if ((base64.length * 3) / 4 > LOGO_MAX_BYTES + 4) return { logo: null, status: "rejected" };
  const bytes = Buffer.from(base64, "base64");
  if (checkAttachment(name, bytes.length, new Uint8Array(bytes.subarray(0, 1024)))) return { logo: null, status: "rejected" };
  const extension = extensionOf(name)!;
  return {
    logo: { name: safeFileName(name), mimeType: LOGO_FORMATS[extension], base64: bytes.toString("base64") },
    status: "saved",
  };
}

/** Contrôle complet d'une demande reçue par la route. */
export function prepareSubmission(body: unknown): Prepared {
  if (!body || typeof body !== "object") return { kind: "invalid" };
  const payload = body as Record<string, unknown>;
  // Anti-spam : champ piège rempli ou envoi moins de 3 s après l'affichage → « succès » sans rien enregistrer.
  if (str(payload.website)) return { kind: "spam" };
  if (typeof payload.elapsed !== "number" || !(payload.elapsed >= MIN_DELAY_MS)) return { kind: "spam" };

  const langue = payload.locale === "en" ? "EN" : "FR";
  const page = str(payload.page);

  switch (payload.form) {
    case "sourcing": {
      const result = devisSchema.safeParse(payload.data);
      if (!result.success) return { kind: "invalid" };
      const devis = result.data;
      return {
        kind: "ok",
        form: "sourcing",
        logo: null,
        logoStatus: "none",
        fields: clean({
          langue,
          nom: devis.name,
          societe: devis.company,
          enseigne: devis.retailer,
          email: devis.email,
          telephone: devis.phone,
          rayon: fr.rayons[devis.rayon],
          type: fr.devis.types[devis.type],
          volumes: devis.volumes,
          message: devis.message,
          page,
        }),
      };
    }
    case "entreprises": {
      const result = devisEntreprisesSchema.safeParse(payload.data);
      if (!result.success) return { kind: "invalid" };
      const devis = result.data;
      const { logo, status } = prepareLogo(payload.logo);
      return {
        kind: "ok",
        form: "entreprises",
        logo,
        logoStatus: status,
        fields: clean({
          langue,
          nom: devis.name,
          societe: devis.company,
          fonction: devis.role,
          email: devis.email,
          telephone: devis.phone,
          salaries: fr.devisEntreprises.headcounts[devis.headcount],
          poles: devis.poles.map((pole) => fr.devisEntreprises.poles[pole]).join(", "),
          produits: devis.products,
          quantites: formatPack(str(payload.pack, 400)),
          date: frenchDate(devis.date),
          message: devis.message,
          logo: status === "rejected" ? "Fichier refusé (format ou taille) : à demander au client" : "",
          page,
        }),
      };
    }
    case "oneshot": {
      const result = oneShotSchema.safeParse(payload.data);
      if (!result.success) return { kind: "invalid" };
      const inscription = result.data;
      return {
        kind: "ok",
        form: "oneshot",
        logo: null,
        logoStatus: "none",
        fields: clean({
          langue,
          email: inscription.email,
          nom: inscription.name,
          societe: inscription.company,
          enseigne: inscription.retailer,
          page,
        }),
      };
    }
    default:
      return { kind: "invalid" };
  }
}

export type ScriptResult = { ok: true } | { ok: false; reason: "envoi" | "timeout" };

/**
 * Relais vers le script Apps Script publié en application web. Apps Script ne lit pas les en-têtes HTTP : le secret
 * voyage dans le corps (HTTPS). Le script répond par une redirection 302 vers googleusercontent.com, suivie en GET
 * (comportement standard de fetch), qui renvoie le JSON `{ ok: true }` ou `{ ok: false, error }`.
 */
export async function forwardToScript(prepared: Extract<Prepared, { kind: "ok" }>): Promise<ScriptResult> {
  const url = process.env.APPS_SCRIPT_URL;
  const secret = process.env.APPS_SCRIPT_SECRET;
  if (!url || !secret) return { ok: false, reason: "envoi" };
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ secret, form: prepared.form, fields: prepared.fields, logo: prepared.logo }),
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(SERVER_TIMEOUT_MS),
    });
    const text = await response.text();
    let json: { ok?: unknown; error?: unknown } | null = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    if (response.ok && json?.ok === true) return { ok: true };
    console.error("[formulaires] Apps Script a refusé la demande :", response.status, json?.error ?? text.slice(0, 200));
    return { ok: false, reason: "envoi" };
  } catch (error) {
    const timeout = (error as Error)?.name === "TimeoutError" || (error as Error)?.name === "AbortError";
    console.error("[formulaires] Apps Script injoignable :", timeout ? "délai dépassé" : (error as Error)?.message);
    return { ok: false, reason: timeout ? "timeout" : "envoi" };
  }
}
