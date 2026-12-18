/**
 * Génère la carte « Un réseau international » (session 9 ; 23 pays en session 12) à partir de Natural Earth 1:50m
 * (paquet world-atlas, countries-50m, pays ADM0) : public/images/carte-reseau.svg (tracés) et
 * components/visuals/network-map-data.ts (dimensions, pays, repères numérotés).
 *
 *   node scripts/generate-network-map.mjs
 *
 * - Projection Natural Earth 1 (d3 geoNaturalEarth1), centrée sur le méridien du milieu de l'emprise (64° E) pour
 *   que l'Europe et l'Asie soient aussi peu inclinées l'une que l'autre, ajustée à l'emprise : longitude −19° à 147°,
 *   latitude 4,5° à 70°. Les 23 pays y tiennent sans coupe (Canaries et Madère comprises ; Hokkaido ; sud de la
 *   Thaïlande) ; seuls les territoires lointains restent hors cadre, comme avant (Açores, outre-mer français et
 *   néerlandais). Le haut va jusqu'à 70° N (Scandinavie) pour laisser de la place aux repères au-dessus de l'Europe.
 *   Les parallèles sont droits : le haut et le bas aussi.
 * - Chine : uniquement le territoire ADM0 « CHN » de Natural Earth (id 156) ; Taïwan, Hong Kong et Macao restent gris.
 * - Maroc : sans le Sahara occidental. Dans world-atlas 50m, le polygone « Morocco » couvre aussi le Sahara occidental
 *   (et celui de « W. Sahara » se referme à travers le Maroc) : les deux sont coupés sur la frontière de 27,657° N
 *   (27° 40′ N) — Maroc au nord, Sahara occidental (gris) au sud.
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

/** Les 23 pays du réseau (CLAUDE.md § 1), dans l'ordre de la liste et de l'animation : la France d'abord. */
const NETWORK = [
  { code: "fr", id: "250" },
  { code: "es", id: "724" },
  { code: "pt", id: "620" },
  { code: "it", id: "380" },
  { code: "de", id: "276" },
  { code: "be", id: "056" },
  { code: "nl", id: "528" },
  { code: "gb", id: "826" },
  { code: "ch", id: "756" },
  { code: "at", id: "040" },
  { code: "dk", id: "208" },
  { code: "pl", id: "616" },
  { code: "lt", id: "440" },
  { code: "hu", id: "348" },
  { code: "hr", id: "191" },
  { code: "gr", id: "300" },
  { code: "ma", id: "504" },
  { code: "tn", id: "788" },
  { code: "cn", id: "156" },
  { code: "vn", id: "704" },
  { code: "th", id: "764" },
  { code: "kr", id: "410" },
  { code: "jp", id: "392" },
];

/** Frontière Maroc / Sahara occidental (27° 40′ N, point triple avec l'Algérie dans world-atlas 50m). */
const MOROCCO_ID = "504";
const WESTERN_SAHARA_ID = "732";
const SAHARA_BORDER = 27.656898076793283;

/**
 * Repères numérotés des 23 pays (session 12 ; plus aucune pastille de nom), positions calculées par
 * scripts/place-network-labels.mjs (recherche sous contraintes sur les vrais tracés) puis contrôlées par
 * tests/e2e/carte-reseau.mjs. Trois placements, chacun calculé à la plus petite largeur de sa plage :
 * - `sm` (sous 768 px, carte de 280 px, repères de 18 px), `md` (768 à 1023 px, carte de 704 px, 20 px),
 *   `lg` (dès 1024 px, carte de 960 px, 22 px).
 * `at` = centre du repère, en degrés ; `dot` : le repère est décalé (il couvrirait un autre pays du réseau, ou le
 * pays est trop petit pour lui) et relié au pays par un trait de 1 px qui part de `dot` (point posé sur le pays).
 * Les repères gardent leur taille quand la carte grandit : ce qui est valide à la plus petite largeur d'une plage
 * l'est aussi au-dessus (repères resserrés sur leur centre, traits fixes en %).
 */
