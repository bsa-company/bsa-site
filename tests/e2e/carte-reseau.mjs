// Carte « Un réseau international » (sessions 9 et 10) : contrôle des noms des pays, sur l'accueil et /sourcing, FR et
// EN, de 320 à 1920 px (Chromium). Les pays sont redessinés dans un canvas à la taille affichée (mêmes tracés que la
// carte), pour juger au pixel près :
// - dès 768 px : les 11 pays ont une pastille ; aucune ne sort de la carte, ne recouvre un autre pays du réseau, une
//   autre pastille ou un trait ; grands pays : pastille sur le pays ou à 10 px au plus ; petits pays : pastille hors
//   de leur pays, trait de leur point (posé sur le pays) à la pastille ; les traits ne se croisent pas ;
// - sous 768 px : aucune pastille ; 11 repères numérotés de 18 px, dans la carte, sans chevauchement ; grands pays :
//   repère centré sur le pays ; repère décalé : il ne couvre aucun pays du réseau, son trait part du pays, ne croise
//   aucun autre trait et ne passe sous aucun autre repère ; liste numérotée de 1 à 11 dans l'ordre, 2 colonnes (6 + 5) ;
// - toujours : carte sur toute la largeur du conteneur, aucun débordement ; survol (souris) et toucher croisés carte ↔
//   liste ; pastilles et repères masqués avant l'apparition de la carte, puis affichés (fondu).
//
// Usage (Playwright n'est pas une dépendance du projet) :
//   PLAYWRIGHT=~/outils-doc/node_modules node tests/e2e/carte-reseau.mjs [URL de base]
// URL par défaut : http://localhost:3000.
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const DESKTOP = [1920, 1440, 1280, 1024, 1023, 900, 768];
const MOBILE = [767, 430, 390, 375, 360, 320];
const PAGES = ["/", "/sourcing", "/en", "/en/sourcing"];
const CODES = ["fr", "es", "pt", "it", "de", "be", "nl", "pl", "lt", "cn", "vn"];
const SMALL = new Set(["pt", "be", "nl", "pl", "lt"]);

const browser = await chromium.launch();
const failures = [];
let checks = 0;
const fail = (message) => failures.push(message);

