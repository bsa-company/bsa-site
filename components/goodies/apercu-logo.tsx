"use client";

import { useEffect, useState } from "react";
import { CataloguePreview } from "@/components/configurateur/catalogue-preview";
import type { SiteObject } from "@/lib/bsa/contract";
import {
  canvasToBlob,
  checkLogoFile,
  hasWhiteBackground,
  processLogo,
  rasterizeLogo,
  recolorLogo,
} from "@/lib/configurateur/logo";
import { TAILLE_CATALOGUE, catalogueColor, fillFromSlider, isWhiteLogo, zoneLuminance } from "@/lib/goodies/placement";
import { loadLogo, onLogoChange } from "@/lib/goodies/stockage";

type Variants = { original: string; blanc: string; noir: string; ink: "fonce" | "clair" | "couleur" };

/**
 * Aperçu d'un objet du catalogue avec le logo du visiteur (fiche objet, cahier des pages D3) : si un logo est gardé
 * dans le navigateur (IndexedDB, déposé dans le configurateur) et que l'objet a une photo et une zone d'impression,
 * la photo est affichée avec le logo posé par lib/goodies/placement.ts (taille par défaut du configurateur, 100 %,
 * couleurs d'origine avec le passage automatique en blanc ou en noir). Sinon, rien. Rendu dans le navigateur
 * seulement ; mis à jour quand le logo change. Rien n'est envoyé.
 */
export function ApercuLogo({
  object,
  alt,
  caption,
}: {
  object: { photo: SiteObject["photo"]; printZone: SiteObject["printZone"] };
  alt: string;
  caption: string;
}) {
  const [variants, setVariants] = useState<Variants | null>(null);
  const [luminance, setLuminance] = useState<number | null | undefined>(undefined);
  const { photo, printZone } = object;

  useEffect(() => {
    if (!photo || !printZone) return;
    let cancelled = false;
    let urls: string[] = [];
    const release = () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls = [];
    };
    const load = async () => {
      const file = await loadLogo();
      if (cancelled) return;
      if (!file) {
        release();
        setVariants(null);
        return;
      }
      const check = await checkLogoFile(file);
      if (!check.ok) return;
      try {
        const base = await rasterizeLogo(file, check.kind);
        const result = processLogo(base, hasWhiteBackground(base));
        const blobs = await Promise.all(
          [result.canvas, recolorLogo(result.canvas, "blanc"), recolorLogo(result.canvas, "noir")].map(canvasToBlob),
        );
        if (cancelled) return;
        release();
        urls = blobs.map((blob) => URL.createObjectURL(blob));
        const [original, blanc, noir] = urls;
        setVariants({ original, blanc, noir, ink: result.ink });
      } catch {
        // Logo illisible : pas d'aperçu.
      }
    };
    void load();
    void zoneLuminance(photo, printZone).then((value) => {
      if (!cancelled) setLuminance(value);
    });
    const stop = onLogoChange(() => void load());
    return () => {
      cancelled = true;
      stop();
      release();
    };
  }, [photo, printZone]);

  if (!photo || !printZone || !variants) return null;
  const { color } = catalogueColor(luminance, "original", variants.ink);
  return (
    <figure className="mt-4">
      <CataloguePreview
        photo={photo}
        zone={printZone}
        logo={{ src: variants[color], white: isWhiteLogo(color, variants.ink) }}
        fill={fillFromSlider(TAILLE_CATALOGUE.defaut)}
        sizes="(min-width: 1024px) 50vw, 100vw"
        photoAlt={alt}
        square={false}
        eager
        className="rounded-card"
      />
      <figcaption className="mt-2 type-small text-gris-600">{caption}</figcaption>
    </figure>
  );
}
