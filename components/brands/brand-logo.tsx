import Image from "next/image";
import { logoSize, type Brand } from "@/lib/brands";
import { cn } from "@/lib/utils";
import styles from "./brands.module.css";

/**
 * Logo de marque (règle C, revue en session 9) : logo officiel en couleurs d'origine, à 100 %, sur tous les écrans ;
 * aucun changement au survol. Taille équilibrée par surface (lib/brands.ts, `logoSize`).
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
