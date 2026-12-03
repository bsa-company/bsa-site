import Image from "next/image";
import { logoSize, type Brand } from "@/lib/brands";
import { cn } from "@/lib/utils";
import styles from "./brands.module.css";

/**
 * Logo de marque (règle C) : niveaux de gris à 55 % d'opacité, couleur d'origine à 100 %
 * au survol (200 ms, desktop uniquement). Taille équilibrée optiquement (lib/brands.ts).
 */
export function BrandLogo({ brand, alt, className }: { brand: Brand; alt: string; className?: string }) {
  const { width, height } = logoSize(brand);
  return (
    <Image
      src={brand.file}
      alt={alt}
      width={width}
      height={height}
      unoptimized
      draggable={false}
      className={cn(styles.logo, className)}
      style={{ width, height }}
    />
  );
}
