import Image from "next/image";
import { cn } from "@/lib/utils";

type LogoProps = {
  /** `couleur` : lettres en dégradé ; `blanc` : sur fond sombre. */
  tone?: "couleur" | "blanc";
  /** `lettres` : lettres seules (en-tête) ; `cadre` : logo complet avec le cadre. */
  variant?: "lettres" | "cadre";
  className?: string;
  priority?: boolean;
  alt?: string;
};

const sources = {
  lettres: {
    couleur: { src: "/brand/logo-bsa-lettres.svg", width: 1409, height: 595 },
    blanc: { src: "/brand/logo-bsa-lettres-blanc.svg", width: 1409, height: 595 },
  },
  cadre: {
    couleur: { src: "/brand/logo-bsa.svg", width: 1860, height: 840 },
    blanc: { src: "/brand/logo-bsa-blanc.svg", width: 1860, height: 840 },
  },
} as const;

export function Logo({
  tone = "couleur",
  variant = "lettres",
  className,
  priority = false,
  alt = "BSA Company",
}: LogoProps) {
  const file = sources[variant][tone];
  return (
    <Image
      src={file.src}
      width={file.width}
      height={file.height}
      alt={alt}
      unoptimized
      priority={priority}
      className={cn("h-auto select-none", className)}
      draggable={false}
    />
  );
}
