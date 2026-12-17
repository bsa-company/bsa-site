import { Coffee, Jacket, Laptop, Milk, Mouse, Shirt, ShoppingBag, type LucideIcon } from "lucide-react";

/**
 * Configurateur « Votre logo partout » : les 8 produits, leurs photos et leurs zones d'impression.
 *
 * Photos : carrés, vue de face, fond #F2F2F0 (docs/images-a-generer.md, partie D), optimisées par
 * scripts/optimize-images.mjs. Si un fichier manque, l'aperçu affiche l'emplacement provisoire du design system
 * (gris 100, grain, icône) et le logo reste posé sur sa zone.
 *
 * Géométrie (mesurée le 4 décembre 2026 sur les photos livrées, grille de 5 % + détection des bords) :
 * - `plane` : la surface imprimable du produit, en % de la photo carrée (`x`, `y` = coin haut gauche, `w`, `h`).
 *   Absente : toute la photo, de face. Présente : le plan est incliné en 3D autour de son centre par
 *   `perspective(<perspective>cqw) rotateX() rotateY() rotate()` — `cqw` = 1 % de la largeur de l'aperçu, donc le
 *   rendu est identique quelle que soit la taille de l'aperçu (vérifié à 343 et 600 px). Paramètres ajustés
 *   numériquement (moindres carrés, `DOMMatrix` de Chromium) sur les 4 coins du produit détectés sur la photo,
 *   avec les proportions réelles du produit (housse 1,45:1, tapis 1,2:1) ; écart ≤ 0,4 % par coin.
 *   L'image téléchargée (canvas) applique exactement la même matrice.
 * - `zone` de chaque emplacement : en % du plan. Le logo y est contenu (`object-fit: contain`) et centré.
 * - `tone` : `clair` (logo en `multiply`, opacité 0,95) ou `sombre` (logo en `screen`, opacité 0,9 ; un logo foncé
 *   en « Couleurs d'origine » passe automatiquement en blanc).
 * - `pale` : produit blanc ou écru (mug, t-shirt, tote bag) : un logo clair y serait invisible, il passe
 *   automatiquement en noir en « Couleurs d'origine » (testé avec le logo blanc de BSA).
 */

export const PLACEMENT_KEYS = ["face", "coeur", "centre", "coin"] as const;
export type PlacementKey = (typeof PLACEMENT_KEYS)[number];

export type Zone = { x: number; y: number; w: number; h: number };

export type Plane = Zone & {
  /** Distance de perspective, en % de la largeur de l'aperçu (unité CSS `cqw`). */
  perspective: number;
  rotateX: number;
  rotateY: number;
  /** Rotation dans le plan de l'écran (degrés). */
  rotate: number;
};

export type Produit = {
  key: string;
  image: string;
  icon: LucideIcon;
  tone: "clair" | "sombre";
  pale?: boolean;
  plane?: Plane;
  /** Le premier emplacement est celui par défaut. */
  placements: readonly { key: PlacementKey; zone: Zone }[];
};

