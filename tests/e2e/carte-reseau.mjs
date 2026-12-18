// Carte « Un réseau international » (sessions 9 et 10 ; 23 pays et repères numérotés en session 12) : contrôle des
// repères des pays, sur l'accueil et /sourcing, FR et EN, de 320 à 1920 px (Chromium). Les pays sont redessinés dans
// un canvas à la taille affichée (mêmes tracés que la carte), pour juger au pixel près :
// - à toutes les tailles : aucune pastille de nom ; 23 repères numérotés (1 à 23 dans l'ordre de la liste), de 22 px
//   (chiffre 12 px) dès 1024 px, 20 px (11 px) de 768 à 1023 px, 18 px (11 px) sous 768 px ; aucun ne sort de la
//   carte, ne chevauche un autre repère ni ne recouvre un autre pays du réseau ; repère sans trait : centré sur son
//   pays ; repère décalé : il ne couvre aucun pays du réseau, son trait part d'un point posé sur le pays ; les traits
//   ne se croisent pas et ne passent sous aucun autre repère ;
// - liste numérotée sous la carte : 23 pays dans l'ordre, le même cercle numéroté que la carte, colonnes remplies l'une
//   après l'autre : 4 dès 1024 px (6 + 6 + 6 + 5), 3 de 768 à 1023 px (8 + 8 + 7), 2 en dessous (12 + 11) ;
// - toujours : carte sur toute la largeur du conteneur, aucun débordement ; survol (souris) et toucher croisés carte ↔
//   liste ; repères et traits masqués avant l'apparition de la carte, puis affichés (fondu) ; tout de suite avec
//   moins d'animations.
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
/** Les 23 pays, dans l'ordre de la liste et des numéros (CLAUDE.md § 1). */
const CODES = ["fr", "es", "pt", "it", "de", "be", "nl", "gb", "ch", "at", "dk", "pl", "lt", "hu", "hr", "gr", "ma", "tn", "cn", "vn", "th", "kr", "jp"];
const NAMES = {
  fr: ["France", "Espagne", "Portugal", "Italie", "Allemagne", "Belgique", "Pays-Bas", "Royaume-Uni", "Suisse", "Autriche", "Danemark", "Pologne", "Lituanie", "Hongrie", "Croatie", "Grèce", "Maroc", "Tunisie", "Chine", "Vietnam", "Thaïlande", "Corée du Sud", "Japon"],
  en: ["France", "Spain", "Portugal", "Italy", "Germany", "Belgium", "Netherlands", "United Kingdom", "Switzerland", "Austria", "Denmark", "Poland", "Lithuania", "Hungary", "Croatia", "Greece", "Morocco", "Tunisia", "China", "Vietnam", "Thailand", "South Korea", "Japan"],
};
/** Taille des repères (et des cercles de la liste), taille du chiffre, colonnes de la liste, selon la largeur. */
const RANGE = (width) =>
  width >= 1024 ? { d: 22, font: 12, columns: 4, first: 6 } : width >= 768 ? { d: 20, font: 11, columns: 3, first: 8 } : { d: 18, font: 11, columns: 2, first: 12 };

const browser = await chromium.launch();
const failures = [];
let checks = 0;
const fail = (message) => failures.push(message);

/** Mesures dans la page : masques des pays à la taille affichée, repères, traits, liste. */
async function measure(page) {
  return page.evaluate(async ({ CODES }) => {
    const map = document.querySelector("#reseau [data-map]");
    const m = map.getBoundingClientRect();
    const W = Math.round(m.width);
    const H = Math.round(m.height);
    const href = map.querySelector("use[data-country]").getAttribute("href").split("#")[0];
    const svg = await (await fetch(href)).text();
    const [, VBW, VBH] = svg.match(/viewBox="0 0 (\d+) (\d+)"/).map(Number);
    const paths = Object.fromEntries([...svg.matchAll(/<path id="([^"]+)"[^>]* d="([^"]+)"/g)].map((x) => [x[1], x[2]]));
    const masks = {};
    for (const code of CODES) {
      const c = document.createElement("canvas");
      c.width = W;
      c.height = H;
      const ctx = c.getContext("2d");
      ctx.scale(W / VBW, H / VBH);
      ctx.fill(new Path2D(paths[code]));
      const data = ctx.getImageData(0, 0, W, H).data;
      // pixel du pays : couverture d'au moins 50 % (les bords anticrénelés à peine touchés ne comptent pas)
      const mask = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) mask[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
      masks[code] = mask;
    }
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
    const labels = [...map.querySelectorAll("[data-map-label]")].filter(visible).length;
    const markers = [...map.querySelectorAll("[data-map-marker]")].filter(visible).map((el) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const c = [r.left + r.width / 2 - m.left, r.top + r.height / 2 - m.top];
      return {
        code: el.dataset.mapMarker,
        c,
        d: r.width,
        h: r.height,
        font: parseFloat(style.fontSize),
        weight: style.fontWeight,
        family: style.fontFamily,
        text: el.textContent,
        pixels: count((code) => inDisc(code, c, r.width / 2)),
        centered: on(el.dataset.mapMarker, c),
      };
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
    const ul = document.querySelector("#reseau ul[aria-label]");
    const list = [...ul.querySelectorAll("li")].map((li) => {
      const n = li.querySelector("[aria-hidden]");
      const nr = n.getBoundingClientRect();
      return {
        code: li.dataset.country,
        left: Math.round(li.getBoundingClientRect().left),
        number: visible(n) ? n.textContent : null,
        numberSize: Math.round(nr.width * 10) / 10,
        name: li.textContent.replace(n.textContent, "").trim(),
        nameLines: Math.round(li.querySelector("span:last-child").getBoundingClientRect().height / parseFloat(getComputedStyle(li).lineHeight)),
      };
    });
    return {
      W,
      H,
      labels,
      markers,
      lines,
      inner,
      list,
      listBelowMap: ul.getBoundingClientRect().top >= m.bottom,
      scrollWidth: document.documentElement.scrollWidth,
    };
  }, { CODES });
}

const segInter = (a, b, c, d) => {
  const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]));
  return o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0;
};
const segPoint = (a, b, p) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy;
  const t = Math.max(0, Math.min(1, l ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l : 0));
  return Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
};

