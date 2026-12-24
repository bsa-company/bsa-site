import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { ACHATS_PUBLISHED, GUIDES_PUBLISHED, PLATFORM_ON } from "./lib/goodies/config";
import { catalogueTable } from "./lib/goodies/familles";
import { COOKIE, sessionValide } from "./lib/offres/acces";
import { ACHATS_SLUGS, CONFIGURATEUR_SLUGS, GOODIES_PAGE_SLUGS, GUIDE_SLUGS, POLE_SLUGS } from "./lib/pole-slugs";
import { RAYON_SLUGS } from "./lib/rayon-slugs";

const intl = createMiddleware(routing);

const SLUGS = {
  fr: new Set<string>(Object.values(RAYON_SLUGS).map((slug) => slug.fr)),
  en: new Set<string>(Object.values(RAYON_SLUGS).map((slug) => slug.en)),
};

/**
 * Segments valides sous /entreprises (FR) et /en/business (EN) : les 3 pôles, le configurateur, les pages goodies
 * (session 12) et « Achats et conformité » si elle est publiée.
 */
const ENTREPRISES_PAGES = [
  ...Object.values(POLE_SLUGS),
  CONFIGURATEUR_SLUGS,
  ...Object.values(GOODIES_PAGE_SLUGS),
  ...(ACHATS_PUBLISHED ? [ACHATS_SLUGS] : []),
];
const ENTREPRISES_SLUGS = {
  fr: new Set<string>(ENTREPRISES_PAGES.map((slug) => slug.fr)),
  en: new Set<string>(ENTREPRISES_PAGES.map((slug) => slug.en)),
};

/** Guides publiés (lib/goodies/config.ts) : les autres répondent 404. */
const GUIDES = Object.entries(GUIDE_SLUGS).filter(([key]) => GUIDES_PUBLISHED[key as keyof typeof GUIDES_PUBLISHED]);
const GUIDE_SET = {
  fr: new Set<string>(GUIDES.map(([, slug]) => slug.fr)),
  en: new Set<string>(GUIDES.map(([, slug]) => slug.en)),
};

/**
 * Langue (next-intl) + vraie 404 pour un rayon ou un pôle inconnu.
 * Avec Cache Components, la page rayon diffuse sa coquille avant `notFound()` : une URL de rayon
 * inconnue répondrait 200 à sa première visite. On la renvoie vers la route attrape-tout, qui répond 404.
 */
export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  // Machine à offres (app/offres) : page en français hors de `[locale]`, sans version anglaise.
  if (pathname === "/offres") return NextResponse.next();
  // Espace de gestion (app/gestion) : premier tri seulement, chaque page et chaque route vérifie elle-même la session.
  if (/^\/gestion(\/|$)/.test(pathname)) {
    if (pathname === "/gestion/connexion" || sessionValide(request.cookies.get(COOKIE)?.value)) return NextResponse.next();
    const url = request.nextUrl.clone();
    url.pathname = "/gestion/connexion";
    url.search = pathname === "/gestion" ? "" : `?suite=${encodeURIComponent(pathname)}`;
    return NextResponse.redirect(url, 307);
  }
  const match = pathname.match(/^(?:\/(en))?\/sourcing\/([^/]+)\/?$/);
  if (match) {
    const locale = (match[1] ?? "fr") as keyof typeof SLUGS;
    if (!SLUGS[locale].has(decodeURIComponent(match[2]))) return notFound(request, locale, "sourcing", match[2]);
  }
  // Même chose pour les pages pôles de l'univers Entreprises (`/entreprises/…`, `/en/business/…`).
  const pole = pathname.match(/^\/entreprises\/([^/]+)\/?$/) ?? pathname.match(/^\/en\/business\/([^/]+)\/?$/);
  if (pole) {
    const locale = pathname.startsWith("/en/") ? "en" : "fr";
    if (!ENTREPRISES_SLUGS[locale].has(decodeURIComponent(pole[1]))) {
      return notFound(request, locale, "entreprises", pole[1]);
    }
  }
  // Familles et fiches du catalogue : seulement en phase 2 (catalogue de la plateforme). En phase 1, 404.
  if (!PLATFORM_ON && /^(?:\/en\/business|\/entreprises)\/catalogue\/.+/.test(pathname)) {
    const locale = pathname.startsWith("/en/") ? "en" : "fr";
    // Trois segments après « catalogue » : aucune route ne correspond, la route attrape-tout répond 404.
    return notFound(request, locale, "entreprises/catalogue/introuvable", "introuvable");
  }
  // Phase 2 : famille ou objet inconnu → 404 ; fiche demandée avec une autre famille que la sienne → 308 vers l'adresse
  // canonique. Plateforme injoignable : la page s'en charge.
  const catalogue = PLATFORM_ON ? pathname.match(/^(\/en\/business|\/entreprises)\/catalogue\/([^/]+)(?:\/([^/]+))?\/?$/) : null;
  if (catalogue) {
    const table = await catalogueTable();
    const famille = decodeURIComponent(catalogue[2]);
    const objet = catalogue[3] ? decodeURIComponent(catalogue[3]) : null;
    const locale = catalogue[1] === "/en/business" ? "en" : "fr";
    if (table && objet) {
      const family = table.objects.get(objet);
      if (!family) return notFound(request, locale, "entreprises/catalogue/introuvable", "introuvable");
      if (family !== famille) {
        const url = request.nextUrl.clone();
        url.pathname = `${catalogue[1]}/catalogue/${family}/${catalogue[3]}`;
        return NextResponse.redirect(url, 308);
      }
    } else if (table && !table.families.has(famille)) {
      return notFound(request, locale, "entreprises/catalogue/introuvable", "introuvable");
    }
  }
  // Guides : seulement ceux qui sont publiés.
  const guide = pathname.match(/^(?:\/(en))?\/guides\/([^/]+)\/?$/);
  if (guide) {
    const locale = (guide[1] ?? "fr") as keyof typeof GUIDE_SET;
    if (!GUIDE_SET[locale].has(decodeURIComponent(guide[2]))) return notFound(request, locale, "guides", guide[2]);
  }
  return intl(request);
}

/** Réécrit vers la route attrape-tout, qui répond 404. */
function notFound(request: NextRequest, locale: string, section: string, segment: string) {
  const url = request.nextUrl.clone();
  url.pathname = `/${locale}/${section}/${segment}/introuvable`;
  return NextResponse.rewrite(url);
}

export const config = {
  // Toutes les pages, sauf les routes internes et les fichiers (favicon, sitemap.xml…).
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
