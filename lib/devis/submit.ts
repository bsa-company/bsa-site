import type { DevisEntreprises } from "@/lib/devis/entreprises-schema";
import type { Devis } from "@/lib/devis/schema";
import { currentPage, fileToBase64, postForm, type FormPayload } from "@/lib/formulaires/envoi";
import type { OneShot } from "@/lib/formulaires/oneshot-schema";
import { site } from "@/lib/site";

/**
 * Envoi des formulaires (devis Sourcing, devis Entreprises, inscription One Shot) — point unique.
 *
 * - **Mode serveur** (session 4) : si `APPS_SCRIPT_URL` et `APPS_SCRIPT_SECRET` sont définis sur Vercel
 *   (`serverMode`, lu au build par les composants serveur), POST vers `/api/formulaires`, qui revalide avec les
 *   schémas zod et relaie vers le script Google Apps Script du compte contact@ (Google Sheet, logo dans Drive,
 *   e-mail d'alerte).
 * - **Mode de secours** (variables absentes, ou route qui répond « non configurée ») : e-mail pré-rempli (mailto)
 *   avec toutes les réponses, comme avant la session 4. Le site n'est jamais cassé.
 */

export type SendOptions = {
  serverMode: boolean;
  /** Moment de l'affichage du formulaire (anti-spam : 3 s au minimum). */
  startedAt: number;
  /** Valeur du champ piège invisible. */
  honeypot: string;
};

export type DevisResult = { ok: true; channel: "mailto" | "serveur" } | { ok: false; reason: "envoi" | "timeout" };

export type DevisContext = {
  locale: string;
  /** Libellés traduits, pour un e-mail lisible (nom des champs, du rayon, du type). */
  labels: {
    subject: string;
    intro: string;
    fields: Record<keyof Devis, string>;
    rayon: string;
    type: string;
  };
};

const colonFor = (locale: string) => (locale === "fr" ? " :" : ":");

export function buildDevisEmail(devis: Devis, { locale, labels }: DevisContext): { subject: string; body: string } {
  // Typographie : « Nom : … » en français, "Name: …" en anglais.
  const colon = colonFor(locale);
  const line = (field: keyof Devis, value: string) => `${labels.fields[field]}${colon} ${value || "—"}`;
  const body = [
    labels.intro,
    "",
    line("name", devis.name),
    line("company", devis.company),
    line("retailer", devis.retailer),
    line("email", devis.email),
    line("phone", devis.phone),
    line("rayon", labels.rayon),
    line("type", labels.type),
    line("volumes", devis.volumes),
    "",
    `${labels.fields.message}${colon}`,
    devis.message,
  ].join("\n");
  return { subject: labels.subject, body };
}

/** E-mail pré-rempli (mode de secours). */
function openMailto({ subject, body }: { subject: string; body: string }): DevisResult {
  try {
    window.location.href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return { ok: true, channel: "mailto" };
  } catch {
    return { ok: false, reason: "envoi" };
  }
}

/** Canal d'envoi commun aux trois formulaires. */
async function sendRequest(
  mail: { subject: string; body: string },
  options: SendOptions,
  payload: () => Promise<FormPayload>,
): Promise<DevisResult> {
  if (!options.serverMode) return openMailto(mail);
  let body: FormPayload;
  try {
    body = await payload();
  } catch {
    return { ok: false, reason: "envoi" };
  }
  const response = await postForm(body, options.startedAt);
  if (response.ok) return { ok: true, channel: "serveur" };
  // Route déployée sans les variables : on retombe sur l'e-mail pré-rempli.
  if (response.reason === "fallback") return openMailto(mail);
  return { ok: false, reason: response.reason === "timeout" ? "timeout" : "envoi" };
}

const meta = (locale: string, options: SendOptions) => ({
  locale,
  page: currentPage(),
  elapsed: 0, // mesuré au moment du POST (postForm)
  website: options.honeypot,
});

export async function submitDevis(devis: Devis, context: DevisContext, options: SendOptions): Promise<DevisResult> {
  return sendRequest(buildDevisEmail(devis, context), options, async () => ({
    form: "sourcing",
    ...meta(context.locale, options),
    data: devis,
  }));
}

/* ---------- Devis Entreprises (session 3, envoi du logo en session 4) ---------- */

export type DevisEntreprisesContext = {
  locale: string;
  labels: {
    subject: string;
    intro: string;
    /** Ligne « Logo : en pièce jointe. » (mode de secours : le logo est à joindre à l'e-mail). */
    logo: string;
    fields: Record<keyof DevisEntreprises, string>;
    headcount: string;
    poles: string;
    /** Date souhaitée, au format lisible (JJ/MM/AAAA). */
    date: string;
  };
};

export function buildDevisEntreprisesEmail(
  devis: DevisEntreprises,
  { locale, labels }: DevisEntreprisesContext,
): { subject: string; body: string } {
  const colon = colonFor(locale);
  const line = (field: keyof DevisEntreprises, value: string) => `${labels.fields[field]}${colon} ${value || "—"}`;
  const body = [
    labels.intro,
    "",
    line("name", devis.name),
    line("company", devis.company),
    line("role", devis.role),
    line("email", devis.email),
    line("phone", devis.phone),
    line("headcount", labels.headcount),
    line("poles", labels.poles),
    line("date", labels.date),
    "",
    `${labels.fields.products}${colon}`,
    devis.products || "—",
    "",
    `${labels.fields.message}${colon}`,
    devis.message || "—",
    "",
    labels.logo,
  ].join("\n");
  return { subject: labels.subject, body };
}

export async function submitDevisEntreprises(
  devis: DevisEntreprises,
  context: DevisEntreprisesContext,
  options: SendOptions & { pack: string; logo: File | null },
): Promise<DevisResult> {
  return sendRequest(buildDevisEntreprisesEmail(devis, context), options, async () => ({
    form: "entreprises",
    ...meta(context.locale, options),
    data: devis,
    pack: options.pack,
    logo: options.logo
      ? {
          name: options.logo.name,
          type: options.logo.type,
          size: options.logo.size,
          base64: await fileToBase64(options.logo),
        }
      : null,
  }));
}

/* ---------- Inscription One Shot (session 4) ---------- */

export type OneShotContext = {
  locale: string;
  labels: { subject: string; intro: string; fields: Record<"email" | "name" | "company" | "retailer", string> };
};

export function buildOneShotEmail(values: OneShot, { locale, labels }: OneShotContext): { subject: string; body: string } {
  const colon = colonFor(locale);
  const line = (field: keyof OneShotContext["labels"]["fields"], value: string) =>
    `${labels.fields[field]}${colon} ${value || "—"}`;
  const body = [
    labels.intro,
    "",
    line("email", values.email),
    line("name", values.name),
    line("company", values.company),
    line("retailer", values.retailer),
  ].join("\n");
  return { subject: labels.subject, body };
}

export async function submitOneShot(values: OneShot, context: OneShotContext, options: SendOptions): Promise<DevisResult> {
  return sendRequest(buildOneShotEmail(values, context), options, async () => ({
    form: "oneshot",
    ...meta(context.locale, options),
    data: values,
  }));
}
