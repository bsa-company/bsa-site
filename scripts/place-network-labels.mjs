#!/usr/bin/env node
// Placement des noms des 11 pays sur la carte « Un réseau international » (session 10) : pastilles dès 768 px
// (deux placements : 768–1023 px, calculé sur une carte de 704 px, et dès 1024 px, carte de 960 px) et repères
// numérotés sous 768 px (carte de 280 px). Recherche en faisceau sous contraintes, sur les vrais tracés :
// - aucune pastille (ni repère) ne recouvre un autre pays du réseau, une autre pastille ou un trait, ni ne sort de la
//   carte ; les traits (petits pays) ne se croisent pas et ne passent sur aucune autre pastille ;
// - grands pays (France, Espagne, Italie, Allemagne, Chine, Vietnam) : pastille sur le pays, ou juste à côté de son
//   territoire principal (point d'accroche à 3 px au plus) ; repère mobile centré dans le pays ;
// - petits pays (Portugal, Belgique, Pays-Bas, Pologne, Lituanie) : pastille hors du pays, de préférence en mer,
//   reliée par un trait de 1 px à un point posé sur le pays ;
// - largeur des pastilles : la plus grande des deux langues (FR, EN), mesurée sur la page.
// Ce qui est valide à la plus petite largeur d'une plage l'est au-dessus (pastilles et repères se resserrent sur leur
// point d'accroche) ; contrôle à toutes les largeurs : tests/e2e/carte-reseau.mjs.
//
// Usage (Playwright n'est pas une dépendance du projet) : serveur local lancé, puis
//   PLAYWRIGHT=~/outils-doc/node_modules node scripts/place-network-labels.mjs http://localhost:3000/sourcing --write
// --write remplace le bloc PLACEMENT de scripts/generate-network-map.mjs (sinon : affichage seulement) ; relancer
// ensuite node scripts/generate-network-map.mjs. Durée : environ 2 minutes.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { geoNaturalEarth1, geoPath } from "d3-geo";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");

const REPO = new URL("..", import.meta.url).pathname;
const MEASURE_URL = process.argv[2] ?? "http://localhost:3000/sourcing";
const WRITE = process.argv.includes("--write");
const svg = readFileSync(`${REPO}public/images/carte-reseau.svg`, "utf8");
const paths = Object.fromEntries([...svg.matchAll(/<path id="([^"]+)"[^>]* d="([^"]+)"/g)].map((m) => [m[1], m[2]]));
const CODES = ["fr", "es", "pt", "it", "de", "be", "nl", "pl", "lt", "cn", "vn"];
const BIG = new Set(["fr", "es", "it", "de", "cn", "vn"]);
const NAMES = {
  fr: ["France", "France"], es: ["Espagne", "Spain"], pt: ["Portugal", "Portugal"], it: ["Italie", "Italy"],
  de: ["Allemagne", "Germany"], be: ["Belgique", "Belgium"], nl: ["Pays-Bas", "Netherlands"], pl: ["Pologne", "Poland"],
  lt: ["Lituanie", "Lithuania"], cn: ["Chine", "China"], vn: ["Vietnam", "Vietnam"],
};

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto(MEASURE_URL, { waitUntil: "networkidle" });
const sizes = await page.evaluate((NAMES) => {
  const ref = document.querySelector("[data-map-label]");
  const out = {};
  for (const [code, names] of Object.entries(NAMES)) {
    const ws = names.map((name) => {
      const el = ref.cloneNode(true);
      el.textContent = name;
      el.style.visibility = "hidden";
      el.classList.remove("hidden");
      el.style.display = "block";
      ref.parentElement.appendChild(el);
      const r = el.getBoundingClientRect();
      el.remove();
      return { w: r.width, h: r.height };
    });
    out[code] = { w: Math.ceil(Math.max(ws[0].w, ws[1].w)), h: Math.ceil(ws[0].h), fr: ws[0].w, en: ws[1].w };
  }
  return out;
}, NAMES);
console.log("pastilles :", JSON.stringify(sizes));

