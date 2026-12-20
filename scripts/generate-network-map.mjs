/**
 * Génère les deux cartes « Un réseau international » (session 13 : « Europe et Maghreb » et « Asie », chacune à sa
 * propre échelle, cadrée au plus près de ses pays) à partir de Natural Earth (paquet world-atlas, pays ADM0) :
 * public/images/carte-reseau.svg (tracés des deux cartes, référencés par <use href="…#fr">) et
 * components/visuals/network-map-data.ts (cadres, pays, points d'ancrage des pastilles).
 *
 *   node scripts/generate-network-map.mjs
 *
 * - Carte A « Europe et Maghreb » (18 pays) : projection conique conforme de Lambert (d3 geoConicConformal), méridien
 *   central 6° E, parallèles 35° et 55° N. Carte B « Asie » (5 pays) : conique conforme, méridien central 110° E,
 *   parallèles 25° et 47° N (la projection usuelle des cartes de la Chine : la Mandchourie n'est pas grossie comme
 *   avec Mercator, et la carte est moins large, ce qui convient à sa colonne de 5/12).
 * - Cadre de chaque carte (`viewBox`) : boîte des pays du réseau dans la projection, plus 3 % de marge de chaque côté ;
 *   aucun pays du réseau n'est coupé. La Chine entière (du Xinjiang à la Mandchourie), le Japon jusqu'à Hokkaido,
 *   l'Espagne avec les Canaries, le Portugal avec Madère, le Royaume-Uni avec les Shetland. Restent hors de la carte,
 *   comme avant, les territoires lointains : Açores, outre-mer français et néerlandais.
 * - Autour du cadre, les pays voisins (gris) sont tracés jusqu'à 20 % au-delà : quand la boîte d'affichage est plus
 *   large ou plus haute que le cadre (`preserveAspectRatio` « meet », SVG en `overflow: visible`), on voit des pays
 *   voisins, jamais un bord coupé net ni du vide.
 * - Chine : uniquement le territoire ADM0 « CHN » ; Taïwan, Hong Kong et Macao restent gris.
 * - Maroc : sans le Sahara occidental, coupé sur la frontière de 27° 40′ N (le polygone « Morocco » de Natural Earth
 *   couvre aussi le Sahara occidental, et celui de « W. Sahara » se referme à travers le Maroc).
 * - Point d'ancrage de la pastille de chaque pays : pôle d'inaccessibilité (point intérieur le plus éloigné des côtes
 *   et des frontières) de son plus grand polygone, en unités du cadre.
 * - Tracés simplifiés (Douglas-Peucker), coordonnées relatives arrondies : fichier léger.
 */
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { geoBounds, geoConicConformal, geoPath } from "d3-geo";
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
const idOf = Object.fromEntries(NETWORK.map(({ code, id }) => [code, id]));

/**
 * Les deux cartes. `region` (longitude ouest, latitude sud, longitude est, latitude nord) ne sert qu'à écarter les
 * territoires lointains d'un pays du réseau : seuls ses polygones entièrement dans la région sont gardés.
 */
const MAPS = [
  {
    key: "europe",
    codes: ["fr", "es", "pt", "it", "de", "be", "nl", "gb", "ch", "at", "dk", "pl", "lt", "hu", "hr", "gr", "ma", "tn"],
    region: [-20, 20, 40, 72],
    projection: () => geoConicConformal().rotate([-6, 0]).parallels([35, 55]),
  },
  {
    key: "asie",
    codes: ["cn", "vn", "th", "kr", "jp"],
    region: [70, 0, 150, 60],
    projection: () => geoConicConformal().rotate([-110, 0]).parallels([25, 47]),
  },
];

/** Frontière Maroc / Sahara occidental (27° 40′ N, point triple avec l'Algérie dans world-atlas 50m). */
const MOROCCO_ID = "504";
const WESTERN_SAHARA_ID = "732";
const SAHARA_BORDER = 27.656898076793283;

const WIDTH = 1000; // largeur du cadre de chaque carte, en unités du viewBox
const MARGIN = 0.03; // marge autour des pays du réseau, en part de leur boîte
const CONTEXT = 0.2; // pays voisins tracés jusqu'à 20 % du cadre au-delà de chaque bord (il en faut 15 % au plus, à 768 px)
const TOLERANCE = 0.8; // simplification, en unités du viewBox (1 unité = 0,73 px au plus à l'écran)
const MIN_AREA = 1.5; // îlots plus petits : ignorés (unités²) ; 0,3 pour les pays du réseau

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

/** Géométrie d'un pays : Maroc et Sahara occidental coupés sur leur frontière. */
function geometryOf(country) {
  if (country.id === MOROCCO_ID) return clipByLatitude(country.geometry, SAHARA_BORDER, "north");
  if (country.id === WESTERN_SAHARA_ID) return clipByLatitude(country.geometry, SAHARA_BORDER, "south");
  return country.geometry;
}