function check(d, tag, width, lang) {
  const range = RANGE(width);
  if (Math.abs(d.W - d.inner) > 1) fail(`${tag} : carte ${d.W} px pour un conteneur de ${d.inner} px`);
  if (d.scrollWidth > width) fail(`${tag} : débordement horizontal (${d.scrollWidth} px)`);
  if (d.labels) fail(`${tag} : ${d.labels} pastilles de noms affichées`);

  // Liste
  if (!d.listBelowMap) fail(`${tag} : la liste n'est pas sous la carte`);
  if (d.list.map((i) => i.code).join() !== CODES.join()) fail(`${tag} : ordre de la liste ${d.list.map((i) => i.code).join()}`);
  if (d.list.map((i) => i.name).join() !== NAMES[lang].join()) fail(`${tag} : noms de la liste ${d.list.map((i) => i.name).join()}`);
  if (d.list.map((i) => i.number).join() !== CODES.map((_, i) => i + 1).join()) fail(`${tag} : numéros de la liste ${d.list.map((i) => i.number).join()}`);
  for (const item of d.list) if (Math.abs(item.numberSize - range.d) > 0.5) fail(`${tag} : cercle de la liste « ${item.code} » de ${item.numberSize} px`);
  const columns = [...new Set(d.list.map((i) => i.left))];
  const first = d.list.filter((i) => i.left === columns[0]).length;
  if (columns.length !== range.columns || first !== range.first) fail(`${tag} : liste en ${columns.length} colonnes (${first} dans la première)`);
  for (const item of d.list) if (item.nameLines > 1) fail(`${tag} : « ${item.name} » sur ${item.nameLines} lignes dans la liste`);

  // Repères
  const codes = d.markers.map((mk) => mk.code).sort().join();
  if (codes !== [...CODES].sort().join()) fail(`${tag} : repères ${codes}`);
  for (const mk of d.markers) {
    const r = mk.d / 2;
    if (Math.abs(mk.d - range.d) > 0.5 || Math.abs(mk.h - range.d) > 0.5) fail(`${tag} : repère « ${mk.code} » de ${mk.d} × ${mk.h} px`);
    if (mk.font !== range.font || mk.weight !== "600" || !/plex/i.test(mk.family)) fail(`${tag} : chiffre du repère « ${mk.code} » (${mk.font} px, ${mk.weight}, ${mk.family})`);
    if (mk.text !== String(CODES.indexOf(mk.code) + 1)) fail(`${tag} : repère « ${mk.code} » numéroté ${mk.text}`);
    if (mk.c[0] - r < -0.5 || mk.c[1] - r < -0.5 || mk.c[0] + r > d.W + 0.5 || mk.c[1] + r > d.H + 0.5) fail(`${tag} : repère « ${mk.code} » hors de la carte`);
    const line = d.lines.find((l) => l.code === mk.code);
    for (const code of CODES) {
      if (code === mk.code) {
        if (line && mk.pixels[code]) fail(`${tag} : repère décalé « ${mk.code} » sur son propre pays (${mk.pixels[code]} px)`);
      } else if (mk.pixels[code]) fail(`${tag} : repère « ${mk.code} » sur ${code} (${mk.pixels[code]} px)`);
    }
    if (!line && !mk.centered) fail(`${tag} : repère « ${mk.code} » ni centré sur son pays ni relié par un trait`);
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
  // Traits : point sur son pays, extrémité au centre de son repère, aucun croisement
  for (const l of d.lines) {
    if (!l.dotOn) fail(`${tag} : le point du trait « ${l.code} » n'est pas sur le pays`);
    const mk = d.markers.find((x) => x.code === l.code);
    if (!mk || Math.hypot(mk.c[0] - l.b[0], mk.c[1] - l.b[1]) > 1) fail(`${tag} : le trait « ${l.code} » ne mène pas à son repère`);
  }
  for (let i = 0; i < d.lines.length; i++)
    for (let j = i + 1; j < d.lines.length; j++)
      if (segInter(d.lines[i].a, d.lines[i].b, d.lines[j].a, d.lines[j].b)) fail(`${tag} : les traits « ${d.lines[i].code} » et « ${d.lines[j].code} » se croisent`);
  return d.lines.length;
}

const offsets = {};
for (const url of PAGES) {
  const lang = url.startsWith("/en") ? "en" : "fr";
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  for (const width of [...DESKTOP, ...MOBILE]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator("#reseau").scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const d = await measure(page);
    checks++;
    offsets[width] = check(d, `${url} @${width}`, width, lang);
  }
  await page.close();
}

// Apparition : masqués avant que la carte entre dans l'écran, affichés ensuite ; tout de suite avec moins d'animations
for (const width of [1440, 900, 390]) {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion });
    const page = await context.newPage();
    await page.goto(BASE + "/sourcing", { waitUntil: "networkidle" });
    const opacity = () =>
      page.evaluate(() =>
        [...document.querySelectorAll("#reseau [data-map-marker], #reseau [data-map] svg[aria-hidden] g")]
          .filter((e) => getComputedStyle(e).display !== "none" && getComputedStyle(e.closest("svg") ?? e).display !== "none")
          .map((e) => getComputedStyle(e).opacity),
      );
    const before = await opacity();
    await page.locator("#reseau [data-map]").scrollIntoViewIfNeeded();
    await page.waitForTimeout(2200);
    const after = await opacity();
    checks++;
    if (reducedMotion === "no-preference" && !before.every((o) => o === "0")) fail(`apparition @${width} : repères visibles avant la carte (${before.join()})`);
    if (reducedMotion === "reduce" && !before.every((o) => o === "1")) fail(`moins d'animations @${width} : repères masqués (${before.join()})`);
    if (after.length < 23 || !after.every((o) => o === "1")) fail(`apparition @${width} (${reducedMotion}) : repères masqués après (${after.join()})`);
    await context.close();
  }
}

