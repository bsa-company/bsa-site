/**
 * Segments d'URL des pages pôles de l'univers Entreprises et du configurateur, par langue.
 * Module sans dépendance : il est aussi lu par proxy.ts (une URL de pôle inconnue renvoie une vraie 404).
 */
export const POLE_SLUGS = {
  // Session 12 : la page Personnalisation devient la page goodies (301 depuis /entreprises/personnalisation et
  // /en/business/custom-merchandise, next.config.ts).
  logo: { fr: "goodies", en: "promotional-products" },
  supplies: { fr: "fournitures", en: "office-supplies" },
  tech: { fr: "tech", en: "tech" },
} as const;

/** Configurateur « Votre logo partout » : `/entreprises/votre-logo`, `/en/business/your-logo` (route statique). */
export const CONFIGURATEUR_SLUGS = { fr: "votre-logo", en: "your-logo" } as const;

/**
 * Pages statiques de la partie goodies (session 12), segment sous /entreprises (FR) et /en/business (EN). Les mêmes
 * chemins sont déclarés dans i18n/routing.ts (`pathnames`). « Achats et conformité » n'est ouverte que si
 * `ACHATS_PUBLISHED` (lib/goodies/config.ts).
 */
export const GOODIES_PAGE_SLUGS = {
  catalogue: { fr: "catalogue", en: "catalogue" },
  selection: { fr: "ma-selection", en: "my-selection" },
  surMesure: { fr: "sur-mesure", en: "custom-made" },
  kits: { fr: "kits-d-accueil", en: "welcome-kits" },
  seminaires: { fr: "seminaires-et-evenements", en: "seminars-and-events" },
  salons: { fr: "salons-professionnels", en: "trade-shows" },
  finAnnee: { fr: "cadeaux-de-fin-d-annee", en: "end-of-year-gifts" },
  affaires: { fr: "cadeaux-d-affaires", en: "corporate-gifts" },
  catalogueCouleurs: { fr: "catalogue-a-vos-couleurs", en: "catalogue-in-your-colours" },
  monEspace: { fr: "mon-espace", en: "client-area" },
} as const;

export const ACHATS_SLUGS = { fr: "achats-et-conformite", en: "procurement-and-compliance" } as const;

/** Guides pour les acheteurs (/guides, /en/guides). */
export const GUIDE_SLUGS = {
  urssaf: { fr: "plafond-urssaf-cadeaux-salaries", en: "urssaf-limit-employee-gifts" },
  tva: { fr: "tva-cadeaux-d-affaires", en: "vat-on-corporate-gifts" },
  bat: { fr: "bon-a-tirer-bat", en: "print-proof-bat" },
} as const;
