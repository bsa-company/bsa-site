import type { DevisEntreprises } from "@/lib/devis/entreprises-schema";
import type { Devis } from "@/lib/devis/schema";
import { site } from "@/lib/site";

/**
 * Envoi d'une demande de devis — SEUL point à modifier à la session 4.
 *
 * Aujourd'hui : ouvre un e-mail pré-rempli (mailto) adressé à BSA, avec toutes les réponses
 * (`submitDevis` pour le Sourcing, `submitDevisEntreprises` pour les Entreprises).
 * Session 4 : remplacer le corps de `sendRequest` par l'appel au serveur (route ou action serveur
 * qui revalide avec `devisSchema` / `devisEntreprisesSchema`, enregistre dans Supabase, reçoit le logo
 * en pièce jointe et prévient BSA). Les signatures et le résultat restent les mêmes : les formulaires
 * n'ont rien à changer.
 */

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

export type DevisResult = { ok: true; channel: "mailto" | "serveur" } | { ok: false; reason: "envoi" };

export function buildDevisEmail(devis: Devis, { locale, labels }: DevisContext): { subject: string; body: string } {
  // Typographie : « Nom : … » en français, "Name: …" en anglais.
  const colon = locale === "fr" ? "\u00a0:" : ":";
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

/** Canal d'envoi commun aux deux formulaires (aujourd'hui : e-mail pré-rempli). */
async function sendRequest({ subject, body }: { subject: string; body: string }): Promise<DevisResult> {
  try {
    const href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = href;
    return { ok: true, channel: "mailto" };
  } catch {
    return { ok: false, reason: "envoi" };
  }
}

export async function submitDevis(devis: Devis, context: DevisContext): Promise<DevisResult> {
  return sendRequest(buildDevisEmail(devis, context));
}

/* ---------- Devis Entreprises (session 3) ---------- */

export type DevisEntreprisesContext = {
  locale: string;
  labels: {
    subject: string;
    intro: string;
    /** Ligne « Logo : en pièce jointe. » (l'envoi de fichier arrivera avec Supabase, session 4). */
    logo: string;
    fields: Record<keyof DevisEntreprises, string>;
    headcount: string;
    poles: string;
  };
};

export function buildDevisEntreprisesEmail(
  devis: DevisEntreprises,
  { locale, labels }: DevisEntreprisesContext,
): { subject: string; body: string } {
  const colon = locale === "fr" ? "\u00a0:" : ":";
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
): Promise<DevisResult> {
  return sendRequest(buildDevisEntreprisesEmail(devis, context));
}
