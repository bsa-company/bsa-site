import { defineRouting } from "next-intl/routing";

/**
 * Routage multilingue.
 * - FR par défaut, sans préfixe : `/`, `/sourcing`, `/entreprises`
 * - EN préfixé, avec URL traduites : `/en`, `/en/sourcing`, `/en/business`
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
    "/mentions-legales": { fr: "/mentions-legales", en: "/legal-notice" },
  },
});

export type Locale = (typeof routing.locales)[number];
export type AppPathname = keyof typeof routing.pathnames;
/** Chemins sans paramètre (utilisables directement comme `href`). */
export type StaticPathname = Exclude<AppPathname, `${string}[${string}]${string}`>;
