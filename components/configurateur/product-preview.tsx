"use client";

import { useRef } from "react";
import Image from "next/image";
import { useCrispLogo } from "@/components/configurateur/use-crisp-logo";
import type { MediaSource } from "@/lib/media";
import { logoBlend, logoLayout, type Ink, type Produit } from "@/lib/configurateur/produits";
import { cn } from "@/lib/utils";

export type PreviewLogo = { src: string; ink: Ink };

/**
 * Aperçu d'un produit avec un logo (configurateur « Votre logo partout » et démonstration de /entreprises).
 * Carré, fond gris 100 (#F2F2F0, comme les photos) ; sans photo, emplacement provisoire du design system (grain,
 * icône en bas à droite pour ne pas gêner le logo).
 *
 * Le logo est un seul `<img>`, contenu et centré dans la zone de l'emplacement, mis en page à sa taille d'affichage
 * réelle (zone × `size`, `logoLayout()`) : jamais de `filter` (WebKit le calcule à basse résolution : logo flou sur
 * iPhone, session 8) ni de `transform: scale()` pour la taille. Sur un plan 3D (housse, tapis), l'`<img>` porte le transform du plan (en `cqw` : le carré est un
 * conteneur de taille), mise en page à 2 fois sa taille puis réduite par ce transform. Fusion (`multiply` / `screen`)
 * et opacité sont portées par l'`<img>` elle-même : elle se fond dans la photo (groupe isolé du carré, `isolate`).
 * Un logo déposé (bitmap) est affiché réduit d'avance à sa taille exacte en pixels de l'écran (`useCrispLogo`).
 */
export function ProductPreview({
  produit,
  source,
  placement,
  logo,
  size = 1,
  sizes,
  alt,
  photoAlt = "",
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
  /** Texte alternatif de la photo (« Mug blanc avec votre logo », C4.2.3 de la session 12). */
  photoAlt?: string;
  eager?: boolean;
  /** Image principale de la page (LCP) : chargement immédiat, priorité haute. */
  priority?: boolean;
  /** Photo chargée et décodée (ou en erreur) : le calque peut être affiché sans que le logo précède sa photo. */
  onReady?: () => void;
  className?: string;
}) {
  const blend = logo ? logoBlend(produit.tone, logo.ink) : null;
  const layout = logo ? logoLayout(produit, placement, size) : null;
  const logoRef = useRef<HTMLImageElement>(null);
  const logoSrc = useCrispLogo(logo?.src, logoRef);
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
          alt={photoAlt}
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
      {logo && blend && layout && (
        // Logo local (URL blob ou SVG d'exemple), jamais optimisé par next/image ni injecté dans le DOM.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={logoRef}
          src={logoSrc}
          alt=""
          draggable={false}
          decoding="async"
          data-logo=""
          className="pointer-events-none absolute max-w-none select-none object-contain"
          style={{
            left: `${layout.left}%`,
            top: `${layout.top}%`,
            width: `${layout.width}%`,
            height: `${layout.height}%`,
            transform: layout.transform,
            transformOrigin: layout.transformOrigin,
            mixBlendMode: blend.mixBlendMode,
            opacity: blend.opacity,
          }}
        />
      )}
    </div>
  );
}