await page.setContent("<body></body>");
const result = await page.evaluate(({ paths, CODES, BIG, sizes }) => {
  const VBW = 1000, VBH = 440;
  const isBig = new Set(BIG);

  function masks(W) {
    const H = Math.round((W * VBH) / VBW);
    const get = (d) => {
      const c = document.createElement("canvas");
      c.width = W; c.height = H;
      const ctx = c.getContext("2d");
      ctx.scale(W / VBW, H / VBH);
      ctx.fill(new Path2D(d));
      const data = ctx.getImageData(0, 0, W, H).data;
      const m = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) m[i] = data[i * 4 + 3] > 0 ? 1 : 0;
      return m;
    };
    const own = Object.fromEntries(CODES.map((code) => [code, get(paths[code])]));
    const grey = get(paths.autres);
    const union = new Uint8Array(W * H);
    for (const code of CODES) for (let i = 0; i < W * H; i++) union[i] |= own[code][i];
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
    const S = { union: sat(union), grey: sat(grey) };
    for (const code of CODES) S[code] = sat(own[code]);
    const sum = (s, x0, y0, x1, y1) => {
      x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0));
      x1 = Math.min(W, Math.ceil(x1)); y1 = Math.min(H, Math.ceil(y1));
      if (x1 <= x0 || y1 <= y0) return 0;
      return s[y1 * (W + 1) + x1] - s[y0 * (W + 1) + x1] - s[y1 * (W + 1) + x0] + s[y0 * (W + 1) + x0];
    };
    // Pôle d'inaccessibilité (distance de chanfrein au bord du pays)
    const pole = {};
    const bbox = {};
    const inner = {};
    const dout = {};
    const din = {};
    for (const code of CODES) {
      const m = own[code];
      const dist = new Float32Array(W * H);
      for (let i = 0; i < W * H; i++) dist[i] = m[i] ? 1e9 : 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (!m[i]) continue;
        const a = x > 0 ? dist[i - 1] + 1 : 1, b = y > 0 ? dist[i - W] + 1 : 1;
        const c = x > 0 && y > 0 ? dist[i - W - 1] + 1.41 : 1.41, d = x < W - 1 && y > 0 ? dist[i - W + 1] + 1.41 : 1.41;
        dist[i] = Math.min(dist[i], a, b, c, d);
      }
      let best = -1, bx = 0, by = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
      for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
        const i = y * W + x; if (!m[i]) continue;
        const a = x < W - 1 ? dist[i + 1] + 1 : 1, b = y < H - 1 ? dist[i + W] + 1 : 1;
        const c = x < W - 1 && y < H - 1 ? dist[i + W + 1] + 1.41 : 1.41, d = x > 0 && y < H - 1 ? dist[i + W - 1] + 1.41 : 1.41;
        dist[i] = Math.min(dist[i], a, b, c, d);
      }
      // pôle du plus grand morceau (la Chine sans Hainan, l'Espagne sans les Canaries…) : la distance la plus grande
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (!m[i]) continue;
        x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
        if (dist[i] > best) { best = dist[i]; bx = x + 0.5; by = y + 0.5; }
      }
      // territoire principal : la partie du pays qui contient son pôle (sans les îles lointaines : Canaries, Corse…)
      const main = new Uint8Array(W * H);
      {
        const startI = Math.floor(by) * W + Math.floor(bx);
        const stack = [startI];
        main[startI] = 1;
        while (stack.length) {
          const i = stack.pop();
          const x = i % W, y = (i - x) / W;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const j = ny * W + nx;
            if (m[j] && !main[j]) { main[j] = 1; stack.push(j); }
          }
        }
      }
      // distance à l'extérieur : de chaque pixel au pixel le plus proche du territoire principal
      const out = new Float32Array(W * H);
      for (let i = 0; i < W * H; i++) out[i] = main[i] ? 0 : 1e9;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (main[i]) continue;
        let v = out[i];
        if (x > 0) v = Math.min(v, out[i - 1] + 1);
        if (y > 0) v = Math.min(v, out[i - W] + 1);
        if (x > 0 && y > 0) v = Math.min(v, out[i - W - 1] + 1.41);
        if (x < W - 1 && y > 0) v = Math.min(v, out[i - W + 1] + 1.41);
        out[i] = v;
      }
      for (let y = H - 1; y >= 0; y--) for (let x = W - 1; x >= 0; x--) {
        const i = y * W + x; if (main[i]) continue;
        let v = out[i];
        if (x < W - 1) v = Math.min(v, out[i + 1] + 1);
        if (y < H - 1) v = Math.min(v, out[i + W] + 1);
        if (x < W - 1 && y < H - 1) v = Math.min(v, out[i + W + 1] + 1.41);
        if (x > 0 && y < H - 1) v = Math.min(v, out[i + W - 1] + 1.41);
        out[i] = v;
      }
      dout[code] = out;
      din[code] = dist;
      pole[code] = [bx, by, best];
      bbox[code] = [x0, y0, x1 + 1, y1 + 1];
      // points intérieurs possibles pour le point du trait (à distance du bord)
      const minD = Math.min(best * 0.6, W > 500 ? 2.5 : 1.2);
      const pts = [];
      const step = W > 500 ? 2 : 1;
      for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
        const i = y * W + x; if (m[i] && dist[i] >= minD) pts.push([x + 0.5, y + 0.5]);
      }
      inner[code] = pts;
    }
    const outAt = (code, x, y) => dout[code][Math.min(H - 1, Math.max(0, Math.floor(y))) * W + Math.min(W - 1, Math.max(0, Math.floor(x)))];
    const inAt = (code, x, y) => din[code][Math.min(H - 1, Math.max(0, Math.floor(y))) * W + Math.min(W - 1, Math.max(0, Math.floor(x)))];
    return { W, H, own, grey, union, S, sum, pole, bbox, inner, outAt, inAt };
  }

  // Géométrie
  const segInter = (a, b, c, d) => {
    const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
    return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b);
  };
  const segBox = (a, b, box, pad) => {
    const [x0, y0, x1, y1] = [box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad];
    const inside = (p) => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1;
    if (inside(a) || inside(b)) return true;
    const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    for (let i = 0; i < 4; i++) if (segInter(a, b, c[i], c[(i + 1) % 4])) return true;
    return false;
  };
  const segPointDist = (a, b, p) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
    let t = l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
  };
  const boxDist = (a, b) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3]);
  // pixels d'autres pays colorés le long d'un segment
  const lineCost = (M, a, b, code) => {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
    let c = 0;
    for (let i = 0; i <= n; i++) {
      const x = Math.floor(a[0] + ((b[0] - a[0]) * i) / Math.max(n, 1)), y = Math.floor(a[1] + ((b[1] - a[1]) * i) / Math.max(n, 1));
      if (x < 0 || y < 0 || x >= M.W || y >= M.H) continue;
      const k = y * M.W + x;
      if (M.union[k] && !M.own[code][k]) c++;
    }
    return c;
  };

  // ------------------------------------------------------------------ desktop
  function desktop(W) {
    const M = masks(W);
    const cands = {};
    for (const code of CODES) {
      const { w, h } = sizes[code];
      const [px, py] = M.pole[code];
      const [bx0, by0, bx1, by1] = M.bbox[code];
      const big = isBig.has(code);
      const R = (big ? 70 : 220) * (W / 704);
      const list = [];
      for (let y = Math.max(1, by0 - R); y <= Math.min(M.H - h - 1, by1 + R); y += 2) {
        for (let x = Math.max(1, bx0 - R); x <= Math.min(M.W - w - 1, bx1 + R); x += 2) {
          const box = [x, y, x + w, y + h];
          const others = M.sum(M.S.union, x - 2, y - 2, x + w + 2, y + h + 2) - M.sum(M.S[code], x - 2, y - 2, x + w + 2, y + h + 2);
          if (others > 0) continue;
          const ownIn = M.sum(M.S[code], x, y, x + w, y + h);
          const grey = M.sum(M.S.grey, x, y, x + w, y + h) / (w * h);
          if (big) {
            const near = M.sum(M.S[code], x - 8, y - 8, x + w + 8, y + h + 8) > 0;
            if (!near) continue;
            const cx = x + w / 2, cy = y + h / 2;
            const d = Math.hypot(cx - px, cy - py);
            const on = ownIn / (w * h);
            // sur le pays de préférence ; sinon juste à côté
            // l'Allemagne, entourée de pays du réseau, porte son nom au-dessus (mer du Nord, Danemark, Baltique)
            const north = code === "de" && W >= 900 && cy > py ? 80 : 0;
            const cost = d * 1.3 + (on > 0.25 ? 0 : 20) - on * 25 + north;
            // point d'accroche : centre si posée sur le pays (centre sur le pays), sinon le point de la pastille le plus
            // proche du pays, à 3 px au plus : la pastille se resserre sur ce point quand la carte grandit
            let ax, ay;
            if (on > 0.25 && M.outAt(code, cx, cy) <= 1) { ax = "center"; ay = "middle"; }
            else {
              const pts = [
                ["start", "below", x, y], ["center", "below", x + w / 2, y], ["end", "below", x + w, y],
                ["start", "middle", x, y + h / 2], ["end", "middle", x + w, y + h / 2],
                ["start", "above", x, y + h], ["center", "above", x + w / 2, y + h], ["end", "above", x + w, y + h],
              ];
              let bestP = null;
              for (const [px2, py2, qx, qy] of pts) {
                const dq = M.outAt(code, qx, qy);
                if (!bestP || dq < bestP.dq) bestP = { ax: px2, ay: py2, dq };
              }
              if (bestP.dq > 3) continue;
              ax = bestP.ax; ay = bestP.ay;
            }
            list.push({ code, box, cost, ax, ay });
          } else {
            if (ownIn > 0) continue;
            // point d'accroche : parmi les 8 points du bord, le plus proche du point posé sur le pays
            const pts = [
              ["start", "below", x, y], ["center", "below", x + w / 2, y], ["end", "below", x + w, y],
              ["start", "middle", x, y + h / 2], ["end", "middle", x + w, y + h / 2],
              ["start", "above", x, y + h], ["center", "above", x + w / 2, y + h], ["end", "above", x + w, y + h],
            ];
            let best = null;
            for (const [ax, ay, qx, qy] of pts) {
              for (const [dx, dy] of M.inner[code]) {
                const L = Math.hypot(qx - dx, qy - dy);
                if (L < 12 || (best && L > best.L + 25)) continue;
                const cross = lineCost(M, [dx, dy], [qx, qy], code);
                if (cross > 4) continue;
                const score = L + cross * 6 + Math.hypot(dx - px, dy - py) * 0.3;
                if (!best || score < best.score) best = { ax, ay, qx, qy, L, dx, dy, cross, score };
              }
            }
            if (!best) continue;
            const cost = best.score + grey * 80;
            list.push({ code, box, cost, ax: best.ax, ay: best.ay, line: [[best.dx, best.dy], [best.qx, best.qy]] });
          }
        }
      }
      list.sort((a, b) => a.cost - b.cost);
      const kept = [];
      for (const c of list) {
        if (kept.some((k) => Math.abs(k.box[0] - c.box[0]) < 4 && Math.abs(k.box[1] - c.box[1]) < 4)) continue;
        kept.push(c);
        if (kept.length >= 300) break;
      }
      cands[code] = kept;
    }
    const compatible = (a, b) => {
      if (boxDist(a.box, b.box) < 3) return false;
      if (a.line && segBox(a.line[0], a.line[1], b.box, 2)) return false;
      if (b.line && segBox(b.line[0], b.line[1], a.box, 2)) return false;
      if (a.line && b.line && segInter(a.line[0], a.line[1], b.line[0], b.line[1])) return false;
      if (a.line && b.line && (segPointDist(a.line[0], a.line[1], b.line[0]) < 4 || segPointDist(b.line[0], b.line[1], a.line[0]) < 4)) return false;
      return true;
    };
    return { M: { W: M.W, H: M.H, pole: M.pole }, best: beam(cands, compatible, ["de", "fr", "es", "nl", "be", "pl", "lt", "pt", "it", "cn", "vn"]), counts: Object.fromEntries(CODES.map((c) => [c, cands[c].length])) };
  }

  // ------------------------------------------------------------------ mobile
  function mobile() {
    const M = masks(280);
    const r = 9;
    const circleCount = (s, cx, cy) => M.sum(s, cx - r, cy - r, cx + r, cy + r); // approximation par la boîte du cercle
    const cands = {};
    for (const code of CODES) {
      const [px, py] = M.pole[code];
      const [bx0, by0, bx1, by1] = M.bbox[code];
      const big = isBig.has(code);
      const list = [];
      const R = big ? 4 : 90;
      for (let cy = Math.max(r + 1, by0 - R); cy <= Math.min(M.H - r - 1, by1 + R); cy += 1) {
        for (let cx = Math.max(r + 1, bx0 - R); cx <= Math.min(M.W - r - 1, bx1 + R); cx += 1) {
          const others = circleCount(M.S.union, cx, cy) - circleCount(M.S[code], cx, cy);
          const ownIn = circleCount(M.S[code], cx, cy);
          if (big) {
            if (M.inAt(code, cx, cy) < 1.9) continue; // centré sur le pays, pas sur son bord
            const cost = Math.hypot(cx - px, cy - py) + others * 1.5;
            list.push({ code, c: [cx, cy], cost, others });
          } else {
            if (others === 0 && M.own[code][Math.floor(cy) * M.W + Math.floor(cx)] && Math.hypot(cx - px, cy - py) < 1.5) {
              list.push({ code, c: [cx, cy], cost: 0 });
              continue;
            }
            if (others > 0 || ownIn > 0) continue;
            const grey = circleCount(M.S.grey, cx, cy) / (4 * r * r);
            let best = null;
            for (const [dx, dy] of M.inner[code]) {
              const L = Math.hypot(cx - dx, cy - dy);
              if (L < r + 5 || (best && L > best.L + 15)) continue;
              const cross = lineCost(M, [dx, dy], [cx, cy], code);
              if (cross > 3) continue;
              const score = L + cross * 5;
              if (!best || score < best.score) best = { L, dx, dy, score };
            }
            if (!best) continue;
            list.push({ code, c: [cx, cy], cost: best.score + grey * 30, line: [[best.dx, best.dy], [cx, cy]] });
          }
        }
      }
      // le repère centré sur le pôle, s'il ne couvre aucun voisin, est toujours candidat
      list.sort((a, b) => a.cost - b.cost);
      const kept = [];
      for (const c of list) {
        if (kept.some((k) => Math.abs(k.c[0] - c.c[0]) < 2 && Math.abs(k.c[1] - c.c[1]) < 2)) continue;
        kept.push(c);
        if (kept.length >= 400) break;
      }
      cands[code] = kept;
    }
    const compatible = (a, b) => {
      if (Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) < 2 * r + 2) return false;
      if (a.line && segPointDist(a.line[0], a.line[1], b.c) < r + 1.5) return false;
      if (b.line && segPointDist(b.line[0], b.line[1], a.c) < r + 1.5) return false;
      if (a.line && b.line && segInter(a.line[0], a.line[1], b.line[0], b.line[1])) return false;
      if (a.line && b.line && (segPointDist(a.line[0], a.line[1], b.line[0]) < 3 || segPointDist(b.line[0], b.line[1], a.line[0]) < 3)) return false;
      return true;
    };
    return { M: { W: M.W, H: M.H, pole: M.pole }, best: beam(cands, compatible, ["de", "fr", "nl", "be", "pt", "es", "it", "lt", "pl", "cn", "vn"]), counts: Object.fromEntries(CODES.map((c) => [c, cands[c].length])) };
  }

  function beam(cands, compatible, order) {
    let states = [{ picks: [], cost: 0 }];
    for (const code of order) {
      const next = [];
      for (const s of states) {
        for (const c of cands[code]) {
          if (s.picks.every((p) => compatible(p, c))) next.push({ picks: [...s.picks, c], cost: s.cost + c.cost });
        }
      }
      next.sort((a, b) => a.cost - b.cost);
      states = next.slice(0, 2500);
      if (!states.length) return { failed: code };
    }
    return states[0];
  }

  return { md: desktop(704), lg: desktop(960), mobile: mobile() };
}, { paths, CODES, BIG: [...BIG], sizes });
await browser.close();

