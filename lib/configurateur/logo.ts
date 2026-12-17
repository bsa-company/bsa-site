import {
  PRINT_BLUR,
  PRINT_BLUR_REFERENCE,
  planeOf,
  planeTransform,
  zoneOf,
  type Ink,
  type Produit,
} from "@/lib/configurateur/produits";

/**
 * Traitement du logo dans le navigateur (configurateur « Votre logo partout »).
 * AUCUN envoi : le fichier est lu localement (`URL.createObjectURL`), dessiné dans un canvas, et affiché par des
 * `<img>` (jamais de SVG injecté dans le DOM : un SVG dans un `<img>` n'exécute aucun script et ne charge rien).
 */

export const LOGO_MAX_BYTES = 10 * 1024 * 1024;
export const LOGO_ACCEPT = ".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml";
type LogoKind = "png" | "jpg" | "webp" | "svg";
export type LogoError = "format" | "size" | "read";

const BY_TYPE: Record<string, LogoKind> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
};
const BY_EXTENSION: Record<string, LogoKind> = { png: "png", jpg: "jpg", jpeg: "jpg", webp: "webp", svg: "svg" };

/** Plus grand côté du logo rasterisé (px) : net dans l'aperçu comme dans l'image téléchargée. */
const MAX_SIDE = 1200;

/** Signature réelle du fichier (un fichier renommé n'est pas accepté). */
async function sniff(file: File): Promise<LogoKind | null> {
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const ascii = (from: number, to: number) => String.fromCharCode(...head.slice(from, to));
  if (head[0] === 0x89 && ascii(1, 4) === "PNG") return "png";
  if (head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return "jpg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (/<svg[\s>]/i.test(new TextDecoder().decode(head))) return "svg";
  return null;
}

export async function checkLogoFile(file: File): Promise<{ ok: true; kind: LogoKind } | { ok: false; error: LogoError }> {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (!(BY_TYPE[file.type] ?? BY_EXTENSION[extension])) return { ok: false, error: "format" };
  if (file.size > LOGO_MAX_BYTES) return { ok: false, error: "size" };
  const kind = await sniff(file);
  return kind ? { ok: true, kind } : { ok: false, error: "format" };
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas");
  return ctx;
}

export async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.decoding = "async";
  image.src = src;
  await image.decode();
  return image;
}

/** Proportions d'un SVG sans dimensions intrinsèques : lues dans le texte (attributs), jamais injectées. */
async function svgAspect(file: Blob): Promise<number | null> {
  const text = (await file.slice(0, 65536).text()).match(/<svg\b[^>]*>/i)?.[0] ?? "";
  const number = (name: string) => {
    const value = text.match(new RegExp(`\\s${name}\\s*=\\s*["']\\s*([\\d.]+)(px)?\\s*["']`, "i"))?.[1];
    return value ? Number.parseFloat(value) : NaN;
  };
  const width = number("width");
  const height = number("height");
  if (width > 0 && height > 0) return width / height;
  const viewBox = text.match(/viewBox\s*=\s*["']([^"']+)["']/i)?.[1]?.trim().split(/[\s,]+/).map(Number);
  if (viewBox && viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0) return viewBox[2] / viewBox[3];
  return null;
}

/**
 * Dessine le logo dans un canvas (plus grand côté : 1 200 px ; un SVG est rendu net à cette taille,
 * une image matricielle n'est jamais agrandie).
 */
