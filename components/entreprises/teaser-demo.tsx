"use client";

import { useEffect, useRef, useState } from "react";
import { ProductPreview } from "@/components/configurateur/product-preview";
import { LOGO_EXEMPLE, produitByKey } from "@/lib/configurateur/produits";
import type { MediaSource } from "@/lib/media";
import { cn } from "@/lib/utils";

/**
 * Mini-démonstration du configurateur : le logo d'exemple NOVA apparaît successivement sur 4 produits
 * (fondu enchaîné toutes les 2,5 s, seulement vers un produit dont la photo est prête). Arrêtée avec
 * `prefers-reduced-motion` (premier produit seul), en pause hors de l'écran ou dans un onglet masqué. Décorative pour les lecteurs d'écran : un seul libellé décrit la démo.
 */
export function TeaserDemo({ items, label }: { items: { key: string; source: MediaSource | null }[]; label: string }) {
  const [index, setIndex] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  // Produits dont la photo est chargée et décodée : la démo ne passe qu'à un produit prêt (jamais le logo seul).
  const ready = useRef(new Set<string>());

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let onScreen = false;
    const observer = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
    });
    if (ref.current) observer.observe(ref.current);
    const timer = window.setInterval(() => {
      if (!onScreen || document.hidden) return;
      setIndex((current) => {
        const next = (current + 1) % items.length;
        const item = items[next];
        return !item.source || ready.current.has(item.key) ? next : current;
      });
    }, 2500);
    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [items]);

  return (
    <div ref={ref} role="img" aria-label={label} className="relative aspect-square overflow-hidden rounded-card bg-gris-100">
      {items.map((item, position) => {
        const produit = produitByKey(item.key);
        if (!produit) return null;
        const dark = produit.tone === "sombre";
        return (
          <ProductPreview
            key={item.key}
            produit={produit}
            source={item.source}
            logo={{ src: dark ? LOGO_EXEMPLE.blanc : LOGO_EXEMPLE.noir, ink: dark ? "clair" : "fonce" }}
            sizes="(min-width: 80rem) 520px, (min-width: 64rem) 40vw, calc(100vw - 104px)"
            onReady={() => ready.current.add(item.key)}
            className={cn(
              "absolute! inset-0 transition-opacity duration-700 ease-(--ease-bsa)",
              position === index ? "opacity-100" : "opacity-0",
            )}
          />
        );
      })}
    </div>
  );
}
