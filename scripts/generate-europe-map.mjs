/**
 * Génère la carte plate de l'Europe (« Où nous produisons ») à partir de Natural Earth 1:50m
 * (paquet world-atlas, countries-50m) : public/images/carte-europe.svg (tracés) et
 * components/visuals/europe-map-data.ts (dimensions, pays, étiquettes).
 *
 *   node scripts/generate-europe-map.mjs
 *
 * - Projection azimutale équivalente de Lambert centrée sur 10° E, 52° N (celle de l'EPSG:3035,
 *   la référence pour les cartes de l'Europe) : surfaces justes, peu de déformation.
 * - Cadrage : de l'Irlande aux pays baltes (Lituanie, Lettonie, Estonie) et à la Pologne entiers (session 5),
 *   de la Norvège au nord du Maroc.
 *   Tout ce qui sort du cadre est coupé (Russie, outre-mer, Canaries, Açores, Svalbard…).
 * - Tracés simplifiés (Douglas-Peucker), coordonnées relatives arrondies : fichier léger.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { geoAzimuthalEqualArea, geoPath } from "d3-geo";
import { feature } from "topojson-client";

const world = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "node_modules/world-atlas/countries-50m.json"), "utf8"),
);
const countries = feature(world, world.objects.countries).features;

/** Pays de production validés (CLAUDE.md § 1), dans l'ordre de l'animation : la France d'abord. */
const PRODUCTION = [
  { code: "fr", id: "250" },
  { code: "es", id: "724" },
  { code: "pt", id: "620" },
  { code: "it", id: "380" },
  { code: "de", id: "276" },
  { code: "be", id: "056" },
  { code: "nl", id: "528" },
  { code: "lt", id: "440" },
];

/**
 * Étiquettes affichées sur la carte (France, Espagne, Italie, Allemagne, Lituanie) : position en degrés.
 * `above` : la pastille est posée au-dessus et à gauche du point (coin bas droit sur le point), pour ne pas masquer
 * un petit pays et ne jamais dépasser le bord droit de la carte (la Lituanie est plus petite que sa pastille :
 * point = l'angle nord-est de sa frontière).
 */
const LABELS = [
  { code: "fr", at: [2.4, 46.9] },
  { code: "es", at: [-3.9, 40.1] },
  { code: "it", at: [12.9, 42.6] },
  { code: "de", at: [10.2, 51.3] },
  { code: "lt", at: [26.6, 56.3], above: true },
];

/** Points qui doivent tenir dans le cadre (le cadrage est calculé à partir d'eux). */
const FRAME_POINTS = [
  [-10.7, 52.1], // ouest de l'Irlande
  [-8.2, 55.4], // nord de l'Irlande
  [27.3, 55.6], // est de la Lituanie
  [28.6, 56.1], // est de la Lettonie
  [28.6, 59.4], // nord-est de l'Estonie (Narva)
  [23.4, 59.8], // côte nord de l'Estonie
  [24.4, 50.4], // est de la Pologne
  [23.0, 49.0], // sud-est de la Pologne
  [8.0, 62.6], // Norvège (côte ouest)
  [16.0, 62.6], // Suède
  [-9.6, 35.6], // Atlantique, latitude du nord du Maroc
  [-5.0, 34.5], // nord du Maroc (Tanger, Tétouan)
  [15.2, 36.6], // sud de la Sicile
];

const WIDTH = 1000;
const PADDING = 6;
const TOLERANCE = 0.55; // simplification, en unités du viewBox (1000 de large)
const MIN_AREA = 2.5; // îlots plus petits : ignorés (unités²)

const projection = geoAzimuthalEqualArea().rotate([-10, -52]);
const framePoints = { type: "MultiPoint", coordinates: FRAME_POINTS };

// 1. Proportions du cadre à partir des points de référence
projection.fitWidth(WIDTH - 2 * PADDING, framePoints);
const [[x0, y0], [x1, y1]] = geoPath(projection).bounds(framePoints);
const HEIGHT = Math.round((y1 - y0) * ((WIDTH - 2 * PADDING) / (x1 - x0)) + 2 * PADDING);
projection.fitExtent(
  [
    [PADDING, PADDING],
    [WIDTH - PADDING, HEIGHT - PADDING],
  ],
  framePoints,
);
// 2. Tout ce qui dépasse du cadre est coupé
projection.clipExtent([
  [0, 0],
  [WIDTH, HEIGHT],
]);

// --- Relevé des anneaux projetés -------------------------------------------------------
function rings(geometry) {
  const out = [];
  let ring = null;
  const context = {
    moveTo(x, y) {
      ring = [[x, y]];
      out.push(ring);
    },
    lineTo(x, y) {
      ring.push([x, y]);
    },
    closePath() {},
    arc() {},
    rect() {},
  };
  geoPath(projection, context)(geometry);
  return out;
}

function area(ring) {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    sum += (ring[j][0] + ring[i][0]) * (ring[j][1] - ring[i][1]);
  }
  return Math.abs(sum / 2);
}

