/**
 * Coordonnées publiques de BSA Company.
 * Seules les informations déjà publiques sont autorisées ici : le dépôt est PUBLIC.
 */
export const site = {
  name: "BSA Company",
  phone: {
    display: "09 70 70 95 26",
    international: "+33 9 70 70 95 26",
    href: "tel:+33970709526",
  },
  email: "contact@bsa-company.com",
  /**
   * TODO-RAPHY : URL exacte de la page LinkedIn « BSA Company ».
   * En attendant, le lien ouvre la recherche LinkedIn sur le nom de la société.
   */
  linkedin: "https://www.linkedin.com/search/results/companies/?keywords=BSA%20Company",
  /**
   * TODO-RAPHY : numéro WhatsApp au format international, chiffres seuls (ex. 336XXXXXXXX).
   * Tant que la valeur n'est pas un numéro, le bouton WhatsApp renvoie vers la section contact.
   */
  whatsapp: "",
} as const;

/**
 * Environnement du site (`NEXT_PUBLIC_SITE_ENV`) : `production` sur le vrai domaine, toute autre valeur
 * (ou rien) pour la prévisualisation. En production, tout ce qui attend encore une information de BSA
 * (« TODO-RAPHY ») est masqué automatiquement : questions de FAQ, lignes des mentions légales.
 */
export const isProductionSite = process.env.NEXT_PUBLIC_SITE_ENV === "production";

/** Texte encore en attente d'une information de BSA. */
export function isTodo(text: string): boolean {
  return text.includes("TODO-RAPHY");
}

/** Numéro affiché : format français en FR, format international en EN. */
export function phoneDisplay(locale: string): string {
  return locale === "fr" ? site.phone.display : site.phone.international;
}

export function whatsappHref(): string | null {
  return /^\d{8,15}$/.test(site.whatsapp) ? `https://wa.me/${site.whatsapp}` : null;
}

export function mailtoHref(subject: string): string {
  return `mailto:${site.email}?subject=${encodeURIComponent(subject)}`;
}

/**
 * URL publique du site.
 * - `NEXT_PUBLIC_SITE_URL` si elle est définie (ex. https://bsa-company.com après la migration) ;
 * - sinon l'URL de production Vercel fournie automatiquement au build ;
 * - sinon localhost.
 */
const vercelProductionHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ??
  (vercelProductionHost ? `https://${vercelProductionHost}` : "http://localhost:3000")
).replace(/\/$/, "");

/**
 * Le site n'est indexable que sur le vrai domaine (ou si SITE_INDEXABLE=true).
 * L'URL de prévisualisation Vercel reste hors des moteurs de recherche.
 */
export const isIndexable =
  process.env.SITE_INDEXABLE === "true" ||
  /(^|\.)bsa-company\.com$/.test(new URL(siteUrl).hostname);