/** Ne garde que les polygones entièrement dans la région (écarte les territoires lointains). */
function withinRegion(geometry, [west, south, east, north]) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  const kept = polygons.filter((polygon) => {
    const [[x0, y0], [x1, y1]] = geoBounds({ type: "Polygon", coordinates: polygon });
    return x0 >= west && x1 <= east && y0 >= south && y1 <= north;
  });
  return { type: "MultiPolygon", coordinates: kept };
}

// --- Outils de tracé --------------------------------------------------------------------------------------------

function rings(projection, geometry) {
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
function toPath(projection, geometry, minArea = MIN_AREA) {
  let d = "";
  for (const ring of rings(projection, geometry)) {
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
 * Pôle d'inaccessibilité d'un polygone projeté (anneaux en unités du viewBox) : point intérieur le plus éloigné de ses
 * bords, par subdivision de cellules (algorithme « polylabel »), à 0,5 unité près.
 */
function poleOfInaccessibility(polygon) {
  const outer = polygon[0];
  let [minX, minY, maxX, maxY] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of outer) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  const segmentDistance = (px, py, [ax, ay], [bx, by]) => {
    let dx = bx - ax;
    let dy = by - ay;
    let x = ax;
    let y = ay;
    if (dx || dy) {
      const t = ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy);
      if (t > 1) {
        x = bx;
        y = by;
      } else if (t > 0) {
        x += dx * t;
        y += dy * t;
      }
    }
    dx = px - x;
    dy = py - y;
    return Math.hypot(dx, dy);
  };
  // Distance signée au bord du polygone (positive à l'intérieur).
  const distance = (x, y) => {
    let inside = false;
    let min = Infinity;
    for (const ring of polygon) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i];
        const b = ring[j];
        if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
        min = Math.min(min, segmentDistance(x, y, a, b));
      }
    }
    return (inside ? 1 : -1) * min;
  };
  const cell = (x, y, h) => {
    const d = distance(x, y);
    return { x, y, h, d, max: d + h * Math.SQRT2 };
  };
  const size = Math.min(maxX - minX, maxY - minY);
  let h = size / 2;
  const queue = [];
  for (let x = minX; x < maxX; x += size) for (let y = minY; y < maxY; y += size) queue.push(cell(x + h, y + h, h));
  let best = cell((minX + maxX) / 2, (minY + maxY) / 2, 0);
  while (queue.length) {
    queue.sort((a, b) => a.max - b.max);
    const current = queue.pop();
    if (current.d > best.d) best = current;
    if (current.max - best.d <= 0.5) continue;
    h = current.h / 2;
    queue.push(
      cell(current.x - h, current.y - h, h),
      cell(current.x + h, current.y - h, h),
      cell(current.x - h, current.y + h, h),
      cell(current.x + h, current.y + h, h),
    );
  }
  return [Math.round(best.x * 10) / 10, Math.round(best.y * 10) / 10];
}

/** Plus grand polygone projeté d'un pays (le continent : la France sans la Corse, le Japon : Honshu…). */
function largestPolygon(projection, geometry) {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  let best = null;
  let bestArea = 0;
  for (const polygon of polygons) {
    const projected = rings(projection, { type: "Polygon", coordinates: polygon });
    if (!projected.length) continue;
    const value = area(projected[0]);
    if (value > bestArea) {
      bestArea = value;
      best = projected;
    }
  }
  return best;
}

// --- Les deux cartes ----------------------------------------------------------------------------------------------

const output = [];
for (const map of MAPS) {
  const network = map.codes.map((code) => {
    const country = countries.find((c) => c.id === idOf[code]);
    if (!country) throw new Error(`Pays introuvable dans Natural Earth : ${code} (${idOf[code]})`);
    const geometry = withinRegion(geometryOf(country), map.region);
    if (!geometry.coordinates.length) throw new Error(`Aucun polygone de ${code} dans la région de la carte ${map.key}`);
    return { code, geometry };
  });
  const collection = {
    type: "FeatureCollection",
    features: network.map(({ geometry }) => ({ type: "Feature", properties: {}, geometry })),
  };

  // Boîte des pays du réseau dans la projection, puis cadre = boîte + 3 % de chaque côté, 1000 unités de large.
  const projection = map.projection();
  projection.fitWidth(WIDTH, collection);
  const [[bx0, by0], [bx1, by1]] = geoPath(projection).bounds(collection);
  const height = Math.round(((by1 - by0) / (bx1 - bx0)) * WIDTH);
  const inset = MARGIN / (1 + 2 * MARGIN);
  projection.fitExtent(
    [
      [WIDTH * inset, height * inset],
      [WIDTH * (1 - inset), height * (1 - inset)],
    ],
    collection,
  );
  projection.clipExtent([
    [-WIDTH * CONTEXT, -height * CONTEXT],
    [WIDTH * (1 + CONTEXT), height * (1 + CONTEXT)],
  ]);

  const others = [];
  const paths = {};
  const anchors = {};
  const networkIds = new Set(map.codes.map((code) => idOf[code]));
  for (const country of countries) {
    if (networkIds.has(country.id)) continue;
    const d = toPath(projection, geometryOf(country));
    if (d) others.push(d);
  }
  for (const { code, geometry } of network) {
    // Les pays du réseau gardent leurs îles (Baléares, Corse, Sicile, Hainan…), même petites.
    paths[code] = toPath(projection, geometry, 0.3);
    anchors[code] = poleOfInaccessibility(largestPolygon(projection, geometry));
  }
  output.push({ ...map, width: WIDTH, height, others: others.join(""), paths, anchors });
}

