/**
 * Génère la carte « Un réseau international » (session 9) à partir de Natural Earth 1:50m
 * (paquet world-atlas, countries-50m, pays ADM0) : public/images/carte-reseau.svg (tracés) et
 * components/visuals/network-map-data.ts (dimensions, pays, étiquettes).
 *
 *   node scripts/generate-network-map.mjs
 *
 * - Projection Natural Earth 1 (d3 geoNaturalEarth1), centrée sur le méridien du milieu de l'emprise (62° E) pour
 *   que l'Europe et l'Asie soient aussi peu inclinées l'une que l'autre, ajustée à l'emprise demandée :
 *   longitude −12° à 136°, latitude 5° à 62°. Les parallèles sont droits : le haut (62° N) et le bas (5° N) aussi.
 *   Tout ce qui sort du cadre est coupé (Russie, Afrique, Japon, Indonésie…).
 * - Chine : uniquement le territoire ADM0 « CHN » de Natural Earth (id 156) ; Taïwan, Hong Kong et Macao restent gris.
 * - Tracés simplifiés (Douglas-Peucker), coordonnées relatives arrondies : fichier léger.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";

const world = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), "node_modules/world-atlas/countries-50m.json"), "utf8"),
);
const countries = feature(world, world.objects.countries).features;

/** Les 11 pays du réseau (CLAUDE.md § 1), dans l'ordre de la liste et de l'animation : la France d'abord. */
const NETWORK = [
  { code: "fr", id: "250" },
  { code: "es", id: "724" },
  { code: "pt", id: "620" },
  { code: "it", id: "380" },
  { code: "de", id: "276" },
  { code: "be", id: "056" },
  { code: "nl", id: "528" },
  { code: "pl", id: "616" },
  { code: "lt", id: "440" },
  { code: "cn", id: "156" },
  { code: "vn", id: "704" },
];

/**
 * Noms des 11 pays sur la carte (session 10), positions calculées par scripts/place-network-labels.mjs (recherche
 * sous contraintes sur les vrais tracés, noms FR et EN) puis contrôlées par tests/e2e/carte-reseau.mjs.
 *
 * - `md` (768 à 1023 px, calculé sur une carte de 704 px) et `lg` (dès 1024 px, carte de 960 px) : une pastille par
 *   pays. `at` = point d'accroche en degrés ; `x` / `y` = position de la pastille par rapport au point
 *   ("start" : elle part du point vers la droite, "end" : elle finit sur le point, "below" : elle commence au point
 *   et descend, "above" : elle finit au point). Grands pays (France, Espagne, Italie, Allemagne, Chine, Vietnam) :
 *   pastille sur le pays ou juste à côté. Petits pays (Portugal, Belgique, Pays-Bas, Pologne, Lituanie) : pastille
 *   dans une zone libre, reliée au pays par un trait de 1 px qui va de `dot` (point posé sur le pays) à `at`.
 * - `mobile` (sous 768 px, calculé sur une carte de 280 px) : repère numéroté de 18 px centré en `at` ; `dot` : le
 *   repère est décalé (il couvrirait un pays voisin) et relié au pays par le même trait.
 * Les tailles ne bougent pas quand la carte grandit : ce qui est valide à la plus petite largeur de chaque plage
 * l'est aussi au-dessus (pastilles et repères se resserrent sur leur point d'accroche, traits fixes).
 */
