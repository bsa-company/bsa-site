import type { Locale } from "@/i18n/routing";

/**
 * Les 12 marques de jouets (session 15), affichées UNIQUEMENT sur la page Jouets : elles restent hors de `BRANDS`
 * (lib/brands.ts), qui alimente le bandeau de l'accueil et de /sourcing. Ordre fixé par BSA.
 * Logos en couleurs d'origine dans public/brands/ ; sources : docs/marques.md.
 * `width` / `height` : dimensions du fichier recadré ; `weight` : correction optique faite à l'œil.
 */
export type ToyBrand = {
  key: string;
  name: Record<Locale, string>;
  file: string;
  width: number;
  height: number;
  weight: number;
};

const same = (name: string): Record<Locale, string> => ({ fr: name, en: name });

export const TOY_BRANDS: ToyBrand[] = [
  { key: "lego", name: same("LEGO"), file: "/brands/lego.svg", width: 180, height: 180, weight: 0.92 },
  { key: "playmobil", name: same("Playmobil"), file: "/brands/playmobil.svg", width: 56.78, height: 22.52, weight: 1 },
  { key: "barbie", name: same("Barbie"), file: "/brands/barbie.svg", width: 1000, height: 495, weight: 1 },
  { key: "hot-wheels", name: same("Hot Wheels"), file: "/brands/hot-wheels.svg", width: 146.38, height: 42.67, weight: 1 },
  { key: "nerf", name: same("Nerf"), file: "/brands/nerf.webp", width: 317, height: 158, weight: 1 },
  { key: "play-doh", name: same("Play-Doh"), file: "/brands/play-doh.webp", width: 260, height: 146, weight: 1 },
  { key: "pokemon", name: same("Pokémon"), file: "/brands/pokemon.webp", width: 300, height: 110, weight: 1 },
  { key: "hasbro", name: same("Hasbro"), file: "/brands/hasbro.svg", width: 288.98, height: 316, weight: 1 },
  { key: "mattel", name: same("Mattel"), file: "/brands/mattel.svg", width: 899.99, height: 898.19, weight: 1 },
  { key: "vtech", name: same("VTech"), file: "/brands/vtech.svg", width: 169.59, height: 42.4, weight: 1 },
  { key: "uno", name: same("UNO"), file: "/brands/uno.svg", width: 550, height: 385.55, weight: 1 },
  { key: "paw-patrol", name: { fr: "Pat' Patrouille", en: "PAW Patrol" }, file: "/brands/paw-patrol.webp", width: 300, height: 265, weight: 1 },
];

/**
 * Même équilibrage par surface que le bandeau (`logoSize()`, lib/brands.ts), aux bornes de cette grille :
 * de 28 à 48 px de haut, 100 px de large au maximum. La largeur l'emporte : un logotype très large passe sous 28 px.
 */
const MAX_HEIGHT = 48;
const MIN_HEIGHT = 28;
const MAX_WIDTH = 100;
const EXPONENT = 0.4;

export function toyLogoSize(brand: ToyBrand): { width: number; height: number } {
  const ratio = brand.width / brand.height;
  const balanced = MAX_HEIGHT * ratio ** -EXPONENT * brand.weight;
  const height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, balanced), MAX_WIDTH / ratio);
  const round = (value: number) => Math.round(value * 2) / 2;
  return { width: round(height * ratio), height: round(height) };
}
