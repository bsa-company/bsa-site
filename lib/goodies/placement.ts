import type { SiteObject } from "@/lib/bsa/contract";

/**
 * Placement du logo sur un objet du catalogue de la plateforme (cahier des pages, C4.4), codé une seule fois : il sert
 * au configurateur (aperçu, pack, image téléchargée) et à la fiche objet (`ApercuLogo`). Les formules sont celles du
 * moteur de l'Atelier (homographie et cylindre), pour que le logo tombe au même endroit que dans la plaquette PDF.
 *
 * Toutes les coordonnées de `printZone` sont en pixels de l'image `hd` (`photo.width` × `photo.height`) ; à l'écran,
 * elles sont multipliées par `k = largeur affichée / photo.width`.
 *
 * Trois cas :
 * - `quad` (surface vue de biais) : le logo, contenu dans le quadrilatère, est posé par une homographie du carré
 *   unité vers le quad (CSS `matrix3d`, ou cellules projetées sur canvas) ;
 * - `cylinder` (objet rond) : le logo s'enroule autour de l'axe vertical, dessiné colonne par colonne sur un canvas ;
 * - sinon, rectangle « contain » centré sur `center`.
 */

export type PrintZone = NonNullable<SiteObject["printZone"]>;
export type CataloguePhoto = NonNullable<SiteObject["photo"]>;
export type Point = [number, number];

/** Curseur « Taille » des objets du catalogue : 60 à 110 %, pas de 5, 100 % par défaut. */
export const TAILLE_CATALOGUE = { min: 60, max: 110, step: 5, defaut: 100 } as const;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Remplissage de la zone : `clamp(0,9 × curseur / 100, 0,1, 1)` (curseur 100 % → 0,9). */
export function fillFromSlider(sliderPct: number): number {
  return clamp((0.9 * sliderPct) / 100, 0.1, 1);
}

/** Taille envoyée à la plateforme (`need.pack.sizePct`) : `Math.round(fill × 100)` (curseur 100 % → 90). */
export function sizePctFromSlider(sliderPct: number): number {
  return Math.round(fillFromSlider(sliderPct) * 100);
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* Homographie                                                                                                       */
/* ------------------------------------------------------------------------------------------------------------------ */

/** Matrice 3 × 3 (h33 = 1), en lignes : x' = (a x + b y + c) / (g x + h y + 1), y' = (d x + e y + f) / (g x + h y + 1). */
export type Homography = [number, number, number, number, number, number, number, number, number];

/** Résolution d'un système linéaire 8 × 8 par pivot de Gauss (pivot partiel). */
function solve8(matrix: number[][], vector: number[]): number[] {
  const n = 8;
  const a = matrix.map((row, i) => [...row, vector[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let row = col + 1; row < n; row++) if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
    if (Math.abs(a[pivot][col]) < 1e-12) throw new Error("homographie dégénérée");
    [a[col], a[pivot]] = [a[pivot], a[col]];
    for (let row = col + 1; row < n; row++) {
      const factor = a[row][col] / a[col][col];
      for (let k = col; k <= n; k++) a[row][k] -= factor * a[col][k];
    }
  }
  const x = new Array<number>(n).fill(0);
  for (let row = n - 1; row >= 0; row--) {
    let sum = a[row][n];
    for (let k = row + 1; k < n; k++) sum -= a[row][k] * x[k];
    x[row] = sum / a[row][row];
  }
  return x;
}

/** Homographie qui envoie les 4 points `from` sur les 4 points `to` (même ordre). */
export function homography(from: Point[], to: Point[]): Homography {
  const rows: number[][] = [];
  const values: number[] = [];
  for (let i = 0; i < 4; i++) {
    const [u, v] = from[i];
    const [x, y] = to[i];
    rows.push([u, v, 1, 0, 0, 0, -u * x, -v * x]);
    values.push(x);
    rows.push([0, 0, 0, u, v, 1, -u * y, -v * y]);
    values.push(y);
  }
  const [a, b, c, d, e, f, g, h] = solve8(rows, values);
  return [a, b, c, d, e, f, g, h, 1];
}

export function applyHomography(H: Homography, u: number, v: number): Point {
  const w = H[6] * u + H[7] * v + H[8];
  return [(H[0] * u + H[1] * v + H[2]) / w, (H[3] * u + H[4] * v + H[5]) / w];
}

/** CSS `matrix3d` (ordre colonne) d'une homographie, avec `transform-origin: 0 0`. */
export function matrix3d(H: Homography): string {
  const [a, b, c, d, e, f, g, h] = H;
  return `matrix3d(${[a, d, 0, g, b, e, 0, h, 0, 0, 1, 0, c, f, 0, 1].map((n) => +n.toFixed(10)).join(",")})`;
}

const UNIT_SQUARE: Point[] = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

const dist = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1]);

