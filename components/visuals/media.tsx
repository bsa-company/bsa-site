import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import type { MediaSource } from "@/lib/media";
import { cn } from "@/lib/utils";

/**
 * Voiles posés sur les photos (utilitaires `veil-*` de app/globals.css) :
 * - `bas` : noir 0 % (haut) → 65 % (bas) ;
 * - `carte` : noir 0 % (à 45 % de la hauteur) → 65 % (bas), cartes des rayons et des pôles ;
 * - `haut` : noir 55 % (haut) → 0 % (milieu), texte blanc en haut ;
 * - `gauche` : noir 65 % (gauche) → 0 % (à 60 % de la largeur), texte blanc à gauche ;
 * - `plein` : noir 75 % uniforme (fond de bloc) ;
 * - `blanc-haut` / `blanc-gauche` : blanc 40 % → 0 %, derrière un texte noir.
 */
export type Veil = "bas" | "carte" | "haut" | "gauche" | "plein" | "blanc-haut" | "blanc-gauche";

/** Noms de classes écrits en entier : Tailwind ne génère que les utilitaires qu'il trouve dans le code. */
export const VEIL_CLASS: Record<Veil, string> = {
  bas: "veil-bas",
  carte: "veil-carte",
  haut: "veil-haut",
  gauche: "veil-gauche",
  plein: "veil-plein",
  "blanc-haut": "veil-blanc-haut",
  "blanc-gauche": "veil-blanc-gauche",
};

/**
 * Emplacement photo (règle A2 de CLAUDE.md). Remplit son parent (`absolute inset-0`) :
 * c'est le parent qui porte le ratio de la photo.
 *
 * - Sans photo : fond gris 100 (`clair`) ou anthracite (`sombre`), grain très léger,
 *   et une icône liée au sujet (gris 400 sur clair, gris 600 sur sombre). Aucun texte.
 *   Le composant reste en place pour les emplacements futurs.
 * - Avec photo (`source`, voir lib/media.ts) : next/image (`sizes`, `placeholder="blur"`), voile éventuel.
 *   Le fond uni reste dessous, en secours.
 */
export function Media({
  slot,
  source,
  icon: Icon,
  tone = "clair",
  alt = "",
  sizes,
  preload = false,
  eager = false,
  veil,
  zoom = false,
  className,
  imageClassName,
  iconClassName,
  iconWrapClassName,
}: {
  /** Identifiant documenté dans docs/images-a-generer.md (`data-image-slot`). */
  slot: string;
  source: MediaSource | null;
  icon: LucideIcon;
  tone?: "clair" | "sombre";
  /** Texte alternatif descriptif (FR / EN, messages `images.*`). */
  alt?: string;
  sizes: string;
  /**
   * Premier écran (équivalent de l'ancien `priority`, déprécié en Next 16) : chargement immédiat et priorité haute
   * (`loading="eager"`, `fetchPriority="high"`) ; sinon chargement différé.
   */
  preload?: boolean;
  /** Visible au chargement sur certains écrans seulement : chargement immédiat, sans priorité haute. */
  eager?: boolean;
  veil?: Veil;
  /** Zoom à 1,04 au survol de la carte parente (`.card-lift`, `.card-photo`). */
  zoom?: boolean;
  className?: string;
  /** Classes de l'image : cadrage (`object-position`), animation… */
  imageClassName?: string;
  iconClassName?: string;
  /** Position de l'icône (par défaut : centrée). */
  iconWrapClassName?: string;
}) {
  return (
    <div
      data-image-slot={slot}
      data-media={source ? "photo" : "attente"}
      className={cn(
        "absolute inset-0 overflow-hidden",
        tone === "sombre" ? "bg-anthracite" : "bg-gris-100",
        !source && "grain",
        className,
      )}
    >
      {source ? (
        <>
          <Image
            src={source.src}
            alt={alt}
            fill
            sizes={sizes}
            loading={preload || eager ? "eager" : "lazy"}
            fetchPriority={preload ? "high" : undefined}
            placeholder="blur"
            blurDataURL={source.blurDataURL}
            className={cn("object-cover", zoom && "card-zoom", imageClassName)}
          />
          {veil && <span aria-hidden="true" className={cn("absolute inset-0", VEIL_CLASS[veil])} />}
        </>
      ) : (
        <span
          aria-hidden="true"
          className={cn("absolute inset-0 flex items-center justify-center", zoom && "card-zoom", iconWrapClassName)}
        >
          <Icon
            strokeWidth={1.25}
            className={cn("size-14", tone === "sombre" ? "text-gris-600" : "text-gris-400", iconClassName)}
          />
        </span>
      )}
    </div>
  );
}
