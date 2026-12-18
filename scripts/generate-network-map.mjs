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
 * Étiquettes (France, Espagne, Italie, Allemagne, Pologne, Chine, Vietnam ; pas de pastille sur les petits pays :
 * Portugal, Belgique, Pays-Bas, Lituanie, qui sont dans la liste). Point d'accroche en degrés, puis position de la
 * pastille par rapport au point :
 * - `x` : "center" (centrée), "start" (la pastille part du point vers la droite), "end" (elle finit sur le point) ;
 * - `y` : "middle", "above" (au-dessus du point), "below" (au-dessous).
 * `mobile` : position sous 768 px, où seules France, Chine et Vietnam sont affichées (les autres s'y chevauchent).
 * Positions choisies pour qu'aucune pastille ne se chevauche ni ne sorte de la carte, de 320 à 1920 px (FR et EN),
 * et, à partir de 768 px, qu'aucune ne masque un petit pays du réseau ; contrôle : tests/e2e/carte-reseau.mjs.
 */
const LABELS = [
  // France : centrée sur le pays. Sous 768 px (carte de 280 à 730 px de large), la pastille est plus large que la France
  // et recouvre forcément un voisin : un peu plus au nord, elle épargne le Portugal (la Belgique et les Pays-Bas,
  // minuscules à cette taille, restent dessous).
  { code: "fr", desktop: { at: [2.4, 46.5], x: "center", y: "middle" }, mobile: { at: [2.4, 48.0], x: "center", y: "middle" } },
  // Espagne : depuis la frontière portugaise, vers l'est (ne masque pas le Portugal)
  { code: "es", desktop: { at: [-5.0, 40.0], x: "start", y: "middle" } },
  // Italie : depuis la dorsale de la botte, vers l'Adriatique
  { code: "it", desktop: { at: [13.0, 42.4], x: "start", y: "middle" } },
  // Allemagne : au-dessus du pays (mer du Nord, Danemark), sans toucher les Pays-Bas ni la Lituanie
  { code: "de", desktop: { at: [9.6, 55.0], x: "center", y: "above" } },
  // Pologne : centrée sur le sud du pays, sous la Lituanie
  { code: "pl", desktop: { at: [19.3, 51.0], x: "center", y: "middle" } },
  { code: "cn", desktop: { at: [103.5, 35.0], x: "center", y: "middle" }, mobile: { at: [103.5, 35.0], x: "center", y: "middle" } },
  // Vietnam : sur la mer de Chine méridionale (desktop) ; à l'ouest de la partie étroite du pays (mobile)
  { code: "vn", desktop: { at: [108.6, 14.0], x: "start", y: "middle" }, mobile: { at: [106.4, 16.5], x: "end", y: "middle" } },
];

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

const anchor = ({ at, x, y }) => {
  const [px, py] = projection(at);
  return {
    left: Math.round((px / WIDTH) * 10000) / 100,
    top: Math.round((py / HEIGHT) * 10000) / 100,
    x,
    y,
  };
};
const labels = LABELS.map(({ code, desktop, mobile }) => ({
  code,
  desktop: anchor(desktop),
  ...(mobile ? { mobile: anchor(mobile) } : {}),
}));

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

export type LabelAnchor = {
  /** Point d'accroche, en % de la largeur et de la hauteur de la carte. */
  left: number;
  top: number;
  /** Position de la pastille par rapport au point. */
  x: "center" | "start" | "end";
  y: "middle" | "above" | "below";
};

/** Étiquette : position à partir de 768 px, et sous 768 px (\`mobile\` absent : pastille masquée sous 768 px). */
export type MapLabel = { code: NetworkCode; desktop: LabelAnchor; mobile?: LabelAnchor };

export const MAP_LABELS: MapLabel[] = ${JSON.stringify(labels)};
`;

const target = path.join(process.cwd(), "components/visuals/network-map-data.ts");
fs.writeFileSync(target, file);
console.log(`${path.relative(process.cwd(), svgTarget)} : ${WIDTH}×${HEIGHT}, ${Math.round(Buffer.byteLength(svg) / 1024)} Ko`);
console.log(`${path.relative(process.cwd(), target)} : ${Buffer.byteLength(file)} octets`);
