import Image from "next/image";
import { cn } from "@/lib/utils";

/**
 * Logo BSA (fichiers d'origine, non modifiés) :
 * version noire sur fond clair, version blanche sur fond sombre.
 */
const sources = {
  noir: "/brand/logo-bsa-noir.svg",
  blanc: "/brand/logo-bsa-blanc.svg",
} as const;

export function Logo({
  tone = "noir",
  className,
  priority = false,
  alt = "BSA Company",
}: {
  tone?: "noir" | "blanc";
  className?: string;
  priority?: boolean;
  alt?: string;
}) {
  return (
    <Image
      src={sources[tone]}
      width={1860}
      height={840}
      alt={alt}
      unoptimized
      preload={priority}
      loading={priority ? "eager" : undefined}
      draggable={false}
      className={cn("h-auto select-none", className)}
    />
  );
}
