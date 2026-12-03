import type { Locale } from "@/i18n/routing";
import { rayonBySlug, rayonHref } from "@/lib/rayons";
import type { LocalizedHref } from "@/lib/seo";

export type Universe = "groupe" | "sourcing" | "entreprises";
export type SurfaceTheme = "clair" | "gris" | "blanc" | "sombre";

export function universeOf(pathname: string): Universe {
  if (pathname.startsWith("/sourcing")) return "sourcing";
  if (pathname.startsWith("/entreprises")) return "entreprises";
  return "groupe";
}

const STATIC_PATHS = ["/", "/sourcing", "/entreprises", "/mentions-legales"] as const;

/**
 * Lien vers la même page dans une autre langue (changement de langue).
 * `pathname` est le chemin interne renvoyé par next-intl (`/sourcing/[rayon]` pour une page rayon),
 * `rayonSlug` le segment de l'URL courante, dans la langue courante.
 */
export function equivalentHref(
  pathname: string,
  from: Locale,
  to: Locale,
  rayonSlug?: string,
): LocalizedHref {
  if (pathname.startsWith("/sourcing/") && rayonSlug) {
    const rayon = rayonBySlug(from, rayonSlug);
    return rayon ? rayonHref(rayon, to) : "/sourcing";
  }
  return (STATIC_PATHS as readonly string[]).includes(pathname) ? (pathname as LocalizedHref) : "/";
}