export const PRODUITS = [
  {
    // Mug blanc, anse à droite : corps de 18,5 à 75 % (centre 46,75 %), de 15 à 84 % en hauteur.
    key: "mug",
    image: "/images/configurateur/mug.webp",
    icon: Coffee,
    tone: "clair",
    pale: true,
    placements: [{ key: "face", zone: { x: 30, y: 31, w: 34, h: 38 } }],
  },
  {
    // Gourde noire : corps cylindrique de 37 à 63,5 % (centre 50,25 %) sous l'épaule (30 %).
    key: "gourde",
    image: "/images/configurateur/gourde.webp",
    icon: Milk,
    tone: "sombre",
    placements: [{ key: "face", zone: { x: 41.5, y: 44, w: 17, h: 28 } }],
  },
  {
    // T-shirt blanc : buste de 25 à 73 %, col de 40 à 60 % (bas du col à 12 %). Cœur = côté gauche du porteur.
    key: "tshirt",
    image: "/images/configurateur/tshirt.webp",
    icon: Shirt,
    tone: "clair",
    pale: true,
    placements: [
      { key: "coeur", zone: { x: 55, y: 19, w: 11, h: 9 } },
      { key: "centre", zone: { x: 36.5, y: 18, w: 26, h: 24 } },
    ],
  },
  {
    // Sweat à capuche noir : cordons jusqu'à 36 % (x 45 et 54 %), poche ventrale à partir de 59 %.
    key: "sweat",
    image: "/images/configurateur/sweat.webp",
    icon: Shirt,
    tone: "sombre",
    placements: [
      { key: "coeur", zone: { x: 58, y: 26, w: 10, h: 8 } },
      { key: "centre", zone: { x: 37, y: 39, w: 26, h: 17 } },
    ],
  },
  {
    // Doudoune noire : zip à 50 %, empiècement jusqu'à 27 %, couture suivante à 43 %.
    key: "doudoune",
    image: "/images/configurateur/doudoune.webp",
    icon: Jacket,
    tone: "sombre",
    placements: [{ key: "coeur", zone: { x: 57, y: 30, w: 11, h: 9 } }],
  },
  {
    // Tote bag écru : sac de 21 à 78 % (centre 49,5 %), ourlet du haut à 42 %, bas à 95 %.
    key: "totebag",
    image: "/images/configurateur/totebag.webp",
    icon: ShoppingBag,
    tone: "clair",
    pale: true,
    placements: [{ key: "centre", zone: { x: 32, y: 50, w: 35, h: 32 } }],
  },
  {
    // Housse grise, légèrement de biais (côté droit plus loin). Coins détectés : (7,7 ; 21,2) (91,3 ; 18,3)
    // (91,3 ; 76,9) (7,7 ; 83,7). Zone sous le rabat (bas du rabat à 33 % du plan).
    key: "housse",
    image: "/images/configurateur/housse.webp",
    icon: Laptop,
    tone: "clair",
    plane: { x: 5.96, y: 19.57, w: 89.5, h: 61.27, perspective: 555.6, rotateX: -8.33, rotateY: 21.28, rotate: -0.05 },
    placements: [{ key: "centre", zone: { x: 24, y: 46, w: 52, h: 38 } }],
  },
  {
    // Tapis de souris noir, vu légèrement d'en haut et tourné. Coins détectés : (3,4 ; 28,4) (77 ; 19)
    // (98,1 ; 69,1) (13 ; 81,4).
    key: "tapis",
    image: "/images/configurateur/tapis.webp",
    icon: Mouse,
    tone: "sombre",
    plane: { x: 7.77, y: 13.23, w: 81.25, h: 68.42, perspective: 290.08, rotateX: 40.74, rotateY: 3.58, rotate: -13.03 },
    placements: [
      { key: "centre", zone: { x: 25, y: 25, w: 50, h: 50 } },
      { key: "coin", zone: { x: 70, y: 72, w: 22, h: 20 } },
    ],
  },
] as const satisfies readonly Produit[];

export type ProduitKey = (typeof PRODUITS)[number]["key"];
export const PRODUIT_KEYS = PRODUITS.map((produit) => produit.key) as ProduitKey[];

export function produitByKey(key: string): Produit | undefined {
  return PRODUITS.find((produit) => produit.key === key);
}

/** Zone d'un emplacement (l'emplacement par défaut si celui demandé n'existe pas pour ce produit). */
export function zoneOf(produit: Produit, placement?: string): { key: PlacementKey; zone: Zone } {
  return produit.placements.find((item) => item.key === placement) ?? produit.placements[0];
}

/** Plan imprimable (toute la photo, de face, par défaut). */
export const FULL_PLANE: Plane = { x: 0, y: 0, w: 100, h: 100, perspective: 0, rotateX: 0, rotateY: 0, rotate: 0 };

export function planeOf(produit: Produit): Plane {
  return produit.plane ?? FULL_PLANE;
}

/**
 * Transformation du plan (autour de son centre). `unit` : `cqw` pour l'aperçu (CSS), `px` pour le canvas,
 * avec `scale` = taille de l'image / 100.
 */
export function planeTransform(plane: Plane, unit: "cqw" | "px" = "cqw", scale = 1): string | undefined {
  if (!plane.perspective && !plane.rotate) return undefined;
  const parts = [];
  if (plane.perspective) {
    parts.push(
      `perspective(${plane.perspective * scale}${unit})`,
      `rotateX(${plane.rotateX}deg)`,
      `rotateY(${plane.rotateY}deg)`,
    );
  }
  if (plane.rotate) parts.push(`rotate(${plane.rotate}deg)`);
  return parts.join(" ");
}

