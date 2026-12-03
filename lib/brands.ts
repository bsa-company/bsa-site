import type { RayonKey } from "@/lib/rayons";

/**
 * Les marques que BSA propose (liste validée par la direction, session 2).
 * Logos officiels dans public/brands/ ; sources exactes et dates : docs/marques.md.
 * Formulation obligatoire sur le site : « Les marques que nous proposons ».
 * JAMAIS « partenaires », « distributeur officiel » ni « agréé ».
 *
 * `width` / `height` : dimensions du fichier recadré au plus près du dessin (proportions).
 * `weight` : correction optique faite à la main (logos pleins et massifs < 1, logos fins > 1).
 */
export type Brand = {
  key: string;
  name: string;
  file: string;
  width: number;
  height: number;
  weight: number;
  rayons: RayonKey[];
};

export const BRANDS: Brand[] = [
  { key: "barilla", name: "Barilla", file: "/brands/barilla.svg", width: 567, height: 227, weight: 0.88, rayons: ["salee"] },
  { key: "heinz", name: "Heinz", file: "/brands/heinz.svg", width: 112, height: 45.1, weight: 0.92, rayons: ["salee"] },
  { key: "bonduelle", name: "Bonduelle", file: "/brands/bonduelle.svg", width: 697, height: 298.6, weight: 0.96, rayons: ["salee"] },
  { key: "nutella", name: "Nutella", file: "/brands/nutella.svg", width: 251, height: 73.1, weight: 0.95, rayons: ["sucree"] },
  { key: "ferrero", name: "Ferrero", file: "/brands/ferrero.svg", width: 238.1, height: 30.1, weight: 1, rayons: ["sucree"] },
  { key: "milka", name: "Milka", file: "/brands/milka.svg", width: 491.5, height: 238.3, weight: 1, rayons: ["sucree"] },
  // TODO-RAPHY : logo vectoriel officiel de Lindt (le site lindt.fr ne propose qu'un PNG de 143 × 40 px).
  { key: "lindt", name: "Lindt", file: "/brands/lindt.png", width: 143, height: 40, weight: 1.08, rayons: ["sucree"] },
  { key: "haribo", name: "Haribo", file: "/brands/haribo.png", width: 334, height: 96, weight: 0.95, rayons: ["sucree"] },
  { key: "kelloggs", name: "Kellogg's", file: "/brands/kelloggs.svg", width: 999.5, height: 349.5, weight: 1, rayons: ["sucree"] },
  { key: "lu", name: "LU", file: "/brands/lu.svg", width: 264.7, height: 356.4, weight: 1, rayons: ["sucree"] },
  // TODO-RAPHY : logo officiel complet de Pringles (avec le visage de « Mr. P ») introuvable en accès libre.
  // La marque n'est pas affichée tant que le fichier n'est pas fourni (voir docs/marques.md).
  { key: "lays", name: "Lay's", file: "/brands/lays.svg", width: 251.5, height: 231.6, weight: 1, rayons: ["aperitif"] },
  { key: "coca-cola", name: "Coca-Cola", file: "/brands/coca-cola.svg", width: 615.4, height: 193.1, weight: 1.05, rayons: ["boissons"] },
  { key: "red-bull", name: "Red Bull", file: "/brands/red-bull.svg", width: 600.9, height: 142.9, weight: 0.95, rayons: ["boissons"] },
  { key: "nescafe", name: "Nescafé", file: "/brands/nescafe.svg", width: 494.3, height: 121, weight: 0.95, rayons: ["cafe"] },
  { key: "lipton", name: "Lipton", file: "/brands/lipton.png", width: 102, height: 128, weight: 0.94, rayons: ["cafe"] },
  { key: "garnier", name: "Garnier", file: "/brands/garnier.svg", width: 1881.6, height: 308, weight: 1, rayons: ["beaute"] },
  { key: "nivea", name: "Nivea", file: "/brands/nivea.svg", width: 500, height: 500, weight: 0.9, rayons: ["beaute", "hygiene"] },
  { key: "dove", name: "Dove", file: "/brands/dove.svg", width: 749.2, height: 271.6, weight: 1, rayons: ["hygiene", "beaute"] },
  { key: "colgate", name: "Colgate", file: "/brands/colgate.svg", width: 205.9, height: 42.4, weight: 0.95, rayons: ["hygiene"] },
  { key: "gillette", name: "Gillette", file: "/brands/gillette.svg", width: 105.7, height: 25.6, weight: 0.92, rayons: ["hygiene"] },
  { key: "ariel", name: "Ariel", file: "/brands/ariel.png", width: 123, height: 128, weight: 1, rayons: ["entretien"] },
];

/** Règle C : hauteur 32 px au maximum, largeur 120 px au maximum. */
const MAX_HEIGHT = 32;
const MAX_WIDTH = 120;
/** Surface visuelle cible (px²) : tous les logos paraissent de même poids. */
const TARGET_AREA = 2600;

/** Taille d'affichage équilibrée optiquement, dans la limite de 32 × 120 px. */
export function logoSize(brand: Brand): { width: number; height: number } {
  const ratio = brand.width / brand.height;
  let height = Math.min(MAX_HEIGHT, Math.sqrt(TARGET_AREA / ratio)) * brand.weight;
  height = Math.min(height, MAX_HEIGHT, MAX_WIDTH / ratio);
  const round = (value: number) => Math.round(value * 2) / 2;
  return { width: round(height * ratio), height: round(height) };
}

export function brandsForRayon(rayon: RayonKey): Brand[] {
  return BRANDS.filter((brand) => brand.rayons.includes(rayon));
}
