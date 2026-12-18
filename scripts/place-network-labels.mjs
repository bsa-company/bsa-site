#!/usr/bin/env node
// Placement des repères numérotés des 23 pays sur la carte « Un réseau international » (session 10, refait en
// session 12 : plus de pastilles de noms, un repère numéroté par pays à toutes les tailles). Trois placements, chacun
// calculé à la plus petite largeur de carte de sa plage :
//   sm : sous 768 px (carte de 280 px, viewport de 320 px), repères de 18 px ;
//   md : 768 à 1023 px (carte de 704 px), repères de 20 px ;
//   lg : dès 1024 px (carte de 960 px), repères de 22 px.
// Recherche en faisceau sous contraintes, sur les vrais tracés (public/images/carte-reseau.svg, dessinés dans un
// canvas de Chromium à la taille de la carte) :
// - repère centré sur son pays (centre dans le territoire principal, au plus près de son pôle d'inaccessibilité) quand
//   son cercle ne touche aucun autre pays du réseau ; sinon (petit pays, voisins trop proches) repère décalé dans une
//   zone libre (aucun pays du réseau sous le cercle, la mer de préférence), relié par un trait de 1 px qui part d'un
//   point posé sur le territoire principal du pays ;
// - aucun repère ne chevauche un autre repère, ne sort de la carte, ni ne couvre un trait (ou son point) ; les traits
//   ne se croisent pas et ne passent presque sur aucun autre pays du réseau.
// Ce qui est valide à la plus petite largeur d'une plage l'est au-dessus (les repères gardent leur taille, la carte et
// les traits grandissent) ; contrôle à toutes les largeurs : tests/e2e/carte-reseau.mjs.
//
// Usage (Playwright n'est pas une dépendance du projet ; aucun serveur n'est nécessaire) :
//   PLAYWRIGHT=~/outils-doc/node_modules node scripts/place-network-labels.mjs --write
// --write remplace le bloc PLACEMENT de scripts/generate-network-map.mjs (sinon : affichage seulement) ; relancer
// ensuite node scripts/generate-network-map.mjs. Durée : environ 5 minutes (la plage sm est la plus longue).
// Options : --seul=sm|md|lg (une seule plage, les autres sont gardées), --essais=12 (redémarrages de la recherche),
// --croisement=10 (pixels d'autres pays du réseau qu'un trait peut traverser à 280 px ; proportionnel au-dessus),
// --dump=be,nl (candidats d'un pays, pour le diagnostic).
// Recherche : recherche locale « min-conflits » (graine fixe, donc résultat reproductible), puis amélioration du coût.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { geoNaturalEarth1, geoPath } from "d3-geo";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");

const REPO = new URL("..", import.meta.url).pathname;
const WRITE = process.argv.includes("--write");
const GENERATOR = path.join(REPO, "scripts/generate-network-map.mjs");
const generator = readFileSync(GENERATOR, "utf8");
const svg = readFileSync(`${REPO}public/images/carte-reseau.svg`, "utf8");
const paths = Object.fromEntries([...svg.matchAll(/<path id="([^"]+)"[^>]* d="([^"]+)"/g)].map((m) => [m[1], m[2]]));
const [, VBW, VBH] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
// Les 23 pays, dans l'ordre du générateur (= ordre de la liste et des numéros).
const CODES = [...generator.matchAll(/\{ code: "([a-z]{2})", id: "\d+" \}/g)].map((m) => m[1]);
const constant = (name) => Number(generator.match(new RegExp(`const ${name} = (-?[\\d.]+);`))[1]);
const [WEST, EAST, SOUTH, NORTH] = ["WEST", "EAST", "SOUTH", "NORTH"].map(constant);
if (CODES.length !== 23) throw new Error(`${CODES.length} pays lus dans le générateur`);

const RANGES = [
  { key: "sm", W: 280, D: 18 },
  { key: "md", W: 704, D: 20 },
  { key: "lg", W: 960, D: 22 },
];

