import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { CONFIGURATEUR_SLUGS, POLE_SLUGS } from "./lib/pole-slugs";
import { RAYON_SLUGS } from "./lib/rayon-slugs";

const intl = createMiddleware(routing);

const SLUGS = {
  fr: new Set<string>(Object.values(RAYON_SLUGS).map((slug) => slug.fr)),
  en: new Set<string>(Object.values(RAYON_SLUGS).map((slug) => slug.en)),
};

/** Segments valides sous /entreprises (FR) et /en/business (EN) : les 3 pôles et le configurateur. */
const ENTREPRISES_SLUGS = {
  fr: new Set<string>([...Object.values(POLE_SLUGS).map((slug) => slug.fr), CONFIGURATEUR_SLUGS.fr]),
  en: new Set<string>([...Object.values(POLE_SLUGS).map((slug) => slug.en), CONFIGURATEUR_SLUGS.en]),
};

/**
 * Langue (next-intl) + vraie 404 pour un rayon ou un pôle inconnu.
 * Avec Cache Components, la page rayon diffuse sa coquille avant `notFound()` : une URL de rayon
 * inconnue répondrait 200 à sa première visite. On la renvoie vers la route attrape-tout, qui répond 404.
 */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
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