export async function rasterizeLogo(source: Blob, kind: LogoKind): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(source);
  try {
    const image = await loadImage(url);
    let width = image.naturalWidth;
    let height = image.naturalHeight;
    if (kind === "svg") {
      const aspect = (await svgAspect(source)) ?? (width && height ? width / height : 1);
      width = aspect >= 1 ? MAX_SIDE : MAX_SIDE * aspect;
      height = aspect >= 1 ? MAX_SIDE / aspect : MAX_SIDE;
    } else {
      const ratio = Math.min(1, MAX_SIDE / Math.max(width, height));
      width *= ratio;
      height *= ratio;
    }
    const canvas = createCanvas(width, height);
    const ctx = context(canvas);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    // Lève une erreur si le canvas est « contaminé » (SVG non lisible) : le fichier est alors refusé.
    ctx.getImageData(0, 0, 1, 1);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Le logo a-t-il un fond blanc opaque (JPG, PNG sans transparence) ? Sert à activer « Retirer le fond blanc ». */
export function hasWhiteBackground(canvas: HTMLCanvasElement): boolean {
  const { width, height } = canvas;
  const data = context(canvas).getImageData(0, 0, width, height).data;
  let border = 0;
  let white = 0;
  const visit = (x: number, y: number) => {
    const i = (y * width + x) * 4;
    border += 1;
    if (data[i + 3] > 250 && Math.min(data[i], data[i + 1], data[i + 2]) >= 235) white += 1;
  };
  for (let x = 0; x < width; x += 2) {
    visit(x, 0);
    visit(x, height - 1);
  }
  for (let y = 0; y < height; y += 2) {
    visit(0, y);
    visit(width - 1, y);
  }
  return border > 0 && white / border > 0.9;
}

export type ProcessedLogo = { canvas: HTMLCanvasElement; ink: Ink };

/**
 * Prépare le logo : fond quasi blanc rendu transparent (option), marges transparentes retirées, et nature de
 * l'encre (luminance moyenne des pixels visibles, hors blanc) pour choisir la fusion avec chaque produit.
 */
export function processLogo(base: HTMLCanvasElement, removeWhite: boolean): ProcessedLogo {
  const { width, height } = base;
  const image = context(base).getImageData(0, 0, width, height);
  const data = image.data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  let weight = 0;
  let luminance = 0;
  let saturation = 0;
  let visible = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const min = Math.min(r, g, b);
      const max = Math.max(r, g, b);
      if (removeWhite && max - min < 24) {
        // Quasi blanc et peu saturé : transparent au-delà de 240, fondu progressif entre 215 et 240 (bords lissés).
        if (min >= 240) data[i + 3] = 0;
        else if (min > 215) data[i + 3] = Math.round((data[i + 3] * (240 - min)) / 25);
      }
      const alpha = data[i + 3] / 255;
      if (alpha <= 0.04) continue;
      visible += 1;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      // Encre : on ignore le blanc (fond conservé) pour juger la couleur du logo lui-même.
      if (min < 235) {
        weight += alpha;
        luminance += alpha * ((0.2126 * r + 0.7152 * g + 0.0722 * b) / 255);
        saturation += alpha * (max === 0 ? 0 : (max - min) / max);
      }
    }
  }

  if (maxX < 0) {
    // Logo entièrement blanc et fond retiré : rien de visible, on garde l'image d'origine.
    return { canvas: base, ink: "clair" };
  }

  const canvas = createCanvas(maxX - minX + 1, maxY - minY + 1);
  const ctx = context(canvas);
  if (removeWhite) {
    const full = createCanvas(width, height);
    context(full).putImageData(image, 0, 0);
    ctx.drawImage(full, -minX, -minY);
  } else {
    ctx.drawImage(base, -minX, -minY);
  }

  let ink: Ink = "clair";
  // Logo presque entièrement blanc (moins de 2 % d'encre) : encre claire.
  if (weight > visible * 0.02) {
    const meanLuminance = luminance / weight;
    const meanSaturation = saturation / weight;
    ink = meanLuminance < 0.45 ? "fonce" : meanSaturation > 0.25 ? "couleur" : "clair";
  }
  return { canvas, ink };
}

/** Recoloration par canvas : toutes les zones visibles en blanc ou en noir, transparence conservée. */
export function recolorLogo(source: HTMLCanvasElement, color: "blanc" | "noir"): HTMLCanvasElement {
  const canvas = createCanvas(source.width, source.height);
  const ctx = context(canvas);
  ctx.drawImage(source, 0, 0);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color === "blanc" ? "#ffffff" : "#0a0a0a";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))), "image/png"),
  );
}

/**
 * Logo réduit à une taille exacte en pixels de l'écran (aperçu, session 8) : réductions successives de moitié puis
 * réduction finale, qualité haute. Un navigateur qui réduit lui-même une image de 1 200 px à 150 px (WebKit, iPhone)
 * l'adoucit ; l'image ainsi préparée est affichée pixel pour pixel. Jamais d'agrandissement.
 */
export function resampleLogo(source: CanvasImageSource, from: { width: number; height: number }, width: number, height: number): Promise<Blob> {
  let current: CanvasImageSource = source;
  let currentWidth = from.width;
  let currentHeight = from.height;
  const draw = (w: number, h: number) => {
    const canvas = createCanvas(w, h);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(current, 0, 0, canvas.width, canvas.height);
    current = canvas;
    currentWidth = canvas.width;
    currentHeight = canvas.height;
    return canvas;
  };
  while (currentWidth / 2 >= width && currentHeight / 2 >= height) draw(currentWidth / 2, currentHeight / 2);
  return canvasToBlob(draw(width, height));
}

/**
 * Copie du logo pour le retrouver au retour sur la page (stockage de session) : en pleine définition (1 200 px,
 * `MAX_SIDE`) pour rester net sur un écran de densité 3, ou réduite (`maxSide`, 800 px) si le stockage est plein.
 */