const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent("<body></body>");
page.on("console", (message) => console.log("  ", message.text()));

const results = {};
process.on("exit", () => {});
const ONLY = process.argv.find((a) => a.startsWith("--seul="))?.slice(7);
const DUMP = process.argv.find((a) => a.startsWith("--dump="))?.slice(7).split(",") ?? [];
const MAX_CROSS_SM = Number(process.argv.find((a) => a.startsWith("--croisement="))?.slice(13) ?? 10);
const RESTARTS = Number(process.argv.find((a) => a.startsWith("--essais="))?.slice(9) ?? 12);
for (const range of RANGES) {
  if (ONLY && range.key !== ONLY) continue;
  const started = Date.now();
  const result = await page.evaluate(
    ({ paths, CODES, VBW, VBH, W, D, DUMP, MAX_CROSS_SM, RESTARTS }) => {
      const H = Math.round((W * VBH) / VBW);
      const r = D / 2;
      const small = W < 500;
      const MAX_CROSS = small ? MAX_CROSS_SM : Math.round((MAX_CROSS_SM * W) / 280);
      const DOT_OPTIONS = small ? 3 : 2;
      const RADIUS_SM = 150;
      const MAX_CANDS = 3000;
      const GAP = 1.5; // écart minimal entre deux repères, et entre un repère et un trait (px)

      // --- Masques (couverture > 0 : prudent ; le test compte un pixel à partir de 50 %) ---
      const raster = (d, threshold = 0) => {
        const c = document.createElement("canvas");
        c.width = W;
        c.height = H;
        const ctx = c.getContext("2d");
        ctx.scale(W / VBW, H / VBH);
        ctx.fill(new Path2D(d));
        const data = ctx.getImageData(0, 0, W, H).data;
        const m = new Uint8Array(W * H);
        for (let i = 0; i < W * H; i++) m[i] = data[i * 4 + 3] > threshold ? 1 : 0;
        return m;
      };
      const own = Object.fromEntries(CODES.map((code) => [code, raster(paths[code])]));
      // pixels couverts à 50 % au moins (comme le test) : centre des repères centrés, point des traits
      const strong = Object.fromEntries(CODES.map((code) => [code, raster(paths[code], 127)]));
      const grey = raster(paths.autres);
      // pays du réseau sous chaque pixel (un bit par pays : un pixel de frontière en a plusieurs)
      const cover = new Uint32Array(W * H);
      CODES.forEach((code, k) => {
        const m = own[code];
        for (let i = 0; i < W * H; i++) if (m[i]) cover[i] |= 1 << k;
      });
      const union = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) union[i] = cover[i] ? 1 : 0;
      const sat = (m) => {
        const s = new Int32Array((W + 1) * (H + 1));
        for (let y = 0; y < H; y++) {
          let row = 0;
          for (let x = 0; x < W; x++) {
            row += m[y * W + x];
            s[(y + 1) * (W + 1) + x + 1] = s[y * (W + 1) + x + 1] + row;
          }
        }
        return s;
      };
      const sum = (s, x0, y0, x1, y1) => {
        x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
        x1 = Math.min(W, Math.ceil(x1)); y1 = Math.min(H, Math.ceil(y1));
        if (x1 <= x0 || y1 <= y0) return 0;
        return s[y1 * (W + 1) + x1] - s[y0 * (W + 1) + x1] - s[y1 * (W + 1) + x0] + s[y0 * (W + 1) + x0];
      };
      const S = { union: sat(union), grey: sat(grey) };
      for (const code of CODES) S[code] = sat(own[code]);
      /** Pixels d'un disque (centre c, rayon R) occupés par un pays du réseau (sauf le pays `exceptIndex`). */
      const disc = (cx, cy, R, exceptIndex = -1) => {
        const others = exceptIndex < 0 ? 0xffffffff : ~(1 << exceptIndex);
        let n = 0;
        for (let y = Math.floor(cy - R); y <= Math.ceil(cy + R); y++) {
          if (y < 0 || y >= H) continue;
          for (let x = Math.floor(cx - R); x <= Math.ceil(cx + R); x++) {
            if (x < 0 || x >= W) continue;
            // pixel touché par le disque : distance du centre au carré du pixel < R
            const dx = Math.max(x - cx, 0, cx - (x + 1));
            const dy = Math.max(y - cy, 0, cy - (y + 1));
            if (dx * dx + dy * dy >= R * R) continue;
            if (cover[y * W + x] & others) n++;
          }
        }
        return n;
      };

      // --- Distances (chanfrein) : intérieur de chaque pays, territoire principal ---
      const chamfer = (inside) => {
        const dist = new Float32Array(W * H);
        for (let i = 0; i < W * H; i++) dist[i] = inside[i] ? 1e9 : 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const i = y * W + x; if (!inside[i]) continue;
          const a = x > 0 ? dist[i - 1] + 1 : 1, b = y > 0 ? dist[i - W] + 1 : 1;
          const c = x > 0 && y > 0 ? dist[i - W - 1] + 1.41 : 1.41, d = x < W - 1 && y > 0 ? dist[i - W + 1] + 1.41 : 1.41;
          dist[i] = Math.min(dist[i], a, b, c, d);
        }
        for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
          const i = y * W + x; if (!inside[i]) continue;
          const a = x < W - 1 ? dist[i + 1] + 1 : 1, b = y < H - 1 ? dist[i + W] + 1 : 1;
          const c = x < W - 1 && y < H - 1 ? dist[i + W + 1] + 1.41 : 1.41, d = x > 0 && y < H - 1 ? dist[i + W - 1] + 1.41 : 1.41;
          dist[i] = Math.min(dist[i], a, b, c, d);
        }
        return dist;
      };
      const info = {};
      for (const code of CODES) {
        const m = strong[code];
        const dist = chamfer(m);
        let best = -1, bx = 0, by = 0;
        for (let i = 0; i < W * H; i++) if (m[i] && dist[i] > best) { best = dist[i]; bx = i % W; by = (i - bx) / W; }
        // territoire principal : la partie du pays qui contient son pôle (sans les îles lointaines)
        const main = new Uint8Array(W * H);
        const stack = [by * W + bx];
        main[stack[0]] = 1;
        let x0 = W, y0 = H, x1 = 0, y1 = 0;
        while (stack.length) {
          const i = stack.pop();
          const x = i % W, y = (i - x) / W;
          x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const j = ny * W + nx;
            if (m[j] && !main[j]) { main[j] = 1; stack.push(j); }
          }
        }
        // points possibles pour le point du trait : dans le territoire principal, loin du bord si possible
        const minD = Math.min(best * 0.6, small ? 1.2 : 2.5);
        const dots = [];
        const step = Math.max(1, Math.round(Math.sqrt(((x1 - x0 + 1) * (y1 - y0 + 1)) / 60)));
        for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
          const i = y * W + x;
          if (main[i] && dist[i] >= minD) dots.push([x + 0.5, y + 0.5, dist[i]]);
        }
        info[code] = { dist, main, pole: [bx + 0.5, by + 0.5, best], box: [x0, y0, x1 + 1, y1 + 1], dots };
      }

      // --- Géométrie ---
      const segInter = (a, b, c, d) => {
        const o = (p, q, s) => Math.sign((q[0] - p[0]) * (s[1] - p[1]) - (q[1] - p[1]) * (s[0] - p[0]));
        return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
      };
      const segPoint = (a, b, p) => {
        const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
        const t = Math.max(0, Math.min(1, l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0));
        return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
      };
      /** Pixels d'autres pays du réseau sous un segment (le trait), hors de la partie cachée par le repère. */
      const lineCross = (a, b, k) => {
        const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 2);
        let c = 0;
        for (let i = 0; i <= n; i++) {
          const x = Math.floor(a[0] + ((b[0] - a[0]) * i) / Math.max(n, 1));
          const y = Math.floor(a[1] + ((b[1] - a[1]) * i) / Math.max(n, 1));
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          if (Math.hypot(x + 0.5 - b[0], y + 0.5 - b[1]) < r) continue;
          if (cover[y * W + x] & ~(1 << k)) c++;
        }
        return c / 2;
      };

      // --- Candidats de chaque pays ---
      const cands = {};
      CODES.forEach((code, k) => {
        const { dist, main, pole, box, dots } = info[code];
        const list = [];
        // 1. Centré : centre dans le territoire principal, cercle sans autre pays du réseau
        const minIn = small ? 1.5 : 2;
        for (let y = box[1]; y < box[3]; y++) for (let x = box[0]; x < box[2]; x++) {
          const i = y * W + x;
          if (!main[i] || dist[i] < minIn) continue;
          const cx = x + 0.5, cy = y + 0.5;
          if (cx - r < 1 || cy - r < 1 || cx + r > W - 1 || cy + r > H - 1) continue;
          if (disc(cx, cy, r + 1, k)) continue;
          const cost = Math.hypot(cx - pole[0], cy - pole[1]) * 0.6 - Math.min(dist[i], r) * 0.8;
          list.push({ k, c: [cx, cy], cost, centered: true });
        }
        // 2. Décalé : cercle dans une zone libre, trait depuis le territoire principal
        const R = small ? RADIUS_SM : code === "cn" ? 60 : 240 * (W / 704);
        const step = small ? 1 : 2;
        const penalty = small ? 30 : 45;
        for (let cy = Math.max(r + 1, box[1] - R); cy <= Math.min(H - r - 1, box[3] + R); cy += step) {
          for (let cx = Math.max(r + 1, box[0] - R); cx <= Math.min(W - r - 1, box[2] + R); cx += step) {
            if (sum(S.union, cx - r - 1, cy - r - 1, cx + r + 1, cy + r + 1) && disc(cx, cy, r + 1.5)) continue;
            // plusieurs points de départ possibles (angles différents) : un trait peut contourner un autre trait
            const options = [];
            let minL = Infinity;
            for (const [dx, dy] of dots) minL = Math.min(minL, Math.hypot(cx - dx, cy - dy));
            for (const [dx, dy, dd] of dots) {
              const L = Math.hypot(cx - dx, cy - dy);
              if (L < r + 6 || L > minL + 25) continue;
              const cross = lineCross([dx, dy], [cx, cy], k);
              if (cross > MAX_CROSS) continue;
              const score = L + cross * 8 + Math.hypot(dx - pole[0], dy - pole[1]) * 0.25 - Math.min(dd, 3);
              options.push({ L, dx, dy, score, angle: Math.atan2(cy - dy, cx - dx) });
            }
            if (!options.length) continue;
            options.sort((a, b) => a.score - b.score);
            const greyShare = sum(S.grey, cx - r, cy - r, cx + r, cy + r) / (4 * r * r);
            const chosen = [];
            for (const o of options) {
              if (o.score > options[0].score + 25) break;
              if (chosen.some((q) => Math.abs(q.angle - o.angle) < 0.12)) continue;
              chosen.push(o);
              list.push({ k, c: [cx, cy], cost: o.score + greyShare * 12 + penalty, line: [[o.dx, o.dy], [cx, cy]] });
              if (chosen.length >= DOT_OPTIONS) break;
            }
          }
        }
        list.sort((a, b) => a.cost - b.cost);
        const kept = [];
        const spacing = small ? 3 : 4;
        const taken = new Set();
        for (const c of list) {
          const angle = c.line ? Math.round(Math.atan2(c.line[1][1] - c.line[0][1], c.line[1][0] - c.line[0][0]) / 0.12) : "c";
          const key = `${Math.round(c.c[0] / spacing)},${Math.round(c.c[1] / spacing)},${angle}`;
          if (taken.has(key)) continue;
          taken.add(key);
          kept.push(c);
          if (kept.length >= (small ? MAX_CANDS : 800)) break;
        }
        cands[code] = kept;
      });

      if (DUMP.length) console.log("DUMP " + JSON.stringify(Object.fromEntries(DUMP.map((code) => [code, cands[code].slice(0, 300).map((c) => [c.c, c.line && c.line[0]])]))));
      const compatible = (a, b) => {
        if (Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) < 2 * r + GAP) return false;
        if (a.line && segPoint(a.line[0], a.line[1], b.c) < r + GAP) return false;
        if (b.line && segPoint(b.line[0], b.line[1], a.c) < r + GAP) return false;
        if (a.line && b.line) {
          if (segInter(a.line[0], a.line[1], b.line[0], b.line[1])) return false;
          if (segPoint(a.line[0], a.line[1], b.line[0]) < 4 || segPoint(b.line[0], b.line[1], a.line[0]) < 4) return false;
        }
        return true;
      };

      // --- Recherche locale « min-conflits » (avec bruit et redémarrages), puis amélioration du coût ---
      const counts = Object.fromEntries(CODES.map((code) => [code, cands[code].length]));
      for (const code of CODES) if (!cands[code].length) return { failed: code, counts };
      let seed = 12345;
      const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
      const n = CODES.length;
      const lists = CODES.map((code) => cands[code]);
      const conflictsOf = (k, c, choice) => {
        let m = 0;
        for (let j = 0; j < n; j++) if (j !== k && !compatible(lists[j][choice[j]], c)) m++;
        return m;
      };
      const totalCost = (choice) => choice.reduce((t, ci, k) => t + lists[k][ci].cost, 0);
      let best = null;
      const SAMPLE = small ? 260 : 160;
      for (let restart = 0; restart < RESTARTS; restart++) {
        const choice = lists.map((list) => Math.floor(random() * Math.min(list.length, 20)));
        let solved = false;
        let fewest = Infinity, fewestList = [];
        for (let step = 0; step < (small ? 60000 : 20000); step++) {
          const conflicted = [];
          for (let k = 0; k < n; k++) if (conflictsOf(k, lists[k][choice[k]], choice)) conflicted.push(k);
          if (!conflicted.length) { solved = true; break; }
          if (conflicted.length < fewest) { fewest = conflicted.length; fewestList = conflicted.map((k) => CODES[k]); }
          const k = conflicted[Math.floor(random() * conflicted.length)];
          const list = lists[k];
          if (random() < 0.04) { choice[k] = Math.floor(random() * list.length); continue; }
          let bestScore = Infinity, bestIdx = choice[k];
          const tries = list.length <= SAMPLE ? list.map((_, i) => i) : Array.from({ length: SAMPLE }, () => Math.floor(random() * list.length));
          for (const ci of tries) {
            const score = conflictsOf(k, list[ci], choice) * 1000 + list[ci].cost + random() * 5;
            if (score < bestScore) { bestScore = score; bestIdx = ci; }
          }
          choice[k] = bestIdx;
        }
        if (!solved) { console.log(`redémarrage ${restart} : pas de solution (au mieux ${fewest} pays en conflit : ${fewestList.join(", ")})`); continue; }
        // amélioration : chaque pays prend le candidat le moins coûteux compatible avec les autres
        let improved = true;
        while (improved) {
          improved = false;
          for (let k = 0; k < n; k++) {
            const list = lists[k];
            for (let ci = 0; ci < list.length; ci++) {
              if (list[ci].cost >= list[choice[k]].cost - 0.01) continue;
              if (!conflictsOf(k, list[ci], choice)) { choice[k] = ci; improved = true; }
            }
          }
        }
        const cost = totalCost(choice);
        console.log(`redémarrage ${restart} : coût ${cost.toFixed(1)}`);
        if (!best || cost < best.cost) best = { cost, picks: choice.map((ci, k) => lists[k][ci]) };
      }
      if (!best) return { failed: "aucun redémarrage", counts };
      return {
        W, H,
        cost: best.cost,
        counts,
        picks: best.picks.map((p) => ({ code: CODES[p.k], c: p.c, line: p.line ?? null })),
      };
    },
    { paths, CODES, VBW, VBH, W: range.W, D: range.D, DUMP, MAX_CROSS_SM, RESTARTS },
  );
  if (result.failed) {
    console.error(`${range.key} : aucune solution (bloqué sur ${result.failed}) ; candidats ${JSON.stringify(result.counts)}`);
    await browser.close();
    process.exit(1);
  }
  const offsets = result.picks.filter((p) => p.line).map((p) => p.code);
  console.log(
    `${range.key} (${result.W} × ${result.H} px, repères de ${range.D} px) : coût ${result.cost.toFixed(1)}, ` +
      `${offsets.length} décalés (${offsets.join(", ")}), ${Math.round((Date.now() - started) / 1000)} s`,
  );
  results[range.key] = result;
}
await browser.close();