for (const k of ["md", "lg", "mobile"]) {
  const r = result[k];
  if (r.best.failed) {
    console.error(`${k} : aucune solution (bloqué sur ${r.best.failed})`);
    process.exit(1);
  }
  console.log(`${k} (${r.M.W} × ${r.M.H} px) : coût ${r.best.cost.toFixed(1)}`);
}

// --- Conversion en degrés (même projection que scripts/generate-network-map.mjs) ---
const WEST = -12, EAST = 136, SOUTH = 5, NORTH = 62;
const frame = [];
for (let lon = WEST; lon <= EAST; lon += 1) frame.push([lon, SOUTH], [lon, NORTH]);
for (let lat = SOUTH; lat <= NORTH; lat += 1) frame.push([WEST, lat], [EAST, lat]);
const framePoints = { type: "MultiPoint", coordinates: frame };
const projection = geoNaturalEarth1().rotate([-(WEST + EAST) / 2, 0]);
projection.fitWidth(1000, framePoints);
const [[fx0, fy0], [fx1, fy1]] = geoPath(projection).bounds(framePoints);
const HEIGHT = Math.round((fy1 - fy0) * (1000 / (fx1 - fx0)));
projection.fitExtent([[0, 0], [1000, HEIGHT]], framePoints);
const deg = (p, W) => projection.invert([(p[0] * 1000) / W, (p[1] * 1000) / W]).map((v) => Math.round(v * 100) / 100);
const fmt = (a) => `[${a[0]}, ${a[1]}]`;
const byOrder = (a, b) => CODES.indexOf(a.code) - CODES.indexOf(b.code);
const lines = {};
for (const k of ["md", "lg"]) {
  const W = result[k].M.W;
  lines[k] = [...result[k].best.picks].sort(byOrder).map((p) => {
    const [bx0, by0, bx1, by1] = p.box;
    const ax = p.ax === "start" ? bx0 : p.ax === "end" ? bx1 : (bx0 + bx1) / 2;
    const ay = p.ay === "below" ? by0 : p.ay === "above" ? by1 : (by0 + by1) / 2;
    return `    { code: "${p.code}", at: ${fmt(deg([ax, ay], W))}, x: "${p.ax}", y: "${p.ay}"${p.line ? `, dot: ${fmt(deg(p.line[0], W))}` : ""} },`;
  });
}
lines.mobile = [...result.mobile.best.picks].sort(byOrder).map((p) => `    { code: "${p.code}", at: ${fmt(deg(p.c, result.mobile.M.W))}${p.line ? `, dot: ${fmt(deg(p.line[0], result.mobile.M.W))}` : ""} },`);
const block = `const PLACEMENT = {\n${["md", "lg", "mobile"].map((k) => `  ${k}: [\n${lines[k].join("\n")}\n  ],`).join("\n")}\n};`;
console.log(block);
if (WRITE) {
  const file = path.join(REPO, "scripts/generate-network-map.mjs");
  const source = readFileSync(file, "utf8");
  const start = source.indexOf("const PLACEMENT = {\n");
  const end = source.indexOf("\n};\n", start) + 3;
  writeFileSync(file, source.slice(0, start) + block + source.slice(end));
  console.log("scripts/generate-network-map.mjs mis à jour : lancer node scripts/generate-network-map.mjs");
}
