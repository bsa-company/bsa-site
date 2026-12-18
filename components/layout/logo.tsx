import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Logo BSA Company (charte du 10 décembre 2026, session 9) : VIOLET PLEIN #4324A0 sur fond clair (décision de Raphy,
 * session 12 ; couleur officielle de la charte, jamais le dégradé), BLANC sur fond sombre. #4324A0 sert UNIQUEMENT au
 * logo : aucun autre élément du site n'utilise de violet. Fichiers servis : public/brand/, générés depuis
 * brand/bsa-company-2026/ par scripts/generate-logo-site.mjs (SVGO, tracés intacts).
 *
 * Règles de la charte, à respecter à chaque emploi :
 * - version « petite taille » (coupes plus larges) sous 60 px de haut : c'est le cas partout sur le site
 *   (en-tête 34 / 40 px, pied de page 48 px) ; au-delà, la version normale (brand/bsa-company-2026/svg/) ;
 * - le mot COMPANY seulement au-dessus de 32 px de haut ; dessous, « BSA » seul (bsa-seul-*.svg) ;
 * - marge vide de 2 jambages autour du logo (jambage = fût du B : 20,4 unités pour des capitales de 100 ;
 *   le viewBox en contient déjà 7,25) : 10 px à 40 px de haut, 12 px à 48 px ;
 * - jamais de cadre, d'ombre, de contour ni de déformation : la hauteur est fixée par `className`, la largeur suit
 *   (`w-auto`, proportions du viewBox 273,41 × 159,39).
 */
const sources = {
  violet: "/brand/bsa-company-violet-petit.svg",
  blanc: "/brand/bsa-company-blanc-petit.svg",
} as const;

export function Logo({
  tone = "violet",
  className,
  priority = false,
  alt = "BSA Company",
}: {
  tone?: "violet" | "blanc";
  /** Hauteur (et seulement elle), ex. `h-[34px] md:h-10`. */
  className?: string;
  priority?: boolean;
  alt?: string;
}) {
  return (
    <Image
      src={sources[tone]}
      width={2734}
      height={1594}
      alt={alt}
      unoptimized
      preload={priority}
      loading={priority ? "eager" : undefined}
      draggable={false}
      className={cn("w-auto max-w-none select-none", className)}
    />
  );
}