// --- Conversion en degrés (même projection que scripts/generate-network-map.mjs) ---
const frame = [];
for (let lon = WEST; lon <= EAST; lon += 0.5) frame.push([lon, SOUTH], [lon, NORTH]);
for (let lat = SOUTH; lat <= NORTH; lat += 0.5) frame.push([WEST, lat], [EAST, lat]);
const framePoints = { type: "MultiPoint", coordinates: frame };
const projection = geoNaturalEarth1().rotate([-(WEST + EAST) / 2, 0]);
projection.fitWidth(VBW, framePoints);
const [[fx0, fy0], [fx1, fy1]] = geoPath(projection).bounds(framePoints);
const HEIGHT = Math.round((fy1 - fy0) * (VBW / (fx1 - fx0)));
if (HEIGHT !== VBH) throw new Error(`Hauteur ${HEIGHT} ≠ viewBox ${VBH} : régénérer la carte`);
projection.fitExtent([[0, 0], [VBW, HEIGHT]], framePoints);
const deg = (p, W) => projection.invert([(p[0] * VBW) / W, (p[1] * VBW) / W]).map((v) => Math.round(v * 1000) / 1000);
const fmt = (a) => `[${a[0]}, ${a[1]}]`;
const lines = {};
for (const { key } of RANGES) {
  if (!results[key]) continue;
  const { W, picks } = results[key];
  lines[key] = [...picks]
    .sort((a, b) => CODES.indexOf(a.code) - CODES.indexOf(b.code))
    .map((p) => `    { code: "${p.code}", at: ${fmt(deg(p.c, W))}${p.line ? `, dot: ${fmt(deg(p.line[0], W))}` : ""} },`);
}
// Plages non recalculées (option --seul) : on garde celles du générateur.
const current = generator.slice(generator.indexOf("const PLACEMENT = {\n"), generator.indexOf("\n};\n", generator.indexOf("const PLACEMENT = {\n")) + 3);
for (const { key } of RANGES) {
  if (lines[key]) continue;
  const match = current.match(new RegExp(`  ${key}: \\[\\n([\\s\\S]*?)\\n?  \\],`));
  lines[key] = match && match[1].trim() ? match[1].split("\n") : [];
}
const block = `const PLACEMENT = {\n${RANGES.map(({ key }) => `  ${key}: [\n${lines[key].join("\n")}${lines[key].length ? "\n" : ""}  ],`).join("\n")}\n};`;
console.log(block);
if (WRITE) {
  const generator = readFileSync(GENERATOR, "utf8");
  const start = generator.indexOf("const PLACEMENT = {\n");
  const end = generator.indexOf("\n};\n", start) + 3;
  writeFileSync(GENERATOR, generator.slice(0, start) + block + generator.slice(end));
  console.log("scripts/generate-network-map.mjs mis à jour : lancer node scripts/generate-network-map.mjs");
}
