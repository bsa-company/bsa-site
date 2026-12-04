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
    "/mentions-legales": { fr: "/mentions-legales", en: "/legal-notice" },
    "/confidentialite": { fr: "/confidentialite", en: "/privacy" },
  },
});

export type Locale = (typeof routing.locales)[number];
export type AppPathname = keyof typeof routing.pathnames;
/** Chemins sans paramètre (utilisables directement comme `href`). */
export type StaticPathname = Exclude<AppPathname, `${string}[${string}]${string}`>;
