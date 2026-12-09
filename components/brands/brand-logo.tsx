import Image from "next/image";
import { logoSize, type Brand } from "@/lib/brands";
import { cn } from "@/lib/utils";
import styles from "./brands.module.css";

/**
 * Logo de marque (règle C, revue en session 5) : version monochrome #1A1A1A à réserves ajourées, opacité 0,7 ;
 * au survol (desktop, souris), fondu de 200 ms vers le logo d'origine en couleurs, à 100 %.
 * Le logo couleur n'est rendu (et donc chargé, `loading="lazy"`) que sur les appareils à souris : en mobile, il reste
 * en `display: none` et n'est jamais téléchargé. Taille équilibrée par surface (lib/brands.ts, `logoSize`).
 */
export function BrandLogo({ brand, alt, className }: { brand: Brand; alt: string; className?: string }) {
  const { width, height } = logoSize(brand);
  return (
    <span className={cn(styles.logo, className)} style={{ width, height }}>
      <Image
        src={brand.mono}
        alt={alt}
        width={width}
        height={height}
        unoptimized
        draggable={false}
        className={styles.mono}
      />
      <Image
        src={brand.file}
        alt=""
        aria-hidden="true"
        width={width}
        height={height}
        unoptimized
        loading="lazy"
        draggable={false}
        className={styles.color}
      />
    </span>
  );
}
