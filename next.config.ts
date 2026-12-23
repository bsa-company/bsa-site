import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

/**
 * Redirections 301 des URL de l'ancien site (bsa-company.com, site statique sur Netlify, inventaire du 4 décembre 2026 :
 * docs/migration-domaine.md), en service depuis la bascule du domaine (9 décembre 2026). Ces chemins n'existent pas sur
 * le nouveau site. Les ancres de l'ancien site (#services, #produits…) ne sont jamais envoyées au serveur : rien à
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

/**
 * Indexation réservée à l'adresse officielle. Le même build de production est servi par www.bsa-company.com et par
 * bsa-site-rho.vercel.app (et chaque déploiement par son URL *.vercel.app) : seul l'hôte de la requête les distingue.
 * Tout hôte autre que www.bsa-company.com reçoit `X-Robots-Tag: noindex, nofollow` (pages, fichiers, robots.txt,
 * sitemap). `bsa-company.com` (apex) n'arrive jamais ici : Vercel le redirige en 308 vers www.
 * La valeur est une expression régulière ancrée (^…$), comparée à l'hôte sans le port.
 */
/**
 * Session 12 (cahier des pages, E10) : la page Personnalisation devient la page goodies. 301 (et non `permanent`, qui
 * produit un 308) ; les paramètres d'adresse sont conservés.
 */
const GOODIES_REDIRECTS: { source: string; destination: string }[] = [
  { source: "/entreprises/personnalisation", destination: "/entreprises/goodies" },
  { source: "/en/business/custom-merchandise", destination: "/en/business/promotional-products" },
];

const NOINDEX_OUTSIDE_OFFICIAL_HOST = {
  source: "/:path*",
  missing: [{ type: "host" as const, value: "www\\.bsa-company\\.com" }],
  headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
};

/**
 * Machine à offres : lien personnel d'un magasin (code dans l'adresse). Jamais indexée, adresse jamais transmise à un
 * autre site.
 */
const OFFRES_PRIVEES = ["/offres", "/api/offres/:path*"].map((source) => ({
  source,
  headers: [
    { key: "X-Robots-Tag", value: "noindex, nofollow" },
    { key: "Referrer-Policy", value: "no-referrer" },
  ],
}));

/**
 * Espace de gestion des offres : jamais indexé, jamais gardé en cache, jamais affiché dans une page d'un autre site.
 * `same-origin` et non `no-referrer` : avec ce dernier, le formulaire de la fiche PDF enverrait `Origin: null`.
 */
const GESTION_PRIVEE = ["/gestion", "/gestion/:path*", "/api/gestion/:path*"].map((source) => ({
  source,
  headers: [
    { key: "X-Robots-Tag", value: "noindex, nofollow" },
    { key: "Referrer-Policy", value: "same-origin" },
    { key: "Cache-Control", value: "private, no-store" },
    { key: "X-Frame-Options", value: "SAMEORIGIN" },
  ],
}));

const nextConfig: NextConfig = {
  cacheComponents: true,
  // PDF des offres : pdfkit lit ses propres fichiers ; polices et logo sont lus sur le disque par les routes.
  serverExternalPackages: ["pdfkit"],
  outputFileTracingIncludes: {
    "/api/{offres,gestion}/**": ["./polices/fira-sans/**", "./public/brand/bsa-company-violet-petit.svg", "./public/brand/bsa-company-mail.png"],
  },
  async headers() {
    return [NOINDEX_OUTSIDE_OFFICIAL_HOST, ...OFFRES_PRIVEES, ...GESTION_PRIVEE];
  },
  async redirects() {
    return [...OLD_SITE_REDIRECTS, ...GOODIES_REDIRECTS].map((redirect) => ({ ...redirect, statusCode: 301 as const }));
  },
  // Photos du catalogue de la plateforme BSA (session 12) : affichées par <img srcset> sans l'optimiseur de Vercel ;
  // déclarées au cas où next/image serait utilisé ailleurs.
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "app.78-232-56-50.sslip.io", pathname: "/m/**" },
      { protocol: "https", hostname: "app.bsa-company.com", pathname: "/m/**" },
    ],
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