/**
 * Mise en page du logo posé sur un plan 3D (housse, tapis) : le logo est mis en page à `PLANE_RASTER` fois sa taille
 * d'affichage, puis réduit par le transform du plan. WebKit dessine un élément transformé en 3D dans une texture à la
 * taille de sa mise en page (× densité de l'écran) : la perspective agrandit la partie la plus proche, qui serait
 * sinon floue. Jamais l'inverse (agrandir par transform).
 */
export const PLANE_RASTER: number = 2;

export type LogoLayout = {
  /** Boîte de l'`<img>` du logo, en % de la photo carrée (= `cqw` : la photo est un conteneur carré). */
  left: number;
  top: number;
  width: number;
  height: number;
  /** Plan 3D seulement : transform du plan et son origine (centre du plan), en `cqw`. */
  transform?: string;
  transformOrigin?: string;
};

/**
 * Boîte du logo dans l'aperçu CSS : la zone de l'emplacement, agrandie ou réduite par `size` autour de son centre,
 * mise en page à sa taille d'affichage réelle (jamais `transform: scale()` : l'image serait mise en page à une autre
 * taille puis mise à l'échelle par le moteur de rendu). Sur un plan 3D,
 * l'`<img>` porte elle-même le transform du plan (même matrice que l'image téléchargée), avec pour origine le centre
 * du plan, et elle est mise en page à `PLANE_RASTER` fois sa taille (voir plus haut).
 */
export function logoLayout(produit: Produit, placement: string | undefined, size: number): LogoLayout {
  const plane = planeOf(produit);
  const { zone } = zoneOf(produit, placement);
  const width = (plane.w * zone.w * size) / 100;
  const height = (plane.h * zone.h * size) / 100;
  const left = plane.x + (plane.w * (zone.x + (zone.w * (1 - size)) / 2)) / 100;
  const top = plane.y + (plane.h * (zone.y + (zone.h * (1 - size)) / 2)) / 100;
  const transform = planeTransform(plane);
  if (!transform) return { left, top, width, height };
  // Centre du plan (origine du transform) ; la boîte agrandie de k autour de lui revient à sa place après scale(1/k).
  const k = PLANE_RASTER;
  const cx = plane.x + plane.w / 2;
  const cy = plane.y + plane.h / 2;
  const scaledLeft = cx + k * (left - cx);
  const scaledTop = cy + k * (top - cy);
  return {
    left: scaledLeft,
    top: scaledTop,
    width: k * width,
    height: k * height,
    transform: k === 1 ? transform : `${transform} scale(${1 / k})`,
    transformOrigin: `${cx - scaledLeft}cqw ${cy - scaledTop}cqw`,
  };
}

/** Encre du logo, pour choisir la fusion avec la photo. */
export type Ink = "fonce" | "clair" | "couleur";

/** Fusion du logo avec la photo : réalisme de l'impression (voir l'en-tête du fichier). */
export function logoBlend(
  tone: Produit["tone"],
  ink: Ink,
): { mixBlendMode: "multiply" | "screen" | "normal"; opacity: number } {
  if (tone === "clair") return { mixBlendMode: ink === "clair" ? "normal" : "multiply", opacity: 0.95 };
  return { mixBlendMode: ink === "fonce" ? "normal" : "screen", opacity: 0.9 };
}

/**
 * Flou très léger de l'impression, appliqué SEULEMENT à l'image téléchargée (canvas, `renderPreviewPng`), en px
 * pour une image de 640 px de large (mis à l'échelle). Jamais en `filter` CSS à l'écran : WebKit le calcule à basse
 * résolution et rend le logo flou sur iPhone (session 8).
 */
export const PRINT_BLUR = 0.3;
export const PRINT_BLUR_REFERENCE = 640;

/** Logo d'exemple (marque fictive NOVA), affiché tant qu'aucun logo n'est déposé. */
export const LOGO_EXEMPLE = {
  noir: "/images/configurateur/logo-exemple-nova.svg",
  blanc: "/images/configurateur/logo-exemple-nova-blanc.svg",
} as const;

/** Taille du logo : curseur de 60 % à 140 %, pas de 5 %. */
export const TAILLE = { min: 60, max: 140, step: 5, defaut: 100 } as const;

/** Quantité par produit dans le pack complet. */
export const QUANTITE_MAX = 99_999;