// Survol (souris) et toucher croisés carte ↔ liste
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + "/sourcing", { waitUntil: "networkidle" });
  await page.locator("#reseau [data-map]").scrollIntoViewIfNeeded();
  await page.waitForTimeout(2000);
  await page.locator('#reseau [data-map-marker="be"]:visible').hover();
  const hovered = await page.locator('#reseau li[data-country="be"][data-hover]').count();
  await page.locator('#reseau li[data-country="pl"]').hover();
  const map = await page.locator('#reseau use[data-country="pl"][data-hover]').count();
  const marker = await page.locator('#reseau [data-map-marker="pl"][data-hover]:visible').count();
  checks++;
  if (!hovered) fail("survol : le repère « be » ne souligne pas la liste");
  if (!map || !marker) fail("survol : la liste « pl » ne met pas le pays et son repère en avant sur la carte");
  await page.close();

  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const touch = await context.newPage();
  await touch.goto(BASE + "/sourcing", { waitUntil: "networkidle" });
  await touch.locator("#reseau [data-map]").scrollIntoViewIfNeeded();
  await touch.waitForTimeout(2000);
  await touch.locator('#reseau [data-map-marker="lt"]:visible').tap();
  const tapped = await touch.locator('#reseau li[data-country="lt"][data-hover]').count();
  await touch.locator('#reseau li[data-country="jp"]').tap();
  const tappedMap = await touch.locator('#reseau [data-map-marker="jp"][data-hover]:visible').count();
  const stillLt = await touch.locator('#reseau li[data-country="lt"][data-hover]').count();
  checks++;
  if (!tapped) fail("toucher : le repère 13 (Lituanie) ne souligne pas la liste");
  if (!tappedMap || stillLt) fail("toucher : la liste « Japon » ne passe pas la mise en avant sur la carte");
  await context.close();
}
await browser.close();

console.log(`${checks} contrôles (${PAGES.length} pages × ${DESKTOP.length + MOBILE.length} largeurs, apparition, survol, toucher).`);
console.log(`Repères décalés (avec trait) : ${Object.entries(offsets).map(([w, n]) => `${w} px : ${n}`).join(" ; ")}.`);
console.log(failures.length ? failures.join("\n") : "Aucun écart : 23 pays numérotés à toutes les largeurs, sans chevauchement ni croisement.");
process.exit(failures.length ? 1 : 0);
