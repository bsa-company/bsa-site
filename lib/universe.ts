import type { Locale } from "@/i18n/routing";
import { poleBySlug, poleHref, rayonBySlug, rayonHref } from "@/lib/rayons";
import type { LocalizedHref } from "@/lib/seo";

export type Universe = "groupe" | "sourcing" | "entreprises";
export type SurfaceTheme = "clair" | "gris" | "blanc" | "sombre";

export function universeOf(pathname: string): Universe {
  if (pathname.startsWith("/sourcing")) return "sourcing";
  if (pathname.startsWith("/entreprises")) return "entreprises";
  return "groupe";
}

const STATIC_PATHS = ["/", "/sourcing", "/entreprises", "/entreprises/votre-logo", "/mentions-legales", "/confidentialite"] as const;

/**
 * Lien vers la même page dans une autre langue (changement de langue).
 * `pathname` est le chemin interne renvoyé par next-intl (`/sourcing/[rayon]` pour une page rayon,
 * `/entreprises/[pole]` pour une page pôle), `segment` le segment dynamique de l'URL courante, dans la langue courante.
 */
export function equivalentHref(
  pathname: string,
  from: Locale,
  to: Locale,
  params: { rayon?: string; pole?: string } = {},
): LocalizedHref {
  if (pathname.startsWith("/sourcing/") && params.rayon) {
    const rayon = rayonBySlug(from, params.rayon);
    return rayon ? rayonHref(rayon, to) : "/sourcing";
  }
  if (pathname.startsWith("/entreprises/") && params.pole) {
    const pole = poleBySlug(from, params.pole);
    return pole ? poleHref(pole, to) : "/entreprises";
  }
  return (STATIC_PATHS as readonly string[]).includes(pathname) ? (pathname as LocalizedHref) : "/";
}