/** Mesures dans la page : masques des pays à la taille affichée, boîtes, traits, repères. */
async function measure(page) {
  return page.evaluate(async ({ CODES }) => {
    const map = document.querySelector("#reseau [data-map]");
    const m = map.getBoundingClientRect();
    const W = Math.round(m.width);
    const H = Math.round(m.height);
    const href = map.querySelector("use[data-country]").getAttribute("href").split("#")[0];
    const svg = await (await fetch(href)).text();
    const paths = Object.fromEntries([...svg.matchAll(/<path id="([^"]+)"[^>]* d="([^"]+)"/g)].map((x) => [x[1], x[2]]));
    const masks = {};
    for (const code of CODES) {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const ctx = c.getContext("2d");
      ctx.scale(W / 1000, H / 440);
      ctx.fill(new Path2D(paths[code]));
      const data = ctx.getImageData(0, 0, W, H).data;
      // pixel du pays : couverture d'au moins 50 % (les bords anticrénelés à peine touchés ne comptent pas)
      const mask = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) mask[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
      masks[code] = mask;
    }
    const inBox = (code, [x0, y0, x1, y1]) => {
      let n = 0;
      for (let y = Math.max(0, Math.ceil(y0 - 0.5)); y < Math.min(H, Math.floor(y1 - 0.5) + 1); y++)
        for (let x = Math.max(0, Math.ceil(x0 - 0.5)); x < Math.min(W, Math.floor(x1 - 0.5) + 1); x++) n += masks[code][y * W + x];
      return n;
    };
    const inDisc = (code, [cx, cy], r) => {
      let n = 0;
      for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++)
        for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
          if (x < 0 || y < 0 || x >= W || y >= H || Math.hypot(x + 0.5 - cx, y + 0.5 - cy) > r) continue;
          n += masks[code][y * W + x];
        }
      return n;
    };
    const on = (code, p) => inDisc(code, p, 1.2) > 0;
    const count = (fn) => Object.fromEntries(CODES.map((code) => [code, fn(code)]));
    const visible = (el) => getComputedStyle(el).display !== "none" && el.getBoundingClientRect().width > 0;
    const rel = (r) => [r.left - m.left, r.top - m.top, r.right - m.left, r.bottom - m.top];
    const labels = [...map.querySelectorAll("[data-map-label]")].filter(visible).map((el) => {
      const box = rel(el.getBoundingClientRect());
      const code = el.dataset.mapLabel;
      return { code, box, pixels: count((c) => inBox(c, box)), near: inBox(code, [box[0] - 10, box[1] - 10, box[2] + 10, box[3] + 10]) };
    });
    const markers = [...map.querySelectorAll("[data-map-marker]")].filter(visible).map((el) => {
      const r = el.getBoundingClientRect();
      const c = [r.left + r.width / 2 - m.left, r.top + r.height / 2 - m.top];
      return { code: el.dataset.mapMarker, c, d: r.width, text: el.textContent, pixels: count((code) => inDisc(code, c, r.width / 2)), centered: on(el.dataset.mapMarker, c) };
    });
    const lines = [];
    for (const s of map.querySelectorAll("svg[aria-hidden]")) {
      if (!visible(s)) continue;
      for (const g of s.querySelectorAll("g[data-country]")) {
        const l = g.querySelector("line");
        const p = (attr, size) => (parseFloat(l.getAttribute(attr)) / 100) * size;
        const a = [p("x1", m.width), p("y1", m.height)];
        lines.push({ code: g.dataset.country, a, b: [p("x2", m.width), p("y2", m.height)], dotOn: on(g.dataset.country, a) });
      }
    }
    const container = document.querySelector("#reseau .container-bsa");
    const cs = getComputedStyle(container);
    const inner = container.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const list = [...document.querySelectorAll("#reseau ul[aria-label] li")].map((li) => {
      const n = li.querySelector("[aria-hidden]");
      return { left: Math.round(li.getBoundingClientRect().left), number: visible(n) ? n.textContent : null, name: li.textContent };
    });
    return { W, H, labels, markers, lines, inner, list, scrollWidth: document.documentElement.scrollWidth };
  }, { CODES });
}

const segInter = (a, b, c, d) => {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};
const segBox = (a, b, box, pad) => {
  const [x0, y0, x1, y1] = [box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad];
  const inside = (p) => p[0] > x0 && p[0] < x1 && p[1] > y0 && p[1] < y1;
  if (inside(a) || inside(b)) return true;
  const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return c.some((p, i) => segInter(a, b, p, c[(i + 1) % 4]));
};
const segPoint = (a, b, p) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0));
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
};
function checkCommon(d, tag, width) {
  if (Math.abs(d.W - d.inner) > 1) fail(`${tag} : carte ${d.W} px pour un conteneur de ${d.inner} px`);
  if (d.scrollWidth > width) fail(`${tag} : débordement horizontal (${d.scrollWidth} px)`);
  if (d.list.length !== 11) fail(`${tag} : ${d.list.length} pays dans la liste`);
  const columns = [...new Set(d.list.map((i) => i.left))];
  const first = d.list.filter((i) => i.left === columns[0]).length;
  if (columns.length !== 2 || first !== 6) fail(`${tag} : liste en ${columns.length} colonnes (${first} dans la première)`);
  // traits : point sur son pays, aucun croisement
  for (const l of d.lines) if (!l.dotOn) fail(`${tag} : le point du trait « ${l.code} » n'est pas sur le pays`);
  for (let i = 0; i < d.lines.length; i++)
    for (let j = i + 1; j < d.lines.length; j++)
      if (segInter(d.lines[i].a, d.lines[i].b, d.lines[j].a, d.lines[j].b)) fail(`${tag} : les traits « ${d.lines[i].code} » et « ${d.lines[j].code} » se croisent`);
}