/* ------------------------------------------------------------------------------------------------------------------ */
/* Placement (en pixels de l'image hd)                                                                               */
/* ------------------------------------------------------------------------------------------------------------------ */

export type CylinderPlacement = {
  kind: "cylinder";
  /** Largeur du logo mesurée le long de la surface, et sa hauteur. */
  W: number;
  Hh: number;
  /** Point du logo (s ∈ [−W/2, W/2], t ∈ [−Hh/2, Hh/2]) → point de l'image. */
  map: (s: number, t: number) => Point;
  /** Inverse en x : abscisse de l'image → s (pour dessiner colonne par colonne, alignées sur les pixels). */
  sAt: (x: number) => number;
  /** Boîte englobante (x, y, largeur, hauteur). */
  box: [number, number, number, number];
};

export type Placement =
  | { kind: "quad"; corners: [Point, Point, Point, Point] }
  | CylinderPlacement
  | { kind: "rect"; box: [number, number, number, number] };

/**
 * Placement d'un logo de proportion `aspect` (largeur / hauteur naturelles ; viewBox pour un SVG) avec le remplissage
 * `fill` (voir `fillFromSlider`).
 */
export function placeLogo(zone: PrintZone, aspect: number, fill: number): Placement {
  const a = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
  if (zone.quad) {
    const quad = zone.quad as Point[];
    const zw = (dist(quad[0], quad[1]) + dist(quad[3], quad[2])) / 2;
    const zh = (dist(quad[0], quad[3]) + dist(quad[1], quad[2])) / 2;
    const za = zw / zh;
    const [u, v] = a >= za ? [fill, (fill * za) / a] : [(fill * a) / za, fill];
    const s0 = (1 - u) / 2;
    const s1 = s0 + u;
    const t0 = (1 - v) / 2;
    const t1 = t0 + v;
    const H = homography(UNIT_SQUARE, quad);
    return {
      kind: "quad",
      corners: [applyHomography(H, s0, t0), applyHomography(H, s1, t0), applyHomography(H, s1, t1), applyHomography(H, s0, t1)],
    };
  }
  const [cx, cy] = zone.center;
  if (zone.cylinder) {
    const { axisX, radius: R, ellipse: e, maxHalfAngleDeg } = zone.cylinder;
    const theta0 = Math.asin(clamp((cx - axisX) / R, -1, 1));
    const limits = [zone.maxWidth * fill, (2 * R * maxHalfAngleDeg * Math.PI) / 180];
    if (zone.maxHeight !== null) limits.push(zone.maxHeight * fill * a);
    const W = Math.min(...limits);
    const Hh = W / a;
    const k = Math.sqrt(1 - e * e);
    const map = (s: number, t: number): Point => [
      cx + R * (Math.sin(theta0 + s / R) - Math.sin(theta0)),
      cy + t * k - e * R * (Math.cos(theta0) - Math.cos(theta0 + s / R)),
    ];
    // Boîte englobante : x est monotone sur [−W/2, W/2] (angle ≤ maxHalfAngleDeg < 90°), y échantillonné.
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i <= 64; i++) {
      const s = (i / 64 - 0.5) * W;
      for (const t of [-Hh / 2, Hh / 2]) {
        const [x, y] = map(s, t);
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
    const sAt = (x: number) => R * (Math.asin(clamp(Math.sin(theta0) + (x - cx) / R, -1, 1)) - theta0);
    return { kind: "cylinder", W, Hh, map, sAt, box: [minX, minY, maxX - minX, maxY - minY] };
  }
  const boxW = zone.maxWidth * fill;
  const boxH = (zone.maxHeight ?? zone.maxWidth) * fill;
  const scale = Math.min(boxW / a, boxH);
  const w = scale * a;
  const h = scale;
  return { kind: "rect", box: [cx - w / 2, cy - h / 2, w, h] };
}

/** Mélange : `multiply` si la zone le demande et que le logo n'est pas affiché en blanc ; sinon `normal`. */
export function blendOf(zone: PrintZone, white: boolean): "multiply" | "normal" {
  return zone.blend === "multiply" && !white ? "multiply" : "normal";
}

/** Opacité du logo (même réalisme que les 8 objets du configurateur : 0,95 en `multiply`, 0,9 sinon). */
export function opacityOf(blend: "multiply" | "normal"): number {
  return blend === "multiply" ? 0.95 : 0.9;
}

/**
 * Homographie CSS d'un quad : l'élément du logo est mis en page à `raster` fois sa taille projetée (WebKit dessine un
 * élément transformé en 3D à la taille de sa mise en page : la perspective agrandit la partie la plus proche, qui
 * serait sinon floue), puis ramené sur ses 4 coins par `matrix3d` (`transform-origin: 0 0`). `k` = échelle écran.
 */
export function quadCss(corners: Point[], aspect: number, k: number, raster = 2): { width: number; height: number; transform: string } {
  const screen = corners.map(([x, y]) => [x * k, y * k] as Point);
  const projected = (dist(screen[0], screen[1]) + dist(screen[3], screen[2])) / 2;
  const width = Math.max(1, projected * raster);
  const height = width / (aspect > 0 ? aspect : 1);
  const H = homography(
    [
      [0, 0],
      [width, 0],
      [width, height],
      [0, height],
    ],
    screen,
  );
  return { width, height, transform: matrix3d(H) };
}

/** Zone de mesure de la luminosité : boîte englobante de la zone d'impression (px de l'image hd). */
export function zoneBox(zone: PrintZone): [number, number, number, number] {
  if (zone.quad) {
    const xs = zone.quad.map((p) => p[0]);
    const ys = zone.quad.map((p) => p[1]);
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  }
  const w = zone.maxWidth;
  const h = zone.maxHeight ?? zone.maxWidth;
  return [zone.center[0] - w / 2, zone.center[1] - h / 2, w, h];
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* Dessin sur canvas                                                                                                 */
/* ------------------------------------------------------------------------------------------------------------------ */

function canvasOf(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

/**
 * Logo dessiné à une taille donnée (réductions successives de moitié, qualité haute ; jamais d'agrandissement d'un
 * bitmap au-delà de sa taille, un SVG est dessiné net à la taille demandée).
 */
export function logoBitmap(source: HTMLImageElement | HTMLCanvasElement, width: number, height: number): HTMLCanvasElement {
  let current: HTMLImageElement | HTMLCanvasElement = source;
  let cw = source instanceof HTMLImageElement ? source.naturalWidth || source.width : source.width;
  let ch = source instanceof HTMLImageElement ? source.naturalHeight || source.height : source.height;
  const draw = (w: number, h: number) => {
    const canvas = canvasOf(w, h);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(current, 0, 0, canvas.width, canvas.height);
    current = canvas;
    cw = canvas.width;
    ch = canvas.height;
    return canvas;
  };
  while (cw / 2 >= width && ch / 2 >= height) draw(cw / 2, ch / 2);
  return draw(width, height);
}

/**
 * Logo enroulé sur un cylindre, par bandes verticales d'1 pixel (C4.4) : pour chaque colonne de pixels du canvas, la
 * bande du logo qui y tombe (inverse exact de x(s)) est dessinée sur toute la hauteur de la colonne, entre y(s, −Hh/2)
 * et y(s, Hh/2). Colonnes alignées sur les pixels : aucune ligne claire entre deux bandes. `scale` = pixels du canvas
 * par pixel de l'image hd (k × densité de l'écran à l'écran) ; `offset` = coin haut gauche du canvas en pixels hd.
 * Le logo est préparé d'avance à la largeur du dessin (une colonne du logo ≈ un pixel du canvas : net).
 */
export function drawCylinder(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | HTMLCanvasElement,
  placement: CylinderPlacement,
  scale: number,
  offset: Point = [0, 0],
): void {
  const { W, Hh, map, sAt } = placement;
  const lw = Math.max(1, Math.round(W * scale));
  const lh = Math.max(1, Math.round(Hh * scale));
  const bitmap = logoBitmap(logo, lw, lh);
  const X = (s: number) => (map(s, 0)[0] - offset[0]) * scale;
  const Y = (s: number, t: number) => (map(s, t)[1] - offset[1]) * scale;
  const S = (x: number) => clamp(sAt(x / scale + offset[0]), -W / 2, W / 2);
  const left = X(-W / 2);
  const right = X(W / 2);
  ctx.imageSmoothingQuality = "high";
  for (let column = Math.floor(left); column < Math.ceil(right); column++) {
    const x0 = Math.max(column, left);
    const x1 = Math.min(column + 1, right);
    if (x1 <= x0) continue;
    const s0 = S(x0);
    const s1 = S(x1);
    if (s1 <= s0) continue;
    const u0 = (s0 / W + 0.5) * lw;
    const u1 = (s1 / W + 0.5) * lw;
    const middle = (s0 + s1) / 2;
    const top = Y(middle, -Hh / 2);
    ctx.drawImage(bitmap, u0, 0, Math.max(u1 - u0, 1e-3), lh, x0, top, x1 - x0, Y(middle, Hh / 2) - top);
  }
}

/** Logo posé sur un quad, par petites cellules projetées par l'homographie (image téléchargée). */
export function drawQuad(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | HTMLCanvasElement,
  corners: Point[],
  scale: number,
): void {
  const screen = corners.map(([x, y]) => [x * scale, y * scale] as Point);
  const width = (dist(screen[0], screen[1]) + dist(screen[3], screen[2])) / 2;
  const height = (dist(screen[0], screen[3]) + dist(screen[1], screen[2])) / 2;
  const source = logoBitmap(logo, Math.max(1, width * 2), Math.max(1, height * 2));
  const H = homography(UNIT_SQUARE, screen);
  const N = 48;
  const overlap = 1.03;
  const lw = source.width;
  const lh = source.height;
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const p00 = applyHomography(H, i / N, j / N);
      const p10 = applyHomography(H, (i + 1) / N, j / N);
      const p01 = applyHomography(H, i / N, (j + 1) / N);
      ctx.setTransform(p10[0] - p00[0], p10[1] - p00[1], p01[0] - p00[0], p01[1] - p00[1], p00[0], p00[1]);
      ctx.drawImage(source, (i * lw) / N, (j * lh) / N, lw / N, lh / N, 0, 0, overlap, overlap);
    }
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
}

/** Dessine le logo placé (les 3 cas) dans un canvas à l'échelle `scale` (pixels du canvas par pixel hd). */
export function drawPlacement(
  ctx: CanvasRenderingContext2D,
  logo: HTMLImageElement | HTMLCanvasElement,
  placement: Placement,
  scale: number,
): void {
  if (placement.kind === "quad") drawQuad(ctx, logo, placement.corners, scale);
  else if (placement.kind === "cylinder") drawCylinder(ctx, logo, placement, scale);
  else {
    const [x, y, w, h] = placement.box;
    const bitmap = logoBitmap(logo, Math.max(1, w * scale), Math.max(1, h * scale));
    ctx.drawImage(bitmap, x * scale, y * scale, w * scale, h * scale);
  }
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* Luminosité de la photo sous la zone (passage automatique en blanc ou en noir)                                     */
/* ------------------------------------------------------------------------------------------------------------------ */

const luminanceCache = new Map<string, Promise<number | null>>();

/**
 * Luminance moyenne (0 à 1) des pixels de la photo `w480` dans la zone d'impression. Null si la mesure est impossible
 * (image sans en-tête CORS : canvas « contaminé ») : pas de passage automatique.
 */
export function zoneLuminance(photo: CataloguePhoto, zone: PrintZone): Promise<number | null> {
  const key = `${photo.w480}|${zoneBox(zone).join(",")}`;
  const cached = luminanceCache.get(key);
  if (cached) return cached;
  const promise = (async () => {
    try {
      const image = new Image();
      image.crossOrigin = "anonymous";
      image.decoding = "async";
      image.src = photo.w480;
      await image.decode();
      const scale = image.naturalWidth / photo.width;
      const [x, y, w, h] = zoneBox(zone).map((value) => value * scale);
      const canvas = canvasOf(Math.max(1, w), Math.max(1, h));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(image, x, y, w, h, 0, 0, canvas.width, canvas.height);
      const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let sum = 0;
      let count = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue;
        sum += (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
        count++;
      }
      return count ? sum / count : null;
    } catch {
      return null;
    }
  })();
  luminanceCache.set(key, promise);
  return promise;
}

export type LogoColor = "original" | "blanc" | "noir";

/**
 * Couleur affichée sur un objet du catalogue (C4.4) : luminance < 0,45 → blanc automatique ; > 0,85 et logo blanc
 * (choisi, ou logo clair en couleurs d'origine) → noir automatique ; sinon la couleur choisie. Mesure impossible :
 * couleur choisie. `auto` dit si un passage automatique s'applique (message sous les pastilles).
 */
export function catalogueColor(
  luminance: number | null | undefined,
  chosen: LogoColor,
  ink: "fonce" | "clair" | "couleur",
): { color: LogoColor; auto: "blanc" | "noir" | null } {
  if (luminance === null || luminance === undefined) return { color: chosen, auto: null };
  if (luminance < 0.45 && chosen !== "blanc") return { color: "blanc", auto: "blanc" };
  const white = chosen === "blanc" || (chosen === "original" && ink === "clair");
  if (luminance > 0.85 && white) return { color: "noir", auto: "noir" };
  return { color: chosen, auto: null };
}

/** Le logo est-il affiché en blanc (mélange `normal`) ? */
export function isWhiteLogo(color: LogoColor, ink: "fonce" | "clair" | "couleur"): boolean {
  return color === "blanc" || (color === "original" && ink === "clair");
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* Image téléchargée                                                                                                 */
/* ------------------------------------------------------------------------------------------------------------------ */

async function loadCors(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.decoding = "async";
  image.src = src;
  await image.decode();
  return image;
}

/**
 * Image téléchargée pour un objet du catalogue (PNG à la taille de la photo hd, sans filigrane) : même placement que
 * l'aperçu, même mélange et même opacité, et le léger adoucissement d'impression des 8 objets du configurateur
 * (`printBlur` px pour 640 px de large), fait dans le canvas.
 */
export async function renderCataloguePng({
  photo,
  zone,
  logo,
  fill,
  blend,
  printBlur,
}: {
  photo: CataloguePhoto;
  zone: PrintZone;
  logo: string;
  fill: number;
  blend: "multiply" | "normal";
  printBlur: number;
}): Promise<Blob> {
  const [photoImage, logoImage] = await Promise.all([loadCors(photo.hd), loadCors(logo)]);
  const width = photoImage.naturalWidth || photo.width;
  const height = photoImage.naturalHeight || photo.height;
  const scale = width / photo.width;
  const canvas = canvasOf(width, height);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#f2f2f0";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(photoImage, 0, 0, width, height);

  const aspect = (logoImage.naturalWidth || 1) / (logoImage.naturalHeight || 1);
  const layer = canvasOf(width, height);
  const lctx = layer.getContext("2d");
  if (!lctx) throw new Error("canvas");
  drawPlacement(lctx, logoImage, placeLogo(zone, aspect, fill), scale);

  ctx.save();
  ctx.globalCompositeOperation = blend === "multiply" ? "multiply" : "source-over";
  ctx.globalAlpha = opacityOf(blend);
  ctx.filter = `blur(${(printBlur * width) / 640}px)`;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png"),
  );
}
