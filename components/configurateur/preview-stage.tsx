"use client";

import { useCallback, useState, type ReactNode } from "react";
import { LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";

/** Ce que l'aperçu principal passe à chaque calque. */
export type LayerProps = {
  visible: boolean;
  /** Image principale de la page (celle du rendu serveur) : priorité haute. */
  priority: boolean;
  onReady: () => void;
  className: string;
};

/**
 * Aperçu principal du configurateur : un calque par produit (photo + logo, toujours ensemble), superposés. Les calques
 * sont rendus par `renderLayer` : 8 objets du configurateur (`ProductPreview`) ou objets du catalogue de la plateforme
 * (`CataloguePreview`, session 12).
 *
 * - Le calque demandé (`activeKey`) n'est affiché qu'une fois sa photo chargée ET décodée : jusque-là, l'ancien
 *   produit reste affiché avec SON logo. Jamais de logo posé sur la photo d'un autre produit (correctif de la session 4).
 * - Changement de produit : fondu enchaîné de 200 ms des deux calques (photo et logo changent ensemble). Les photos
 *   ont le même fond gris 100 que l'aperçu : le fondu ne s'assombrit pas à mi-course.
 * - Préchargement : la photo du produit affiché d'abord (image principale de la page, priorité haute), puis, dès
 *   qu'elle est prête, les autres calques sont montés (même `sizes`, donc exactement les fichiers qui seront
 *   affichés). Un produit choisi avant la fin du préchargement est monté tout de suite.
 * - Attente visible : petite roue en haut à droite si la photo demandée n'est pas encore arrivée (après 300 ms).
 */
export function PreviewStage<T extends { key: string }>({
  items,
  activeKey,
  hasPhoto,
  renderLayer,
  altFor,
  className,
}: {
  items: readonly T[];
  activeKey: string;
  hasPhoto: (item: T) => boolean;
  renderLayer: (item: T, props: LayerProps) => ReactNode;
  altFor: (item: T) => string;
  className?: string;
}) {
  // Produit dont le calque est affiché (le premier rendu affiche le produit initial, photo en cours de chargement).
  const [shown, setShown] = useState(activeKey);
  const [initialKey] = useState(activeKey);
  const [ready, setReady] = useState<ReadonlySet<string>>(() => new Set());
  const [preloadAll, setPreloadAll] = useState(false);
  const isReady = (key: string) => {
    const item = items.find((candidate) => candidate.key === key);
    return ready.has(key) || !item || !hasPhoto(item);
  };

  // Ajustement pendant le rendu (et non dans un effet) : le nouveau calque s'affiche dès que sa photo est prête.
  if (activeKey !== shown && isReady(activeKey)) setShown(activeKey);

  const markReady = useCallback((key: string) => {
    setReady((current) => (current.has(key) ? current : new Set(current).add(key)));
    setPreloadAll(true);
  }, []);

  const pending = activeKey !== shown;
  const shownItem = items.find((item) => item.key === shown) ?? items[0];

  return (
    <div
      role="img"
      aria-label={altFor(shownItem)}
      aria-busy={pending || undefined}
      className={cn("relative isolate aspect-square overflow-hidden bg-gris-100", className)}
    >
      {items.map((item) => {
        const visible = item.key === shown;
        const mounted = visible || item.key === activeKey || preloadAll;
        if (!mounted) return null;
        return (
          <LayerSlot key={item.key}>
            {renderLayer(item, {
              visible,
              priority: item.key === initialKey,
              onReady: () => markReady(item.key),
              className: cn(
                "absolute! inset-0 transition-opacity duration-200 ease-(--ease-bsa)",
                visible ? "z-10 opacity-100" : "pointer-events-none opacity-0",
              ),
            })}
          </LayerSlot>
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

/** Calque : le rendu de `renderLayer`, tel quel (fragment : aucun élément ajouté au DOM). */
function LayerSlot({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