// --- 1. SVG statique (public/images/carte-reseau.svg) : les tracés des deux cartes, référencés par <use> ---
// Aucun remplissage imposé au rendu : couleurs, frontières et contour de survol viennent du <use> (héritage).
// Chaque carte a son propre repère (0 0 1000 hauteur) ; le fichier seul n'est pas fait pour être affiché.
const svg =
  `<svg xmlns="http://www.w3.org/2000/svg">` +
  output
    .map(
      (map) =>
        `<g fill="#E5E5E5" stroke="#FAFAF8" stroke-width=".5" stroke-linejoin="round">` +
        `<path id="autres-${map.key}" vector-effect="non-scaling-stroke" d="${map.others}"/>` +
        `</g><g fill="#0A0A0A" stroke="#FAFAF8" stroke-width=".5" stroke-linejoin="round">` +
        map.codes.map((code) => `<path id="${code}" vector-effect="non-scaling-stroke" d="${map.paths[code]}"/>`).join("") +
        `</g>`,
    )
    .join("") +
  `</svg>\n`;
const svgTarget = path.join(process.cwd(), "public/images/carte-reseau.svg");
fs.mkdirSync(path.dirname(svgTarget), { recursive: true });
fs.writeFileSync(svgTarget, svg);
const version = createHash("sha1").update(svg).digest("hex").slice(0, 8);

// --- 2. Données pour le composant (cadres, pays, points d'ancrage) ---
const maps = output.map(({ key, width, height, codes, anchors }) => ({
  key,
  width,
  height,
  countries: codes.map((code) => ({ code, anchor: anchors[code] })),
}));
const file = `/* Fichier généré par scripts/generate-network-map.mjs — ne pas modifier à la main.
 * Source : Natural Earth 1:50m (domaine public), via le paquet world-atlas (countries-50m).
 * Deux cartes, chacune à sa propre échelle (projection conique conforme) : « europe » (Europe et Maghreb) et « asie ».
 * Les tracés sont dans public/images/carte-reseau.svg (fichier statique, mis en cache), pas dans le HTML. */

/** Fichier des tracés (le paramètre change avec le contenu : pas de cache périmé). */
export const MAP_FILE = "/images/carte-reseau.svg?v=${version}";

export type NetworkCode = ${NETWORK.map((country) => `"${country.code}"`).join(" | ")};

/** Pays du réseau, dans l'ordre de la liste et de l'animation (la France d'abord, la carte A puis la carte B). */
export const MAP_NETWORK: NetworkCode[] = ${JSON.stringify(NETWORK.map((country) => country.code))};

export type NetworkMapKey = "europe" | "asie";

export type NetworkMapFrame = {
  key: NetworkMapKey;
  /** Cadre (viewBox) : boîte des pays du réseau plus 3 % de marge de chaque côté. */
  width: number;
  height: number;
  /** Pays de la carte ; \`anchor\` : point d'ancrage de la pastille (pôle d'inaccessibilité), en unités du cadre. */
  countries: { code: NetworkCode; anchor: [number, number] }[];
};

export const NETWORK_MAPS: NetworkMapFrame[] = ${JSON.stringify(maps)};
`;

const target = path.join(process.cwd(), "components/visuals/network-map-data.ts");
fs.writeFileSync(target, file);
for (const map of output) console.log(`carte ${map.key} : cadre ${map.width} × ${map.height} (rapport ${(map.width / map.height).toFixed(3)})`);
console.log(`${path.relative(process.cwd(), svgTarget)} : ${Math.round(Buffer.byteLength(svg) / 1024)} Ko`);
console.log(`${path.relative(process.cwd(), target)} : ${Buffer.byteLength(file)} octets`);