const PLACEMENT = {
  md: [
    { code: "fr", at: [-1.43, 46.81], x: "center", y: "middle" },
    { code: "es", at: [-6.51, 38.39], x: "start", y: "below" },
    { code: "pt", at: [-5.09, 31.89], x: "center", y: "below", dot: [-8.14, 37.4] },
    { code: "it", at: [10.45, 42.4], x: "start", y: "below" },
    { code: "de", at: [13.73, 48.66], x: "start", y: "below" },
    { code: "be", at: [-2.62, 52.81], x: "end", y: "middle", dot: [4.14, 50.63] },
    { code: "nl", at: [-0.39, 56.26], x: "end", y: "above", dot: [5.34, 52.71] },
    { code: "pl", at: [19.8, 55.49], x: "end", y: "above", dot: [19.32, 53.28] },
    { code: "lt", at: [27.09, 55.1], x: "start", y: "above", dot: [23.97, 55.2] },
    { code: "cn", at: [107.85, 32.25], x: "center", y: "middle" },
    { code: "vn", at: [107.66, 15.47], x: "end", y: "above" },
  ],
  lg: [
    { code: "fr", at: [0.61, 46.91], x: "center", y: "middle" },
    { code: "es", at: [0.5, 40.25], x: "center", y: "middle" },
    { code: "pt", at: [-10.87, 44.2], x: "center", y: "above", dot: [-8.28, 41.32] },
    { code: "it", at: [9.45, 44.94], x: "start", y: "middle" },
    { code: "de", at: [9.32, 55.21], x: "center", y: "above" },
    { code: "be", at: [-3.81, 53.24], x: "end", y: "below", dot: [3.23, 50.94] },
    { code: "nl", at: [0.71, 54.92], x: "end", y: "above", dot: [5.12, 52.61] },
    { code: "pl", at: [27.25, 45.28], x: "start", y: "below", dot: [22.12, 49.57] },
    { code: "lt", at: [25.03, 56.63], x: "center", y: "above", dot: [23.92, 55.28] },
    { code: "cn", at: [108.02, 32.23], x: "center", y: "middle" },
    { code: "vn", at: [107.82, 16.94], x: "end", y: "above" },
  ],
  mobile: [
    { code: "fr", at: [1.29, 46.07] },
    { code: "es", at: [-2.65, 37.81] },
    { code: "pt", at: [-8.82, 31], dot: [-8.54, 37.58] },
    { code: "it", at: [15.33, 41.46] },
    { code: "de", at: [10.39, 53.14] },
    { code: "be", at: [-11.46, 51.23], dot: [2.9, 50.99] },
    { code: "nl", at: [-4.23, 57.01], dot: [4.38, 51.94] },
    { code: "pl", at: [31.35, 46.07], dot: [23.62, 50.52] },
    { code: "lt", at: [32.35, 57.01], dot: [24.41, 54.82] },
    { code: "cn", at: [108.13, 32.36] },
    { code: "vn", at: [107.84, 14.21] },
  ],
};

/** Emprise demandée : longitude −12° à 136°, latitude 5° à 62° (contour échantillonné tous les degrés). */
const WEST = -12;
const EAST = 136;
const SOUTH = 5;
const NORTH = 62;
const frame = [];
for (let lon = WEST; lon <= EAST; lon += 1) frame.push([lon, SOUTH], [lon, NORTH]);
for (let lat = SOUTH; lat <= NORTH; lat += 1) frame.push([WEST, lat], [EAST, lat]);
const framePoints = { type: "MultiPoint", coordinates: frame };

const WIDTH = 1000;
const TOLERANCE = 0.45; // simplification, en unités du viewBox (1000 de large)
const MIN_AREA = 1.5; // îlots plus petits : ignorés (unités²)

