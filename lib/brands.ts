import type { RayonKey } from "@/lib/rayons";

/**
 * Les marques que BSA propose (liste validée par la direction, session 2).
 * Logos officiels dans public/brands/ ; sources exactes et dates : docs/marques.md.
 * Formulation obligatoire sur le site : « Les marques que nous proposons ».
 * JAMAIS « partenaires », « distributeur officiel » ni « agréé ».
 *
 * `width` / `height` : dimensions du fichier recadré au plus près du dessin (proportions).
 * `weight` : correction optique faite à la main (pastilles pleines et logos massifs < 1, tracés fins > 1).
 */
export type Brand = {
  key: string;
  name: string;
  /** Logo d'origine, en couleurs (affiché au survol, desktop). */
  file: string;
  /** Version monochrome #1A1A1A à réserves ajourées (scripts/generate-brand-mono.mjs), même cadrage. */
  mono: string;
  width: number;
  height: number;
  weight: number;
  rayons: RayonKey[];
};

export const BRANDS: Brand[] = [
  { key: "barilla", name: "Barilla", file: "/brands/barilla.svg", mono: "/brands/mono/barilla.svg", width: 567, height: 227, weight: 0.95, rayons: ["salee"] },
  { key: "heinz", name: "Heinz", file: "/brands/heinz.svg", mono: "/brands/mono/heinz.svg", width: 112, height: 45.1, weight: 1, rayons: ["salee"] },
  { key: "bonduelle", name: "Bonduelle", file: "/brands/bonduelle.svg", mono: "/brands/mono/bonduelle.svg", width: 697, height: 298.6, weight: 1.02, rayons: ["salee"] },
  { key: "nutella", name: "Nutella", file: "/brands/nutella.svg", mono: "/brands/mono/nutella.svg", width: 251, height: 73.1, weight: 0.95, rayons: ["sucree"] },
  { key: "ferrero", name: "Ferrero", file: "/brands/ferrero.svg", mono: "/brands/mono/ferrero.svg", width: 238.1, height: 30.1, weight: 0.85, rayons: ["sucree"] },
  { key: "milka", name: "Milka", file: "/brands/milka.svg", mono: "/brands/mono/milka.svg", width: 491.5, height: 238.3, weight: 1, rayons: ["sucree"] },
  { key: "lindt", name: "Lindt", file: "/brands/lindt.svg", mono: "/brands/mono/lindt.svg", width: 162.35, height: 45.7, weight: 1.1, rayons: ["sucree"] },
  { key: "haribo", name: "Haribo", file: "/brands/haribo.svg", mono: "/brands/mono/haribo.svg", width: 1381.61, height: 367.34, weight: 0.92, rayons: ["sucree"] },
  { key: "kelloggs", name: "Kellogg's", file: "/brands/kelloggs.svg", mono: "/brands/mono/kelloggs.svg", width: 999.5, height: 349.5, weight: 1.05, rayons: ["sucree"] },
  { key: "lu", name: "LU", file: "/brands/lu.svg", mono: "/brands/mono/lu.svg", width: 264.7, height: 356.4, weight: 0.95, rayons: ["sucree"] },
  { key: "pringles", name: "Pringles", file: "/brands/pringles.svg", mono: "/brands/mono/pringles.svg", width: 58.7, height: 75, weight: 1, rayons: ["aperitif"] },
  { key: "lays", name: "Lay's", file: "/brands/lays.svg", mono: "/brands/mono/lays.svg", width: 251.5, height: 231.6, weight: 1, rayons: ["aperitif"] },
  { key: "coca-cola", name: "Coca-Cola", file: "/brands/coca-cola.svg", mono: "/brands/mono/coca-cola.svg", width: 615.4, height: 193.1, weight: 1.06, rayons: ["boissons"] },
  { key: "red-bull", name: "Red Bull", file: "/brands/red-bull.svg", mono: "/brands/mono/red-bull.svg", width: 600.9, height: 142.9, weight: 0.9, rayons: ["boissons"] },
  { key: "nescafe", name: "Nescafé", file: "/brands/nescafe.svg", mono: "/brands/mono/nescafe.svg", width: 494.3, height: 121, weight: 0.92, rayons: ["cafe"] },
  { key: "lipton", name: "Lipton", file: "/brands/lipton.png", mono: "/brands/mono/lipton.svg", width: 102, height: 128, weight: 1, rayons: ["cafe"] },
  { key: "garnier", name: "Garnier", file: "/brands/garnier.svg", mono: "/brands/mono/garnier.svg", width: 1881.6, height: 308, weight: 1, rayons: ["beaute"] },
  { key: "nivea", name: "Nivea", file: "/brands/nivea.svg", mono: "/brands/mono/nivea.svg", width: 500, height: 500, weight: 0.92, rayons: ["beaute", "hygiene"] },
  { key: "dove", name: "Dove", file: "/brands/dove.svg", mono: "/brands/mono/dove.svg", width: 749.2, height: 271.6, weight: 1, rayons: ["hygiene", "beaute"] },
  { key: "colgate", name: "Colgate", file: "/brands/colgate.svg", mono: "/brands/mono/colgate.svg", width: 205.9, height: 42.4, weight: 0.9, rayons: ["hygiene"] },
  { key: "gillette", name: "Gillette", file: "/brands/gillette.svg", mono: "/brands/mono/gillette.svg", width: 105.7, height: 25.6, weight: 0.92, rayons: ["hygiene"] },
  { key: "ariel", name: "Ariel", file: "/brands/ariel.png", mono: "/brands/mono/ariel.svg", width: 281, height: 292, weight: 1, rayons: ["entretien"] },
];

/**
 * Équilibrage optique par surface (session 5), et non plus par hauteur :
 * - hauteur = 44 × (largeur / hauteur)^-0,4 : un logo large garde plus de surface qu'à hauteur égale, mais moins
 *   qu'en proportion de sa largeur ;
 * - bornée entre 28 px (logotypes très larges : Coca-Cola, Garnier, Nescafé, Kellogg's…) et 44 px (emblèmes compacts :
 *   LU, Pringles, Lay's, Nivea, Lipton, Ariel…), largeur ≤ 160 px ;
 * - puis `weight`, correction faite à l'œil sur la version monochrome (pastilles pleines < 1, tracés fins > 1).
 */
const MAX_HEIGHT = 44;
const MIN_HEIGHT = 28;
const MAX_WIDTH = 160;
const EXPONENT = 0.4;

/** Taille d'affichage équilibrée optiquement (version monochrome et version couleur, même cadrage). */
export function logoSize(brand: Brand): { width: number; height: number } {
  const ratio = brand.width / brand.height;
  let height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, MAX_HEIGHT * ratio ** -EXPONENT));
  height = Math.min(height, MAX_WIDTH / ratio) * brand.weight;
  const round = (value: number) => Math.round(value * 2) / 2;
  return { width: round(height * ratio), height: round(height) };
}

export function brandsForRayon(rayon: RayonKey): Brand[] {
  return BRANDS.filter((brand) => brand.rayons.includes(rayon));
}