const PLACEMENT = {
  sm: [
    { code: "fr", at: [-12.764, 49.216], dot: [-1.163, 47.901] },
    { code: "es", at: [-3.342, 17.45], dot: [-0.116, 40.643] },
    { code: "pt", at: [-17.932, 40.9], dot: [-7.849, 40.643] },
    { code: "it", at: [19.25, 31.199], dot: [15.993, 40.643] },
    { code: "de", at: [42.623, 62.343], dot: [9.639, 53.749] },
    { code: "be", at: [-27.403, 62.343], dot: [3.064, 51.07] },
    { code: "nl", at: [5.694, 64.068], dot: [6.379, 53.21] },
    { code: "gb", at: [-13.741, 64.068], dot: [-3.626, 57.018] },
    { code: "ch", at: [5.128, 26.621], dot: [7.85, 46.854] },
    { code: "at", at: [46.737, 38.848], dot: [14.354, 47.377] },
    { code: "dk", at: [21.392, 64.068], dot: [9.828, 57.018] },
    { code: "pl", at: [47.686, 50.804], dot: [21.99, 51.603] },
    { code: "lt", at: [59.743, 57.294], dot: [25.146, 55.375] },
    { code: "hu", at: [58.108, 43.994], dot: [21.561, 47.901] },
    { code: "hr", at: [34.891, 36.293], dot: [14.245, 45.291] },
    { code: "gr", at: [30.839, 27.13], dot: [22.342, 37.57] },
    { code: "ma", at: [-14.851, 22.04], dot: [-10.261, 28.402] },
    { code: "tn", at: [16.79, 21.02], dot: [9.92, 32.981] },
    { code: "cn", at: [108.077, 32.981] },
    { code: "vn", at: [115.966, 12.853], dot: [105.438, 20.766] },
    { code: "th", at: [92.025, 11.319], dot: [100.247, 15.153] },
    { code: "kr", at: [129.3, 20.511], dot: [128.042, 35.528] },
    { code: "jp", at: [139.062, 36.548] },
  ],
  md: [
    { code: "fr", at: [2.3, 46.821] },
    { code: "es", at: [-3.095, 40.034] },
    { code: "pt", at: [-12.832, 39.728], dot: [-8.59, 38.811] },
    { code: "it", at: [14.176, 41.668] },
    { code: "de", at: [10.134, 50.59] },
    { code: "be", at: [-5.108, 62.726], dot: [3.577, 50.801] },
    { code: "nl", at: [4.416, 56.052], dot: [5.942, 52.499] },
    { code: "gb", at: [-1.435, 52.499] },
    { code: "ch", at: [14.543, 32.824], dot: [7.711, 46.406] },
    { code: "at", at: [27.308, 49.222], dot: [16.184, 48.28] },
    { code: "dk", at: [6.128, 60.019], dot: [9.665, 56.597] },
    { code: "pl", at: [19.781, 51.861] },
    { code: "lt", at: [25.623, 55.726] },
    { code: "hu", at: [29.255, 44.648], dot: [21.395, 47.654] },
    { code: "hr", at: [23.592, 44.235], dot: [17.407, 45.577] },
    { code: "gr", at: [21.556, 39.422] },
    { code: "ma", at: [-4.589, 33.331] },
    { code: "tn", at: [9.065, 33.533] },
    { code: "cn", at: [107.881, 32.926] },
    { code: "vn", at: [108.438, 15.098] },
    { code: "th", at: [101.311, 15.504] },
    { code: "kr", at: [127.821, 36.371] },
    { code: "jp", at: [138.588, 36.168] },
  ],
  lg: [
    { code: "fr", at: [2.333, 46.669] },
    { code: "es", at: [-3.627, 39.585] },
    { code: "pt", at: [-11.976, 39.66], dot: [-8.678, 38.987] },
    { code: "it", at: [12.848, 41.982] },
    { code: "de", at: [9.574, 50.816] },
    { code: "be", at: [0.874, 55.921], dot: [3.824, 50.816] },
    { code: "nl", at: [3.463, 58.493], dot: [6.214, 52.997] },
    { code: "gb", at: [-1.099, 52.215] },
    { code: "ch", at: [13.695, 34.891], dot: [7.607, 46.517] },
    { code: "at", at: [26.005, 48.733], dot: [15.199, 48.503] },
    { code: "dk", at: [9.661, 56.8] },
    { code: "pl", at: [20.187, 51.903] },
    { code: "lt", at: [25.063, 55.523] },
    { code: "hu", at: [21.955, 44.167], dot: [20.533, 46.669] },
    { code: "hr", at: [15.917, 44.242] },
    { code: "gr", at: [21.815, 39.585] },
    { code: "ma", at: [-6.098, 32.143] },
    { code: "tn", at: [9.768, 32.885] },
    { code: "cn", at: [108.256, 31.994] },
    { code: "vn", at: [105.182, 20.564] },
    { code: "th", at: [101.152, 15.504] },
    { code: "kr", at: [128.03, 36.601] },
    { code: "jp", at: [138.434, 36.155] },
  ],
};

/** Emprise : longitude −19° à 147°, latitude 4,5° à 70° (contour échantillonné tous les demi-degrés). */
const WEST = -19;
const EAST = 147;
const SOUTH = 4.5;
const NORTH = 70;
const frame = [];
for (let lon = WEST; lon <= EAST; lon += 0.5) frame.push([lon, SOUTH], [lon, NORTH]);
for (let lat = SOUTH; lat <= NORTH; lat += 0.5) frame.push([WEST, lat], [EAST, lat]);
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