const projection = geoNaturalEarth1().rotate([-(WEST + EAST) / 2, 0]);
projection.fitWidth(WIDTH, framePoints);
const [[x0, y0], [x1, y1]] = geoPath(projection).bounds(framePoints);
const HEIGHT = Math.round((y1 - y0) * (WIDTH / (x1 - x0)));
projection.fitExtent(
  [
    [0, 0],
    [WIDTH, HEIGHT],
  ],
  framePoints,
);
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
function toPath(geometry, minArea = MIN_AREA) {
  let d = "";
  for (const ring of rings(geometry)) {
    if (area(ring) < minArea) continue;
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

const networkIds = new Set(NETWORK.map((country) => country.id));
const others = [];
const network = {};
for (const country of countries) {
  // Les pays du réseau gardent leurs îles (Baléares, Corse, Sicile, Hainan…), même petites.
  const d = toPath(country.geometry, networkIds.has(country.id) ? 0.3 : MIN_AREA);
  if (!d) continue;
  if (networkIds.has(country.id)) {
    network[country.id] = d;
  } else {
    others.push(d);
  }
}
for (const country of NETWORK) {
  if (!network[country.id]) throw new Error(`Pays introuvable dans Natural Earth : ${country.code} (${country.id})`);
}

const point = (at) => {
  const [px, py] = projection(at);
  return { left: Math.round((px / WIDTH) * 10000) / 100, top: Math.round((py / HEIGHT) * 10000) / 100 };
};
const placement = Object.fromEntries(
  Object.entries(PLACEMENT).map(([range, items]) => [
    range,
    items.map(({ code, at, x, y, dot }) => ({
      code,
      at: point(at),
      ...(x ? { x, y } : {}),
      ...(dot ? { dot: point(dot) } : {}),
    })),
  ]),
);
for (const range of Object.keys(placement)) {
  const codes = placement[range].map((item) => item.code).sort().join();
  if (codes !== NETWORK.map((country) => country.code).sort().join()) throw new Error(`Placement ${range} incomplet`);
}

// --- 1. SVG statique (public/images/carte-reseau.svg) : les tracés, référencés par <use href="…#fr"> ---
// Aucun remplissage imposé au rendu : couleurs, frontières et contour de survol viennent du <use> (héritage).
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}">` +
  `<g fill="#E5E5E5" stroke="#FAFAF8" stroke-width=".5" stroke-linejoin="round">` +
  `<path id="autres" vector-effect="non-scaling-stroke" d="${others.join("")}"/>` +
  `</g><g fill="#0A0A0A" stroke="#FAFAF8" stroke-width=".5" stroke-linejoin="round">` +
  NETWORK.map((country) => `<path id="${country.code}" vector-effect="non-scaling-stroke" d="${network[country.id]}"/>`).join("") +
  `</g></svg>\n`;
const svgTarget = path.join(process.cwd(), "public/images/carte-reseau.svg");
fs.mkdirSync(path.dirname(svgTarget), { recursive: true });
fs.writeFileSync(svgTarget, svg);
const version = createHash("sha1").update(svg).digest("hex").slice(0, 8);

// --- 2. Données pour le composant (dimensions, pays, étiquettes) ---
const file = `/* Fichier généré par scripts/generate-network-map.mjs — ne pas modifier à la main.
 * Source : Natural Earth 1:50m (domaine public), via le paquet world-atlas (countries-50m).
 * Projection Natural Earth 1 centrée sur 62° E, emprise longitude −12° à 136°, latitude 5° à 62°.
 * Les tracés sont dans public/images/carte-reseau.svg (fichier statique, mis en cache), pas dans le HTML. */

export const MAP_WIDTH = ${WIDTH};
export const MAP_HEIGHT = ${HEIGHT};

/** Fichier des tracés (le paramètre change avec le contenu : pas de cache périmé). */
export const MAP_FILE = "/images/carte-reseau.svg?v=${version}";

export type NetworkCode = ${NETWORK.map((country) => `"${country.code}"`).join(" | ")};

/** Pays du réseau, dans l'ordre de la liste et de l'animation (la France d'abord). */
export const MAP_NETWORK: NetworkCode[] = ${JSON.stringify(NETWORK.map((country) => country.code))};

export type MapPoint = {
  /** Position en % de la largeur et de la hauteur de la carte. */
  left: number;
  top: number;
};

/** Pastille (768 px et plus) : point d'accroche, position de la pastille par rapport à lui, trait éventuel. */
export type MapLabel = {
  code: NetworkCode;
  at: MapPoint;
  x: "center" | "start" | "end";
  y: "middle" | "above" | "below";
  /** Petit pays : point posé sur le pays, relié à \`at\` par un trait de 1 px. */
  dot?: MapPoint;
};

/** Repère numéroté (sous 768 px) : centre du cercle, et point posé sur le pays s'il est décalé. */
export type MapMarker = { code: NetworkCode; at: MapPoint; dot?: MapPoint };

/** De 768 à 1023 px (calculé sur une carte de 704 px). */
export const MAP_LABELS_MD: MapLabel[] = ${JSON.stringify(placement.md)};

/** Dès 1024 px (calculé sur une carte de 960 px). */
export const MAP_LABELS_LG: MapLabel[] = ${JSON.stringify(placement.lg)};

/** Sous 768 px (calculé sur une carte de 280 px). */
export const MAP_MARKERS: MapMarker[] = ${JSON.stringify(placement.mobile)};
`;

const target = path.join(process.cwd(), "components/visuals/network-map-data.ts");
fs.writeFileSync(target, file);
console.log(`${path.relative(process.cwd(), svgTarget)} : ${WIDTH}×${HEIGHT}, ${Math.round(Buffer.byteLength(svg) / 1024)} Ko`);
console.log(`${path.relative(process.cwd(), target)} : ${Buffer.byteLength(file)} octets`);
