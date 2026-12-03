import type { Devis } from "@/lib/devis/schema";
import { site } from "@/lib/site";

/**
 * Envoi d'une demande de devis — SEUL point à modifier à la session 4.
 *
 * Aujourd'hui : ouvre un e-mail pré-rempli (mailto) adressé à BSA, avec toutes les réponses.
 * Session 4 : remplacer le corps de `submitDevis` par l'appel au serveur (route ou action serveur
 * qui revalide avec `devisSchema`, enregistre dans Supabase et prévient BSA). La signature et le
 * résultat restent les mêmes : le formulaire n'a rien à changer.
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

export async function submitDevis(devis: Devis, context: DevisContext): Promise<DevisResult> {
  try {
    const { subject, body } = buildDevisEmail(devis, context);
    const href = `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    window.location.href = href;
    return { ok: true, channel: "mailto" };
  } catch {
    return { ok: false, reason: "envoi" };
  }
}
