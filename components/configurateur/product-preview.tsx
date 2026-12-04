import Image from "next/image";
import type { MediaSource } from "@/lib/media";
import {
  PRINT_BLUR,
  logoBlend,
  planeOf,
  planeTransform,
  zoneOf,
  type Ink,
  type Produit,
} from "@/lib/configurateur/produits";
import { cn } from "@/lib/utils";

export type PreviewLogo = { src: string; ink: Ink };

/**
 * Aperçu d'un produit avec un logo (configurateur « Votre logo partout » et démonstration de /entreprises).
 * Carré, fond gris 100 (#F2F2F0, comme les photos) ; sans photo, emplacement provisoire du design system (grain,
 * icône en bas à droite pour ne pas gêner le logo).
 *
 * Le logo est posé sur le plan imprimable du produit (`plane`, transformé en 3D en `cqw` : le carré est un
 * conteneur de taille), dans la zone de l'emplacement, contenu et centré, mis à l'échelle par `size`.
 * Fusion (`multiply` / `screen`), opacité et flou de 0,3 px sont portés par le plan : c'est lui qui crée le
 * contexte d'empilement, le logo se fond donc bien dans la photo.
 */
export function ProductPreview({
  produit,
  source,
  placement,
  logo,
  size = 1,
  sizes,
  alt,
  eager = false,
  priority = false,
  onReady,
  className,
}: {
  produit: Produit;
  source: MediaSource | null;
  placement?: string;
  logo: PreviewLogo | null;
  /** Échelle du logo dans sa zone (1 = 100 %). */
  size?: number;
  sizes: string;
  /** Texte alternatif de l'aperçu entier (sinon décoratif). */
  alt?: string;
  eager?: boolean;
  /** Image principale de la page (LCP) : chargement immédiat, priorité haute. */
  priority?: boolean;
  /** Photo chargée et décodée (ou en erreur) : le calque peut être affiché sans que le logo précède sa photo. */
  onReady?: () => void;
  className?: string;
}) {
  const plane = planeOf(produit);
  const { zone } = zoneOf(produit, placement);
  const blend = logo ? logoBlend(produit.tone, logo.ink) : null;
  const Icon = produit.icon;

  return (
    <div
      role={alt ? "img" : undefined}
      aria-label={alt}
      aria-hidden={alt ? undefined : true}
      data-image-slot={`configurateur-${produit.key}`}
      data-media={source ? "photo" : "attente"}
      className={cn(
        "relative isolate aspect-square overflow-hidden bg-gris-100 [container-type:inline-size]",
        !source && "grain",
        className,
      )}
    >
      {source ? (
        <Image
          src={source.src}
          alt=""
          fill
          sizes={sizes}
          loading={eager || priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          placeholder="blur"
          blurDataURL={source.blurDataURL}
          onLoad={onReady}
          onError={onReady}
          draggable={false}
          className="select-none object-cover"
        />
      ) : (
        <span className="absolute bottom-[6%] right-[6%]">
          <Icon strokeWidth={1.25} className="size-[14cqw] text-gris-400" />
        </span>
      )}
      {logo && blend && (
        <div
          className="pointer-events-none absolute"
          style={{
            left: `${plane.x}%`,
            top: `${plane.y}%`,
            width: `${plane.w}%`,
            height: `${plane.h}%`,
            transform: planeTransform(plane),
            mixBlendMode: blend.mixBlendMode,
            opacity: blend.opacity,
            filter: `blur(${PRINT_BLUR}px)`,
          }}
        >
          <div
            className="absolute"
            style={{ left: `${zone.x}%`, top: `${zone.y}%`, width: `${zone.w}%`, height: `${zone.h}%` }}
          >
            {/* Logo local (URL blob ou SVG d'exemple), jamais optimisé par next/image ni injecté dans le DOM. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logo.src}
              alt=""
              draggable={false}
              decoding="async"
              className="size-full select-none object-contain"
              style={size !== 1 ? { transform: `scale(${size})` } : undefined}
            />
          </div>
        </div>
      )}
    </div>
  );
}
