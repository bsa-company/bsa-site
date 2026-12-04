import { getImageProps } from "next/image";
import type { MediaSource } from "@/lib/media";
import { cn } from "@/lib/utils";

/**
 * Photo de premier écran avec direction artistique : une photo large (16:9) à partir de `breakpoint`
 * (1024 px par défaut), une photo verticale (4:5) en dessous. Un seul `<img>` dans un `<picture>` : le navigateur ne
 * télécharge que la bonne image, préchargée avec une requête média (LCP). Les `<link rel="preload">` sont rendus par
 * le composant (React les place dans le <head>) plutôt qu'émis par `preload()` : un indice `preload()` arrive aussi
 * avec le préchargement de la page par un lien (prefetch de Next) et ferait télécharger la photo d'une autre page.
 * Remplit son parent (`absolute inset-0`) ; le fond uni du parent reste dessous, en secours.
 * Si une des deux photos manque, rien n'est affiché (le parent garde son emplacement).
 */
export function ArtDirectedMedia({
  slot,
  wide,
  tall,
  alt,
  veilClassName,
  breakpoint = 1024,
  className,
  imageClassName,
}: {
  slot: string;
  /** Photo 16:9, à partir de `breakpoint`. */
  wide: MediaSource | null;
  /** Photo 4:5, en dessous. */
  tall: MediaSource | null;
  /** Largeur (px) à partir de laquelle la photo 16:9 remplace la photo 4:5. */
  breakpoint?: number;
  alt: string;
  /** Voile : utilitaires `veil-*`, avec variantes de largeur (ex. `veil-haut md:veil-gauche`). */
  veilClassName?: string;
  className?: string;
  /** Cadrage (`object-position`) par point de rupture. */
  imageClassName?: string;
}) {
  if (!wide || !tall) return null;

  const common = { alt, sizes: "100vw", quality: 75 };
  const {
    props: { srcSet: wideSrcSet },
  } = getImageProps({ ...common, src: wide.src, width: wide.width, height: wide.height });
  const {
    props: { srcSet: tallSrcSet, ...rest },
  } = getImageProps({ ...common, src: tall.src, width: tall.width, height: tall.height });

  const WIDE = `(min-width: ${breakpoint}px)`;
  const TALL = `(max-width: ${breakpoint - 0.02}px)`;
  return (
    <div data-image-slot={slot} data-media="photo" className={cn("absolute inset-0 overflow-hidden", className)}>
      <link rel="preload" as="image" imageSrcSet={wideSrcSet} imageSizes="100vw" media={WIDE} fetchPriority="high" />
      <link rel="preload" as="image" imageSrcSet={tallSrcSet} imageSizes="100vw" media={TALL} fetchPriority="high" />
      <picture>
        <source media={WIDE} srcSet={wideSrcSet} sizes="100vw" />
        <img
          {...rest}
          srcSet={tallSrcSet}
          sizes="100vw"
          alt={alt}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          width={tall.width}
          height={tall.height}
          className={cn("absolute inset-0 size-full object-cover", imageClassName)}
        />
      </picture>
      {veilClassName && <span aria-hidden="true" className={cn("absolute inset-0", veilClassName)} />}
    </div>
  );
}
