"use client";

import { useCallback, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { ProductPreview, type PreviewLogo } from "@/components/configurateur/product-preview";
import type { Produit } from "@/lib/configurateur/produits";
import type { MediaSource } from "@/lib/media";
import { cn } from "@/lib/utils";

export type StageLayer = { placement: string; logo: PreviewLogo; size: number };

/**
 * Aperçu principal du configurateur : un calque par produit (photo + logo, toujours ensemble), superposés.
 *
 * - Le calque demandé (`activeKey`) n'est affiché qu'une fois sa photo chargée ET décodée (`onLoad` de next/image,
 *   appelé après `decode()`) : jusque-là, l'ancien produit reste affiché avec SON logo. Jamais de logo posé sur la
 *   photo d'un autre produit (correctif de la session 4).
 * - Changement de produit : fondu enchaîné de 200 ms des deux calques (photo et logo changent ensemble). Les photos
 *   ont le même fond gris 100 que l'aperçu : le fondu ne s'assombrit pas à mi-course.
 * - Préchargement : la photo du produit affiché d'abord (image principale de la page, priorité haute), puis, dès
 *   qu'elle est prête, les 7 autres calques sont montés (même `sizes`, donc exactement les fichiers qui seront
 *   affichés). Un produit choisi avant la fin du préchargement est monté tout de suite.
 * - Attente visible : petite roue en haut à droite si la photo demandée n'est pas encore arrivée (après 300 ms).
 */
export function PreviewStage({
  produits,
  activeKey,
  sources,
  layerFor,
  altFor,
  sizes,
  className,
}: {
  produits: readonly Produit[];
  activeKey: string;
  sources: Record<string, MediaSource | null>;
  layerFor: (produit: Produit) => StageLayer;
  altFor: (produit: Produit) => string;
  sizes: string;
  className?: string;
}) {
  // Produit dont le calque est affiché (le premier rendu affiche le produit initial, photo en cours de chargement).
  const [shown, setShown] = useState(activeKey);
  const [initialKey] = useState(activeKey);
  const [ready, setReady] = useState<ReadonlySet<string>>(() => new Set());
  const [preloadAll, setPreloadAll] = useState(false);
  const isReady = (key: string) => ready.has(key) || !sources[key];

  // Ajustement pendant le rendu (et non dans un effet) : le nouveau calque s'affiche dès que sa photo est prête.
  if (activeKey !== shown && isReady(activeKey)) setShown(activeKey);

  const markReady = useCallback((key: string) => {
    setReady((current) => (current.has(key) ? current : new Set(current).add(key)));
    setPreloadAll(true);
  }, []);

  const pending = activeKey !== shown;
  const shownProduit = produits.find((item) => item.key === shown) ?? produits[0];

  return (
    <div
      role="img"
      aria-label={altFor(shownProduit)}
      aria-busy={pending || undefined}
      className={cn("relative isolate aspect-square overflow-hidden bg-gris-100", className)}
    >
      {produits.map((item) => {
        const visible = item.key === shown;
        const mounted = visible || item.key === activeKey || preloadAll;
        if (!mounted) return null;
        const layer = layerFor(item);
        return (
          <ProductPreview
            key={item.key}
            produit={item}
            source={sources[item.key] ?? null}
            placement={layer.placement}
            logo={layer.logo}
            size={layer.size}
            sizes={sizes}
            eager
            // Image principale de la page : celle du rendu serveur (premier produit affiché).
            priority={item.key === initialKey}
            onReady={() => markReady(item.key)}
            className={cn(
              "absolute! inset-0 transition-opacity duration-200 ease-(--ease-bsa)",
              visible ? "z-10 opacity-100" : "pointer-events-none opacity-0",
            )}
          />
        );
      })}
      {pending && (
        <span
          aria-hidden="true"
          className="absolute right-3 top-3 z-20 grid size-9 animate-[fade-in-late_200ms_300ms_both] place-items-center rounded-pill bg-[rgb(255_255_255/0.92)] md:right-4 md:top-4"
        >
          <LoaderCircle className="size-5 animate-spin text-noir" strokeWidth={2} />
        </span>
      )}
    </div>
  );
}
