"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useCrispLogo } from "@/components/configurateur/use-crisp-logo";
import {
  blendOf,
  drawCylinder,
  opacityOf,
  placeLogo,
  quadCss,
  type CataloguePhoto,
  type PrintZone,
} from "@/lib/goodies/placement";
import { cn } from "@/lib/utils";

export type CatalogueLogo = {
  /** URL locale du logo (blob du logo déposé ou SVG d'exemple). */
  src: string;
  /** Logo affiché en blanc : mélange `normal` (C4.4). */
  white: boolean;
};

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Dimensions naturelles d'une image (proportion du logo, `a` de C4.4 ; viewBox pour un SVG). */
function useNaturalSize(src: string | undefined): { width: number; height: number } | null {
  const [size, setSize] = useState<{ src: string; width: number; height: number } | null>(null);
  useEffect(() => {
    if (!src) return;
    let cancelled = false;
    const image = new Image();
    image.decoding = "async";
    image.src = src;
    image
      .decode()
      .then(() => {
        if (!cancelled) setSize({ src, width: image.naturalWidth || 1, height: image.naturalHeight || 1 });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [src]);
  return size && size.src === src ? size : null;
}

/**
 * Aperçu d'un objet du catalogue de la plateforme avec un logo (configurateur et fiche objet, session 12).
 *
 * Carré, fond gris 100 ; la photo garde ses proportions (contenue et centrée). Photo : `<img>` avec `srcSet` des
 * tailles du contrat et `crossOrigin="anonymous"` (pas d'optimiseur d'images : la photo vient déjà en 4 tailles ; CORS
 * nécessaire à la mesure de luminosité et à l'image téléchargée).
 *
 * Le logo est UN seul élément (règles de netteté de la session 8 : jamais de `filter`, jamais de `transform: scale()`
 * pour la taille, pas de `will-change`), placé par lib/goodies/placement.ts :
 * - rectangle : `<img>` mise en page à sa taille d'affichage, logo déposé réduit d'avance (`useCrispLogo`) ;
 * - quad : `<img>` mise en page à 2 fois sa taille projetée, ramenée sur ses 4 coins par `matrix3d` ;
 * - cylindre : `<canvas>` à la densité de l'écran, logo dessiné colonne par colonne.
 * Mélange et opacité sont portés par cet élément.
 */
export function CataloguePreview({
  photo,
  zone,
  logo,
  fill,
  sizes,
  photoAlt = "",
  ariaLabel,
  eager = false,
  priority = false,
  onReady,
  square = true,
  className,
}: {
  photo: CataloguePhoto;
  zone: PrintZone | null;
  logo: CatalogueLogo | null;
  /** Remplissage de la zone (`fillFromSlider`). */
  fill: number;
  sizes: string;
  /** Texte alternatif de la photo (C4.2.3). */
  photoAlt?: string;
  /** Libellé de l'aperçu entier (`role="img"`) ; sinon décoratif. */
  ariaLabel?: string;
  eager?: boolean;
  priority?: boolean;
  onReady?: () => void;
  /** Carré (configurateur, comme les 8 objets de secours) ; sinon, aux proportions de la photo (fiche objet). */
  square?: boolean;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);

  useIsomorphicLayoutEffect(() => {
    const box = boxRef.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(([entry]) => setBoxWidth(entry.contentRect.width));
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // Photo contenue dans le carré : boîte centrée aux proportions de la photo (en %).
  const ratio = photo.width / photo.height;
  const boxStyle = !square
    ? { width: "100%", height: "100%" }
    : ratio >= 1
      ? { width: "100%", height: `${100 / ratio}%` }
      : { width: `${100 * ratio}%`, height: "100%" };

  const natural = useNaturalSize(logo?.src);
  const placement = useMemo(
    () => (zone && natural ? placeLogo(zone, natural.width / natural.height, fill) : null),
    [zone, natural, fill],
  );
  const blend = zone && logo ? blendOf(zone, logo.white) : "normal";
  const k = boxWidth / photo.width;

  return (
    <div
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      // Décoratif sauf si un libellé est donné (aperçu entier) ou si la photo a un texte alternatif (fiche objet).
      aria-hidden={ariaLabel || photoAlt ? undefined : true}
      data-media="photo"
      style={square ? undefined : { aspectRatio: `${photo.width} / ${photo.height}` }}
      className={cn(
        "relative isolate flex items-center justify-center overflow-hidden bg-gris-100",
        square && "aspect-square",
        className,
      )}
    >
      <div ref={boxRef} className="relative isolate shrink-0" style={boxStyle}>
        {/* Photo du catalogue (adresse absolue de la plateforme, jamais optimisée par Vercel). */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo.w900}
          srcSet={`${photo.w480} 480w, ${photo.w900} 900w, ${photo.hd} ${photo.width}w`}
          sizes={sizes}
          width={photo.width}
          height={photo.height}
          alt={photoAlt}
          crossOrigin="anonymous"
          loading={eager || priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : undefined}
          decoding="async"
          draggable={false}
          onLoad={(event) => {
            const image = event.currentTarget;
            void image
              .decode()
              .catch(() => {})
              .then(() => onReady?.());
          }}
          onError={() => onReady?.()}
          className="absolute inset-0 size-full select-none object-cover"
        />
        {logo && placement && k > 0 && (
          <PlacedLogo
            src={logo.src}
            aspect={natural!.width / natural!.height}
            placement={placement}
            k={k}
            photoWidth={photo.width}
            photoHeight={photo.height}
            blend={blend}
          />
        )}
      </div>
    </div>
  );
}

function PlacedLogo({
  src,
  aspect,
  placement,
  k,
  photoWidth,
  photoHeight,
  blend,
}: {
  src: string;
  /** Proportion naturelle du logo. */
  aspect: number;
  placement: ReturnType<typeof placeLogo>;
  k: number;
  photoWidth: number;
  photoHeight: number;
  blend: "multiply" | "normal";
}) {
  const imgRef = useRef<HTMLImageElement>(null);
  const crispSrc = useCrispLogo(placement.kind === "cylinder" ? undefined : src, imgRef);
  const style = { mixBlendMode: blend, opacity: opacityOf(blend) } as const;

  if (placement.kind === "cylinder") {
    return <CylinderLogo src={src} placement={placement} k={k} photoWidth={photoWidth} photoHeight={photoHeight} style={style} />;
  }
  if (placement.kind === "rect") {
    const [x, y, w, h] = placement.box;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        ref={imgRef}
        src={crispSrc}
        alt=""
        draggable={false}
        decoding="async"
        data-logo=""
        className="pointer-events-none absolute max-w-none select-none object-fill"
        style={{
          left: `${(x / photoWidth) * 100}%`,
          top: `${(y / photoHeight) * 100}%`,
          width: `${(w / photoWidth) * 100}%`,
          height: `${(h / photoHeight) * 100}%`,
          ...style,
        }}
      />
    );
  }
  const css = quadCss(placement.corners, aspect, k);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={imgRef}
      src={crispSrc}
      alt=""
      draggable={false}
      decoding="async"
      data-logo=""
      className="pointer-events-none absolute left-0 top-0 max-w-none select-none object-fill"
      style={{ width: css.width, height: css.height, transform: css.transform, transformOrigin: "0 0", ...style }}
    />
  );
}

function CylinderLogo({
  src,
  placement,
  k,
  photoWidth,
  photoHeight,
  style,
}: {
  src: string;
  placement: Extract<ReturnType<typeof placeLogo>, { kind: "cylinder" }>;
  k: number;
  photoWidth: number;
  photoHeight: number;
  style: { mixBlendMode: "multiply" | "normal"; opacity: number };
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [x, y, w, h] = placement.box;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    const image = new Image();
    image.decoding = "async";
    image.src = src;
    image
      .decode()
      .then(() => {
        if (cancelled) return;
        const dpr = window.devicePixelRatio || 1;
        const scale = k * dpr;
        canvas.width = Math.max(1, Math.ceil(w * scale));
        canvas.height = Math.max(1, Math.ceil(h * scale));
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        drawCylinder(ctx, image, placement, scale, [x, y]);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [src, placement, k, x, y, w, h]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-logo=""
      className="pointer-events-none absolute select-none"
      style={{
        left: `${(x / photoWidth) * 100}%`,
        top: `${(y / photoHeight) * 100}%`,
        width: `${(w / photoWidth) * 100}%`,
        height: `${(h / photoHeight) * 100}%`,
        ...style,
      }}
    />
  );
}
