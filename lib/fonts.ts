import { Archivo, Bodoni_Moda } from "next/font/google";

/**
 * Bodoni Moda : didone à fort contraste, cousine du logo (serif « pochoir » à empattements filiformes).
 * L'axe optique (opsz) affine les déliés dans les très grands titres.
 */
export const display = Bodoni_Moda({
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-bodoni",
  fallback: ["Didot", "Georgia", "serif"],
});

/**
 * Archivo : grotesque robuste, née pour la presse et l'affiche.
 * Son axe de largeur (wdth) donne des étiquettes étroites façon marquage logistique.
 */
export const text = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
  variable: "--font-archivo",
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
});