/**
 * Coupe un polygone (ou multipolygone) en longitude / latitude par un parallèle : on garde le nord (`keep` = "north")
 * ou le sud. Sutherland-Hodgman sur chaque anneau (les arêtes de 50m sont courtes : le plan lon / lat suffit).
 */
function clipByLatitude(geometry, lat, keep) {
  const inside = ([, y]) => (keep === "north" ? y >= lat : y <= lat);
  const cut = (a, b) => [a[0] + ((lat - a[1]) * (b[0] - a[0])) / (b[1] - a[1]), lat];
  const clipRing = (ring) => {
    const open = ring.slice(0, -1);
    const out = [];
    for (let i = 0; i < open.length; i++) {
      const a = open[i];
      const b = open[(i + 1) % open.length];
      if (inside(a)) {
        out.push(a);
        if (!inside(b)) out.push(cut(a, b));
      } else if (inside(b)) out.push(cut(a, b));
    }
    return out.length >= 3 ? [...out, out[0]] : null;
  };
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  const kept = polygons
    .map((polygon) => polygon.map(clipRing).filter(Boolean))
    .filter((polygon) => polygon.length);
  return { type: "MultiPolygon", coordinates: kept };
}

const networkIds = new Set(NETWORK.map((country) => country.id));
const others = [];
const network = {};
for (const country of countries) {
  let geometry = country.geometry;
  if (country.id === MOROCCO_ID) geometry = clipByLatitude(geometry, SAHARA_BORDER, "north");
  if (country.id === WESTERN_SAHARA_ID) geometry = clipByLatitude(geometry, SAHARA_BORDER, "south");
  // Les pays du réseau gardent leurs îles (Baléares, Corse, Sicile, Hainan…), même petites.
  const d = toPath(geometry, networkIds.has(country.id) ? 0.3 : MIN_AREA);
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
    items.map(({ code, at, dot }) => ({ code, at: point(at), ...(dot ? { dot: point(dot) } : {}) })),
  ]),
);
const PLACEMENT_OPTIONAL = process.argv.includes("--sans-placement");
for (const range of Object.keys(placement)) {
  const codes = placement[range].map((item) => item.code).sort().join();
  if (codes !== NETWORK.map((country) => country.code).sort().join() && !PLACEMENT_OPTIONAL) {
    throw new Error(`Placement ${range} incomplet : lancer scripts/place-network-labels.mjs --write`);
  }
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
 * Projection Natural Earth 1 centrée sur ${(WEST + EAST) / 2}° E, emprise longitude ${WEST}° à ${EAST}°, latitude ${SOUTH}° à ${NORTH}°.
 * Les tracés sont dans public/images/carte-reseau.svg (fichier statique, mis en cache), pas dans le HTML. */

export const MAP_WIDTH = ${WIDTH};
export const MAP_HEIGHT = ${HEIGHT};

/** Fichier des tracés (le paramètre change avec le contenu : pas de cache périmé). */
export const MAP_FILE = "/images/carte-reseau.svg?v=${version}";

export type NetworkCode = ${NETWORK.map((country) => `"${country.code}"`).join(" | ")};

/** Pays du réseau, dans l'ordre de la liste, des numéros et de l'animation (la France d'abord). */
export const MAP_NETWORK: NetworkCode[] = ${JSON.stringify(NETWORK.map((country) => country.code))};

export type MapPoint = {
  /** Position en % de la largeur et de la hauteur de la carte. */
  left: number;
  top: number;
};

/** Repère numéroté : centre du cercle, et point posé sur le pays s'il est décalé (relié par un trait de 1 px). */
export type MapMarker = { code: NetworkCode; at: MapPoint; dot?: MapPoint };

/** Sous 768 px : repères de 18 px (calculé sur une carte de 280 px). */
export const MAP_MARKERS_SM: MapMarker[] = ${JSON.stringify(placement.sm)};

/** De 768 à 1023 px : repères de 20 px (calculé sur une carte de 704 px). */
export const MAP_MARKERS_MD: MapMarker[] = ${JSON.stringify(placement.md)};

/** Dès 1024 px : repères de 22 px (calculé sur une carte de 960 px). */
export const MAP_MARKERS_LG: MapMarker[] = ${JSON.stringify(placement.lg)};
`;

const target = path.join(process.cwd(), "components/visuals/network-map-data.ts");
fs.writeFileSync(target, file);
console.log(`${path.relative(process.cwd(), svgTarget)} : ${WIDTH}×${HEIGHT}, ${Math.round(Buffer.byteLength(svg) / 1024)} Ko`);
console.log(`${path.relative(process.cwd(), target)} : ${Buffer.byteLength(file)} octets`);
