import Image from "next/image";
import type { LucideIcon } from "lucide-react";
import type { MediaSource } from "@/lib/media";
import { cn } from "@/lib/utils";

/**
 * Emplacement photo (règle A2 de CLAUDE.md). Remplit son parent (`absolute inset-0`) :
 * c'est le parent qui porte le ratio exact de la future photo.
 *
 * - Sans photo : fond gris 100 (`clair`) ou anthracite (`sombre`), grain très léger,
 *   et une icône liée au sujet (gris 400 sur clair, gris 600 sur sombre). Aucun texte.
 * - Avec photo (`source`, voir lib/media.ts) : next/image, `sizes`, `placeholder="blur"`,
 *   et voile noir dégradé de 0 % (haut) à 65 % (bas) si `veil`.
 */
export function Media({
  slot,
  source,
  icon: Icon,
  tone = "clair",
  alt = "",
  sizes,
  preload = false,
  veil = false,
  zoom = false,
  className,
  iconClassName,
  iconWrapClassName,
}: {
  /** Identifiant documenté dans docs/images-a-generer.md (`data-image-slot`). */
  slot: string;
  source: MediaSource | null;
  icon: LucideIcon;
  tone?: "clair" | "sombre";
  alt?: string;
  sizes: string;
  preload?: boolean;
  veil?: boolean;
  /** Zoom à 1,04 au survol de la carte parente (`.card-lift`). */
  zoom?: boolean;
  className?: string;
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
            preload={preload}
            placeholder="blur"
            blurDataURL={source.blurDataURL}
            className={cn("object-cover", zoom && "card-zoom")}
          />
          {veil && (
            <span aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-noir/0 to-noir/65" />
          )}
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
