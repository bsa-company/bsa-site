import type { Locale } from "@/i18n/routing";
import { poleBySlug, poleHref, rayonBySlug, rayonHref } from "@/lib/rayons";
import type { LocalizedHref } from "@/lib/seo";

export type Universe = "groupe" | "sourcing" | "entreprises";
export type SurfaceTheme = "clair" | "gris" | "blanc" | "sombre";

export function universeOf(pathname: string): Universe {
  if (pathname.startsWith("/sourcing")) return "sourcing";
  // Les guides pour les acheteurs (session 12) font partie de la partie goodies de l'univers Entreprises.
  if (pathname.startsWith("/entreprises") || pathname.startsWith("/guides")) return "entreprises";
  return "groupe";
}

const STATIC_PATHS = [
  "/",
  "/sourcing",
  "/entreprises",
  "/entreprises/votre-logo",
  "/mentions-legales",
  "/confidentialite",
  // Partie goodies (session 12, table C6).
  "/entreprises/catalogue",
  "/entreprises/ma-selection",
  "/entreprises/sur-mesure",
  "/entreprises/kits-d-accueil",
  "/entreprises/seminaires-et-evenements",
  "/entreprises/salons-professionnels",
  "/entreprises/cadeaux-de-fin-d-annee",
  "/entreprises/cadeaux-d-affaires",
  "/entreprises/achats-et-conformite",
  "/entreprises/catalogue-a-vos-couleurs",
  "/entreprises/mon-espace",
  "/guides",
  "/guides/plafond-urssaf-cadeaux-salaries",
  "/guides/tva-cadeaux-d-affaires",
  "/guides/bon-a-tirer-bat",
] as const;

/**
 * Lien vers la même page dans une autre langue (changement de langue).
 * `pathname` est le chemin interne renvoyé par next-intl (`/sourcing/[rayon]` pour une page rayon,
 * `/entreprises/[pole]` pour une page pôle), `segment` le segment dynamique de l'URL courante, dans la langue courante.
 */
export function equivalentHref(
  pathname: string,
  from: Locale,
  to: Locale,
  params: { rayon?: string; pole?: string; famille?: string; objet?: string } = {},
): LocalizedHref {
  // Familles et fiches du catalogue : même slug dans les deux langues (le contrat n'en donne qu'un).
  if (pathname === "/entreprises/catalogue/[famille]/[objet]" && params.famille && params.objet) {
    return { pathname, params: { famille: params.famille, objet: params.objet } };
  }
  if (pathname === "/entreprises/catalogue/[famille]" && params.famille) {
    return { pathname, params: { famille: params.famille } };
  }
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
