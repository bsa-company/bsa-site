import { defineRouting } from "next-intl/routing";

/**
 * Routage multilingue.
 * - FR par défaut, sans préfixe : `/`, `/sourcing`, `/entreprises`, `/entreprises/votre-logo`
 * - EN préfixé, avec URL traduites : `/en`, `/en/sourcing`, `/en/business`, `/en/business/your-logo`
 *
 * Les clés de `pathnames` sont les dossiers de `app/[locale]/`.
 */
export const routing = defineRouting({
  locales: ["fr", "en"],
  defaultLocale: "fr",
  localePrefix: "as-needed",
  // L'URL est la seule source de vérité : pas de redirection selon le navigateur,
  // donc pas de cookie de langue (rien à déclarer côté RGPD).
  localeDetection: false,
  localeCookie: false,
  // Les balises hreflang sont produites dans les métadonnées et le sitemap.
  alternateLinks: false,
  pathnames: {
    "/": "/",
    "/sourcing": "/sourcing",
    // Pages rayons : le segment est localisé par lib/rayons.ts (`/sourcing/epicerie-salee`, `/en/sourcing/savoury-grocery`).
    "/sourcing/[rayon]": "/sourcing/[rayon]",
    "/entreprises": { fr: "/entreprises", en: "/business" },
    // Configurateur « Votre logo partout » (route statique, prioritaire sur les pages pôles).
    "/entreprises/votre-logo": { fr: "/entreprises/votre-logo", en: "/business/your-logo" },
    // Pages pôles : le segment est localisé par lib/pole-slugs.ts (`/entreprises/fournitures`, `/en/business/office-supplies`).
    "/entreprises/[pole]": { fr: "/entreprises/[pole]", en: "/business/[pole]" },
    // Partie goodies (session 12, cahier des pages d'Isaac, table C6). Routes statiques, prioritaires sur [pole].
    "/entreprises/catalogue": { fr: "/entreprises/catalogue", en: "/business/catalogue" },
    "/entreprises/catalogue/[famille]": { fr: "/entreprises/catalogue/[famille]", en: "/business/catalogue/[famille]" },
    "/entreprises/catalogue/[famille]/[objet]": {
      fr: "/entreprises/catalogue/[famille]/[objet]",
      en: "/business/catalogue/[famille]/[objet]",
    },
    "/entreprises/ma-selection": { fr: "/entreprises/ma-selection", en: "/business/my-selection" },
    "/entreprises/sur-mesure": { fr: "/entreprises/sur-mesure", en: "/business/custom-made" },
    "/entreprises/kits-d-accueil": { fr: "/entreprises/kits-d-accueil", en: "/business/welcome-kits" },
    "/entreprises/seminaires-et-evenements": { fr: "/entreprises/seminaires-et-evenements", en: "/business/seminars-and-events" },
    "/entreprises/salons-professionnels": { fr: "/entreprises/salons-professionnels", en: "/business/trade-shows" },
    "/entreprises/cadeaux-de-fin-d-annee": { fr: "/entreprises/cadeaux-de-fin-d-annee", en: "/business/end-of-year-gifts" },
    "/entreprises/cadeaux-d-affaires": { fr: "/entreprises/cadeaux-d-affaires", en: "/business/corporate-gifts" },
    "/entreprises/achats-et-conformite": {
      fr: "/entreprises/achats-et-conformite",
      en: "/business/procurement-and-compliance",
    },
    "/entreprises/catalogue-a-vos-couleurs": {
      fr: "/entreprises/catalogue-a-vos-couleurs",
      en: "/business/catalogue-in-your-colours",
    },
    "/entreprises/mon-espace": { fr: "/entreprises/mon-espace", en: "/business/client-area" },
    "/guides": "/guides",
    "/guides/plafond-urssaf-cadeaux-salaries": {
      fr: "/guides/plafond-urssaf-cadeaux-salaries",
      en: "/guides/urssaf-limit-employee-gifts",
    },
    "/guides/tva-cadeaux-d-affaires": { fr: "/guides/tva-cadeaux-d-affaires", en: "/guides/vat-on-corporate-gifts" },
    "/guides/bon-a-tirer-bat": { fr: "/guides/bon-a-tirer-bat", en: "/guides/print-proof-bat" },
    "/mentions-legales": { fr: "/mentions-legales", en: "/legal-notice" },
    "/confidentialite": { fr: "/confidentialite", en: "/privacy" },
  },
});

export type Locale = (typeof routing.locales)[number];
export type AppPathname = keyof typeof routing.pathnames;
/** Chemins sans paramètre (utilisables directement comme `href`). */
export type StaticPathname = Exclude<AppPathname, `${string}[${string}]${string}`>;