export function snapshotLogo(base: HTMLCanvasElement, maxSide = MAX_SIDE): string {
  const ratio = Math.min(1, maxSide / Math.max(base.width, base.height));
  const canvas = createCanvas(base.width * ratio, base.height * ratio);
  context(canvas).drawImage(base, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/png");
}

/**
 * Image téléchargée (PNG, sans filigrane) : la photo du produit et le logo posé avec exactement la même géométrie
 * que l'aperçu CSS (plan 3D, zone, `object-fit: contain`, taille), la même fusion et le même flou (mis à l'échelle).
 */
export async function renderPreviewPng({
  produit,
  photo,
  logo,
  placement,
  size,
  blend,
}: {
  produit: Produit;
  /** Photo du produit (null : fond gris 100 de l'emplacement provisoire). */
  photo: string | null;
  logo: string;
  placement: string;
  size: number;
  blend: { mixBlendMode: "multiply" | "screen" | "normal"; opacity: number };
}): Promise<Blob> {
  const [photoImage, logoImage] = await Promise.all([photo ? loadImage(photo).catch(() => null) : null, loadImage(logo)]);
  const S = photoImage?.naturalWidth ?? 1200;
  const canvas = createCanvas(S, S);
  const ctx = context(canvas);
  ctx.fillStyle = "#f2f2f0";
  ctx.fillRect(0, 0, S, S);
  if (photoImage) ctx.drawImage(photoImage, 0, 0, S, S);

  // Calque du logo : plan du produit (px), puis zone et `contain` dans le repère du plan.
  const plane = planeOf(produit);
  const px = (plane.x / 100) * S;
  const py = (plane.y / 100) * S;
  const pw = (plane.w / 100) * S;
  const ph = (plane.h / 100) * S;
  const transform = planeTransform(plane, "px", S / 100);
  const matrix = new DOMMatrix()
    .translate(px + pw / 2, py + ph / 2)
    .multiply(transform ? new DOMMatrix(transform) : new DOMMatrix())
    .translate(-pw / 2, -ph / 2);

  const { zone } = zoneOf(produit, placement);
  const zx = (zone.x / 100) * pw;
  const zy = (zone.y / 100) * ph;
  const zw = (zone.w / 100) * pw;
  const zh = (zone.h / 100) * ph;
  const iw = logoImage.naturalWidth || logoImage.width;
  const ih = logoImage.naturalHeight || logoImage.height;
  const fit = Math.min(zw / iw, zh / ih) * size;
  const dw = iw * fit;
  const dh = ih * fit;
  const dx = zx + (zw - dw) / 2;
  const dy = zy + (zh - dh) / 2;
  // Logo rasterisé à 2 fois sa taille de sortie (un SVG reste net, même découpé en cellules).
  const k = Math.min(2, 2400 / Math.max(dw, dh));
  const source = createCanvas(dw * k, dh * k);
  const sctx = context(source);
  sctx.imageSmoothingQuality = "high";
  sctx.drawImage(logoImage, 0, 0, source.width, source.height);
  const lw = source.width;
  const lh = source.height;

  const layer = createCanvas(S, S);
  const lctx = context(layer);
  lctx.imageSmoothingQuality = "high";
  if (matrix.is2D) {
    lctx.setTransform(matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f);
    lctx.drawImage(source, dx, dy, dw, dh);
  } else {
    // Perspective : le logo est découpé en petites cellules, chacune projetée par la même matrice que le CSS.
    const project = (x: number, y: number) => {
      const point = matrix.transformPoint(new DOMPoint(x, y, 0, 1));
      return { x: point.x / point.w, y: point.y / point.w };
    };
    const N = 48;
    const overlap = 1.03;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const x0 = dx + (i * dw) / N;
        const y0 = dy + (j * dh) / N;
        const p00 = project(x0, y0);
        const p10 = project(x0 + dw / N, y0);
        const p01 = project(x0, y0 + dh / N);
        lctx.setTransform(p10.x - p00.x, p10.y - p00.y, p01.x - p00.x, p01.y - p00.y, p00.x, p00.y);
        lctx.drawImage(source, (i * lw) / N, (j * lh) / N, lw / N, lh / N, 0, 0, overlap, overlap);
      }
    }
  }

  ctx.save();
  ctx.globalCompositeOperation = blend.mixBlendMode === "normal" ? "source-over" : blend.mixBlendMode;
  ctx.globalAlpha = blend.opacity;
  ctx.filter = `blur(${(PRINT_BLUR * S) / PRINT_BLUR_REFERENCE}px)`;
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
  return canvasToBlob(canvas);
}
