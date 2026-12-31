/**
 * Segments d'URL des pages rayons, par langue. Module sans dépendance :
 * il est aussi lu par proxy.ts (une URL de rayon inconnue renvoie une vraie 404).
 */
export const RAYON_SLUGS = {
  salee: { fr: "epicerie-salee", en: "savoury-grocery" },
  sucree: { fr: "epicerie-sucree", en: "sweet-grocery" },
  boissons: { fr: "boissons", en: "drinks" },
  aperitif: { fr: "aperitif", en: "snacks" },
  cafe: { fr: "cafe-the", en: "coffee-tea" },
  hygiene: { fr: "hygiene", en: "hygiene" },
  beaute: { fr: "beaute", en: "beauty" },
  entretien: { fr: "entretien", en: "household-cleaning" },
  jouets: { fr: "jouets", en: "toys" },
  mdd: { fr: "mdd", en: "private-labels" },
  oneshot: { fr: "one-shot", en: "one-shot" },
} as const;
