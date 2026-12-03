import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { RAYON_SLUGS } from "./lib/rayon-slugs";

const intl = createMiddleware(routing);

const SLUGS = {
  fr: new Set<string>(Object.values(RAYON_SLUGS).map((slug) => slug.fr)),
  en: new Set<string>(Object.values(RAYON_SLUGS).map((slug) => slug.en)),
};

/**
 * Langue (next-intl) + vraie 404 pour un rayon inconnu.
 * Avec Cache Components, la page rayon diffuse sa coquille avant `notFound()` : une URL de rayon
 * inconnue répondrait 200 à sa première visite. On la renvoie vers la route attrape-tout, qui répond 404.
 */
export default function proxy(request: NextRequest) {
  const match = request.nextUrl.pathname.match(/^(?:\/(en))?\/sourcing\/([^/]+)\/?$/);
  if (match) {
    const locale = (match[1] ?? "fr") as keyof typeof SLUGS;
    if (!SLUGS[locale].has(decodeURIComponent(match[2]))) {
      const url = request.nextUrl.clone();
      url.pathname = `/${locale}/sourcing/${match[2]}/introuvable`;
      return NextResponse.rewrite(url);
    }
  }
  return intl(request);
}

export const config = {
  // Toutes les pages, sauf les routes internes et les fichiers (favicon, sitemap.xml…).
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