function checkDesktop(d, tag) {
  const codes = d.labels.map((l) => l.code).sort().join();
  if (codes !== [...CODES].sort().join()) fail(`${tag} : pastilles ${codes}`);
  if (d.markers.length) fail(`${tag} : ${d.markers.length} repères numérotés affichés`);
  for (const l of d.labels) {
    const [x0, y0, x1, y1] = l.box;
    if (x0 < -0.5 || y0 < -0.5 || x1 > d.W + 0.5 || y1 > d.H + 0.5) fail(`${tag} : « ${l.code} » sort de la carte`);
    for (const code of CODES) {
      if (code !== l.code && l.pixels[code]) fail(`${tag} : « ${l.code} » recouvre ${code} (${l.pixels[code]} px)`);
    }
    if (SMALL.has(l.code)) {
      if (l.pixels[l.code]) fail(`${tag} : « ${l.code} » recouvre son propre pays`);
      if (!d.lines.some((line) => line.code === l.code)) fail(`${tag} : « ${l.code} » sans trait`);
    } else if (!l.near) fail(`${tag} : « ${l.code} » trop loin de son pays`);
    for (const line of d.lines) {
      if (line.code === l.code) continue;
      if (segBox(line.a, line.b, l.box, 1)) fail(`${tag} : le trait « ${line.code} » passe sur « ${l.code} »`);
      if (segPoint(line.a, line.a, [Math.max(x0, Math.min(line.a[0], x1)), Math.max(y0, Math.min(line.a[1], y1))]) < 3)
        fail(`${tag} : « ${l.code} » couvre le point de « ${line.code} »`);
    }
  }
  for (let i = 0; i < d.labels.length; i++)
    for (let j = i + 1; j < d.labels.length; j++) {
      const a = d.labels[i].box, b = d.labels[j].box;
      if (a[0] < b[2] + 2 && b[0] < a[2] + 2 && a[1] < b[3] + 2 && b[1] < a[3] + 2) fail(`${tag} : « ${d.labels[i].code} » et « ${d.labels[j].code} » se chevauchent`);
    }
}

function checkMobile(d, tag) {
  if (d.labels.length) fail(`${tag} : ${d.labels.length} pastilles affichées`);
  const codes = d.markers.map((m) => m.code).sort().join();
  if (codes !== [...CODES].sort().join()) fail(`${tag} : repères ${codes}`);
  for (const mk of d.markers) {
    const r = mk.d / 2;
    if (Math.abs(mk.d - 18) > 0.5) fail(`${tag} : repère « ${mk.code} » de ${mk.d} px`);
    if (mk.text !== String(CODES.indexOf(mk.code) + 1)) fail(`${tag} : repère « ${mk.code} » numéroté ${mk.text}`);
    if (mk.c[0] - r < -0.5 || mk.c[1] - r < -0.5 || mk.c[0] + r > d.W + 0.5 || mk.c[1] + r > d.H + 0.5) fail(`${tag} : repère « ${mk.code} » hors de la carte`);
    const line = d.lines.find((l) => l.code === mk.code);
    if (line) {
      for (const code of CODES) if (mk.pixels[code]) fail(`${tag} : repère décalé « ${mk.code} » sur ${code}`);
    } else if (!mk.centered) fail(`${tag} : repère « ${mk.code} » pas centré sur son pays`);
    for (const l of d.lines) {
      if (l.code === mk.code) continue;
      if (segPoint(l.a, l.b, mk.c) < r + 0.5) fail(`${tag} : le trait « ${l.code} » passe sous le repère « ${mk.code} »`);
    }
  }
  for (let i = 0; i < d.markers.length; i++)
    for (let j = i + 1; j < d.markers.length; j++) {
      const a = d.markers[i], b = d.markers[j];
      if (Math.hypot(a.c[0] - b.c[0], a.c[1] - b.c[1]) < (a.d + b.d) / 2 + 0.5) fail(`${tag} : repères « ${a.code} » et « ${b.code} » se chevauchent`);
    }
  const numbers = d.list.map((i) => i.number).join();
  if (numbers !== "1,2,3,4,5,6,7,8,9,10,11") fail(`${tag} : numéros de la liste ${numbers}`);
}

