import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/**
 * Redirections 301 des URL de l'ancien site (bsa-company.com, site statique sur Netlify, inventaire du 4 décembre 2026 :
 * docs/migration-domaine.md). Inoffensives tant que le domaine n'est pas branché : ces chemins n'existent pas sur le
 * nouveau site. Les ancres de l'ancien site (#services, #produits…) ne sont jamais envoyées au serveur : rien à
 * rediriger. `statusCode: 301` (et non `permanent`, qui produit un 308) comme demandé pour le référencement.
 */
const OLD_SITE_REDIRECTS: { source: string; destination: string }[] = [
  { source: "/index.html", destination: "/" },
  { source: "/qui-sommes-nous", destination: "/#groupe" },
  { source: "/qui-sommes-nous.html", destination: "/#groupe" },
  { source: "/nos-services", destination: "/sourcing" },
  { source: "/nos-services.html", destination: "/sourcing" },
  { source: "/contact", destination: "/#contact" },
  { source: "/contact.html", destination: "/#contact" },
  // Photos de l'ancien site (5 à 12 Mo chacune) : vers les pages équivalentes, pour les liens partagés.
  { source: "/assets/epicerie.jpg", destination: "/sourcing/epicerie-salee" },
  { source: "/assets/dph.jpg", destination: "/sourcing/hygiene" },
  { source: "/assets/produits-mdd.jpg", destination: "/sourcing/mdd" },
  { source: "/assets/opportunite-one-shot.jpg", destination: "/sourcing/one-shot" },
  { source: "/port_bsa.mp4", destination: "/" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  async redirects() {
    return OLD_SITE_REDIRECTS.map((redirect) => ({ ...redirect, statusCode: 301 as const }));
  },
  partialPrefetching: true,
  poweredByHeader: false,
  experimental: {
    // 404 pour les URL hors de toute route (la mise en page racine est sous [locale])
    globalNotFound: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withNextIntl(nextConfig);
