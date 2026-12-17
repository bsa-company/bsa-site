"use client";

import { useEffect, useState, type RefObject } from "react";
import { resampleLogo } from "@/lib/configurateur/logo";

/** Réduction minimale qui justifie de préparer l'image (en dessous, le navigateur la dessine presque 1:1). */
const MIN_REDUCTION = 1.25;
/** Attente après un changement de taille (curseur, rotation de l'écran) avant de préparer la nouvelle image. */
const DEBOUNCE = 150;

/**
 * Logo déposé (bitmap, URL blob) préparé à sa taille d'affichage exacte en pixels de l'écran (session 8).
 *
 * Le logo rasterisé fait jusqu'à 1 200 px ; affiché sur une zone de 50 px CSS (cœur d'un t-shirt) sur un écran de
 * densité 3, le navigateur doit le réduire environ 8 fois, et WebKit (iPhone) le fait en l'adoucissant. L'image est
 * donc réduite d'avance dans un canvas (`resampleLogo`, à partir de la version 1 200 px), à la taille de la boîte de
 * l'`<img>` (`object-fit: contain`, taille de mise en page : sans le transform des plans 3D, mis en page à 2×) ×
 * `devicePixelRatio`. Jamais d'agrandissement. En attendant, ou pour le logo d'exemple (SVG, vectoriel : toujours net),
 * l'image d'origine est affichée.
 */
export function useCrispLogo(src: string | undefined, ref: RefObject<HTMLImageElement | null>): string | undefined {
  const [crisp, setCrisp] = useState<{ src: string; url: string } | null>(null);

  useEffect(() => {
    const img = ref.current;
    if (!src || !img || !src.startsWith("blob:") || typeof ResizeObserver === "undefined") return;
    let cancelled = false;
    let timer: number | undefined;
    let size = { width: 0, height: 0 };
    let done = "";
    const source = new Image();
    source.decoding = "async";
    source.src = src;
    const decoded = source.decode();

    const update = async () => {
      timer = undefined;
      try {
        await decoded;
      } catch {
        return; // URL libérée entre-temps (nouveau logo, nouvelle couleur) : l'effet suivant prend le relais.
      }
      const { naturalWidth, naturalHeight } = source;
      if (cancelled || !naturalWidth || !naturalHeight || !size.width || !size.height) return;
      const fit = Math.min(size.width / naturalWidth, size.height / naturalHeight);
      const dpr = window.devicePixelRatio || 1;
      const width = Math.max(1, Math.round(naturalWidth * fit * dpr));
      const height = Math.max(1, Math.round(naturalHeight * fit * dpr));
      const key = `${width}x${height}`;
      if (key === done) return;
      done = key;
      if (naturalWidth < width * MIN_REDUCTION) {
        setCrisp(null);
        return;
      }
      try {
        const blob = await resampleLogo(source, { width: naturalWidth, height: naturalHeight }, width, height);
        if (cancelled) return;
        setCrisp({ src, url: URL.createObjectURL(blob) });
      } catch {
        // Canvas indisponible : l'image d'origine reste affichée.
      }
    };

    const observer = new ResizeObserver(([entry]) => {
      const first = !size.width;
      size = { width: entry.contentRect.width, height: entry.contentRect.height };
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void update(), first ? 0 : DEBOUNCE);
    });
    observer.observe(img);
    return () => {
      cancelled = true;
      observer.disconnect();
      window.clearTimeout(timer);
    };
  }, [src, ref]);

  // Une image préparée remplacée est libérée une fois la suivante affichée.
  useEffect(() => {
    if (!crisp) return;
    return () => {
      window.setTimeout(() => URL.revokeObjectURL(crisp.url), 1000);
    };
  }, [crisp]);

  return crisp && crisp.src === src ? crisp.url : src;
}