function simplify(points, tolerance) {
  if (points.length <= 4) return points;
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const stack = [[0, points.length - 1]];
  const sq = tolerance * tolerance;
  while (stack.length) {
    const [first, last] = stack.pop();
    let max = 0;
    let index = 0;
    const [ax, ay] = points[first];
    const [bx, by] = points[last];
    const dx = bx - ax;
    const dy = by - ay;
    const len = dx * dx + dy * dy;
    for (let i = first + 1; i < last; i++) {
      const [px, py] = points[i];
      let t = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
      t = Math.max(0, Math.min(1, t));
      const ex = ax + t * dx - px;
      const ey = ay + t * dy - py;
      const d = ex * ex + ey * ey;
      if (d > max) {
        max = d;
        index = i;
      }
    }
    if (max > sq) {
      keep[index] = 1;
      stack.push([first, index], [index, last]);
    }
  }
  return points.filter((_, i) => keep[i]);
}

const round = (value) => Math.round(value * 10) / 10;
const num = (value) => {
  const text = String(round(value));
  return text.replace(/^(-?)0\./, "$1.");
};

/** Tracé SVG compact : coordonnées relatives à une décimale. */
function toPath(geometry) {
  let d = "";
  for (const ring of rings(geometry)) {
    if (area(ring) < MIN_AREA) continue;
    const points = simplify(ring, TOLERANCE).map(([x, y]) => [round(x), round(y)]);
    if (points.length < 3) continue;
    let [px, py] = points[0];
    d += `M${num(px)} ${num(py)}l`;
    const steps = [];
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i];
      const dx = round(x - px);
      const dy = round(y - py);
      if (dx === 0 && dy === 0) continue;
      steps.push(`${num(dx)}${dy < 0 ? "" : " "}${num(dy)}`.replace(/ -/g, "-"));
      px = x;
      py = y;
    }
    d += steps.join(" ").replace(/ -/g, "-") + "z";
  }
  return d;
}

const productionIds = new Set(PRODUCTION.map((country) => country.id));
const others = [];
const production = {};
for (const country of countries) {
  const d = toPath(country.geometry);
  if (!d) continue;
  if (productionIds.has(country.id)) {
    production[country.id] = d;
  } else {
    others.push(d);
  }
}

const labels = LABELS.map(({ code, at, above }) => {
  const [x, y] = projection(at);
  return {
    code,
    x: Math.round((x / WIDTH) * 10000) / 100,
    y: Math.round((y / HEIGHT) * 10000) / 100,
    ...(above ? { above: true } : {}),
  };
});

// --- 1. SVG statique (public/images/carte-europe.svg) : les tracés, référencés par <use href="…#fr"> ---
// Aucun remplissage sur les tracés : couleurs, frontières et contour de survol viennent du <use> (héritage).
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}">` +
  `<g fill="#E5E5E5" stroke="#FAFAF8" stroke-width=".5" stroke-linejoin="round">` +
  `<path id="autres" vector-effect="non-scaling-stroke" d="${others.join("")}"/>` +
  `</g><g fill="#0A0A0A" stroke="#FAFAF8" stroke-width=".5" stroke-linejoin="round">` +
  PRODUCTION.map((country) => `<path id="${country.code}" vector-effect="non-scaling-stroke" d="${production[country.id]}"/>`).join("") +
  `</g></svg>\n`;
const svgTarget = path.join(process.cwd(), "public/images/carte-europe.svg");
fs.mkdirSync(path.dirname(svgTarget), { recursive: true });
fs.writeFileSync(svgTarget, svg);
const version = createHash("sha1").update(svg).digest("hex").slice(0, 8);

// --- 2. Données pour le composant (dimensions, pays, étiquettes) ---
const file = `/* Fichier généré par scripts/generate-europe-map.mjs — ne pas modifier à la main.
 * Source : Natural Earth 1:50m (domaine public), via le paquet world-atlas (countries-50m).
 * Projection azimutale équivalente de Lambert centrée sur 10° E, 52° N (EPSG:3035).
 * Les tracés sont dans public/images/carte-europe.svg (fichier statique, mis en cache), pas dans le HTML. */

export const MAP_WIDTH = ${WIDTH};
export const MAP_HEIGHT = ${HEIGHT};

/** Fichier des tracés (le paramètre change avec le contenu : pas de cache périmé). */
export const MAP_FILE = "/images/carte-europe.svg?v=${version}";

export type ProductionCode = ${PRODUCTION.map((country) => `"${country.code}"`).join(" | ")};

/** Pays de production, dans l'ordre de l'animation (la France d'abord). */
export const MAP_PRODUCTION: ProductionCode[] = ${JSON.stringify(PRODUCTION.map((country) => country.code))};

/** Étiquettes : position en % de la largeur et de la hauteur de la carte (\`above\` : pastille au-dessus et à gauche du point). */
export const MAP_LABELS: { code: ProductionCode; x: number; y: number; above?: boolean }[] = ${JSON.stringify(labels)};
`;

const target = path.join(process.cwd(), "components/visuals/europe-map-data.ts");
fs.writeFileSync(target, file);
console.log(`${path.relative(process.cwd(), svgTarget)} : ${WIDTH}×${HEIGHT}, ${Math.round(Buffer.byteLength(svg) / 1024)} Ko`);
console.log(`${path.relative(process.cwd(), target)} : ${Buffer.byteLength(file)} octets`);