for (const url of PAGES) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  for (const width of [...DESKTOP, ...MOBILE]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator("#reseau").scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const d = await measure(page);
    const tag = `${url} @${width}`;
    checks++;
    checkCommon(d, tag, width);
    if (width >= 768) checkDesktop(d, tag);
    else checkMobile(d, tag);
  }
  await page.close();
}

// Apparition : masqués avant que la carte entre dans l'écran, affichés ensuite ; tout de suite avec moins d'animations
for (const [width, selector] of [[1440, "[data-map-label]"], [390, "[data-map-marker]"]]) {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion });
    const page = await context.newPage();
    await page.goto(BASE + "/sourcing", { waitUntil: "networkidle" });
    const opacity = () => page.evaluate((s) => [...document.querySelectorAll(`#reseau ${s}`)].filter((e) => getComputedStyle(e).display !== "none").map((e) => getComputedStyle(e).opacity), selector);
    const before = await opacity();
    await page.locator("#reseau [data-map]").scrollIntoViewIfNeeded();
    await page.waitForTimeout(2200);
    const after = await opacity();
    checks++;
    if (reducedMotion === "no-preference" && !before.every((o) => o === "0")) fail(`apparition @${width} : noms visibles avant la carte (${before.join()})`);
    if (reducedMotion === "reduce" && !before.every((o) => o === "1")) fail(`moins d'animations @${width} : noms masqués (${before.join()})`);
    if (!after.length || !after.every((o) => o === "1")) fail(`apparition @${width} (${reducedMotion}) : noms masqués après (${after.join()})`);
    await context.close();
  }
}

// Survol (souris) et toucher croisés carte ↔ liste
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + "/sourcing", { waitUntil: "networkidle" });
  await page.locator("#reseau [data-map]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2000);
  await page.locator('#reseau [data-map-label="be"]:visible').hover();
  const hovered = await page.locator('#reseau li[data-country="be"][data-hover]').count();
  await page.locator('#reseau li[data-country="pl"]').hover();
  const map = await page.locator('#reseau use[data-country="pl"][data-hover]').count();
  checks++;
  if (!hovered) fail("survol : la pastille « be » ne souligne pas la liste");
  if (!map) fail("survol : la liste « pl » ne met pas le pays en avant sur la carte");
  await page.close();

  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const touch = await context.newPage();
  await touch.goto(BASE + "/sourcing", { waitUntil: "networkidle" });
  await touch.locator("#reseau [data-map]").scrollIntoViewIfNeeded();
  await touch.waitForTimeout(2000);
  await touch.locator('#reseau [data-map-marker="lt"]').tap();
  const tapped = await touch.locator('#reseau li[data-country="lt"][data-hover]').count();
  await touch.locator('#reseau li[data-country="cn"]').tap();
  const tappedMap = await touch.locator('#reseau [data-map-marker="cn"][data-hover]').count();
  const stillLt = await touch.locator('#reseau li[data-country="lt"][data-hover]').count();
  checks++;
  if (!tapped) fail("toucher : le repère 9 (Lituanie) ne souligne pas la liste");
  if (!tappedMap || stillLt) fail("toucher : la liste « Chine » ne passe pas la mise en avant sur la carte");
  await context.close();
}
await browser.close();

console.log(`${checks} contrôles (${PAGES.length} pages × ${DESKTOP.length + MOBILE.length} largeurs, apparition, survol, toucher).`);
console.log(failures.length ? failures.join("\n") : "Aucun écart : 11 pays nommés à toutes les largeurs, sans recouvrement ni croisement.");
process.exit(failures.length ? 1 : 0);
