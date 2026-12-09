/**
 * Coordonnées publiques de BSA Company.
 * Seules les informations déjà publiques sont autorisées ici : le dépôt est PUBLIC.
 */
export const site = {
  name: "BSA Company",
  phone: {
    display: "07 44 79 32 41",
    international: "+33 7 44 79 32 41",
    href: "tel:+33744793241",
  },
  email: "contact@bsa-company.com",
  /** Page LinkedIn « BSA Company » (validée par BSA le 9 décembre 2026) : pied de page, JSON-LD `sameAs`. */
  linkedin: "https://www.linkedin.com/company/bsa-company/",
  /** Numéro WhatsApp (le même que le téléphone), au format international, chiffres seuls. */
  whatsapp: "33744793241",
} as const;

/**
 * Identité légale de l'éditeur (validée par BSA le 9 décembre 2026) : mentions légales, confidentialité,
 * JSON-LD Organization. Les libellés FR / EN sont dans `messages/*.json` → `legal.identity`.
 */
export const company = {
  legalName: "BSA",
  tradeName: "BSA GROUP",
  legalForm: "SARL",
  capital: 163640,
  street: "70 avenue du Général de Gaulle",
  postalCode: "94000",
  city: "Créteil",
  country: "FR",
  siren: "843 831 835",
  rcs: "RCS Créteil",
  vat: "FR90 843 831 835",
  director: "Raphael Ayache",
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

/**
 * Lien WhatsApp avec un message pré-rempli (`common.whatsappMessage`, FR / EN).
 * À ouvrir dans un nouvel onglet (`target="_blank"`, `rel="noopener noreferrer"`).
 */
export function whatsappHref(message: string): string {
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`;
}

export function mailtoHref(subject: string): string {
  return `mailto:${site.email}?subject=${encodeURIComponent(subject)}`;
}

/**
 * Adresse officielle du site (en ligne depuis le 9 décembre 2026) : `bsa-company.com` redirige en 308 vers elle
 * (réglage du domaine sur Vercel). C'est le seul hôte ouvert aux moteurs de recherche (`next.config.ts`).
 */
export const OFFICIAL_HOST = "www.bsa-company.com";

/**
 * URL publique du site : canoniques, hreflang, sitemap, Open Graph (metadataBase), JSON-LD.
 * Toujours l'adresse officielle, quel que soit l'hôte qui sert la page : une page lue sur une URL *.vercel.app
 * désigne ainsi l'adresse officielle comme canonique. `NEXT_PUBLIC_SITE_URL` la remplace (tests seulement).
 * (Plus de repli sur `VERCEL_PROJECT_PRODUCTION_URL` : Vercel y met le domaine le plus court, l'apex, qui redirige.)
 */
export const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? `https://${OFFICIAL_HOST}`).replace(/\/$/, "");

/**
 * Balise robots des pages et robots.txt, fixés au build : indexables dans le build de production
 * (`NEXT_PUBLIC_SITE_ENV=production`, environnement Production de Vercel seulement) ou si `SITE_INDEXABLE=true`.
 * Ce même build est aussi servi par bsa-site-rho.vercel.app : l'en-tête `X-Robots-Tag: noindex, nofollow`, posé
 * par `next.config.ts` sur tout hôte autre que www.bsa-company.com, le garde hors des moteurs (contenu dupliqué).
 */
export const isIndexable = isProductionSite || process.env.SITE_INDEXABLE === "true";
