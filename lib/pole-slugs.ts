/**
 * Segments d'URL des pages pôles de l'univers Entreprises et du configurateur, par langue.
 * Module sans dépendance : il est aussi lu par proxy.ts (une URL de pôle inconnue renvoie une vraie 404).
 */
export const POLE_SLUGS = {
  logo: { fr: "personnalisation", en: "custom-merchandise" },
  supplies: { fr: "fournitures", en: "office-supplies" },
  tech: { fr: "tech", en: "tech" },
} as const;

/** Configurateur « Votre logo partout » : `/entreprises/votre-logo`, `/en/business/your-logo` (route statique). */
export const CONFIGURATEUR_SLUGS = { fr: "votre-logo", en: "your-logo" } as const;
