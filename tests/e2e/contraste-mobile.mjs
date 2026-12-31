// Contraste du texte blanc posé sur les photos, sous 768 px (session 15 bis), FR et EN, en 320 × 568, 360 × 640,
// 390 × 844 et 430 × 932, densités 1 et 3 : pixel le plus clair derrière chaque texte (le texte est rendu transparent, son
// halo reste). Seuil : 4,5:1.
// - blocs du haut de l'accueil : sur-titre, titre, flèche ; tout le rectangle de chaque ligne (pas de halo) ;
// - cartes des rayons (accueil) : titre, flèche ; pixels sous les lettres (même méthode que session-15.mjs).
//
// Usage : PLAYWRIGHT=~/outils-doc/node_modules [CSS="règles à essayer"] node tests/e2e/contraste-mobile.mjs [URL de base] [dossier de captures]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");
const sharp = createRequire(new URL("../../package.json", import.meta.url))("sharp");

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const SHOTS = process.argv[3];
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const TILES = "#premier-ecran article > a";
const CARDS = 'section[aria-labelledby="rayons-titre"] ul:first-of-type > li > a:has(h3)';
const linear = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = (r, g, b) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);

const jobs = ["/", "/en"].flatMap((url) => [[320, 568], [360, 640], [390, 844], [430, 932]].flatMap(([width, height]) => [1, 3].map((dpr) => ({ url, width, height, dpr }))));
const results = [];
const problems = [];
const browser = await chromium.launch();

async function measure({ url, width, height, dpr }) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, reducedMotion: "reduce" });
  const page = await context.newPage();
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(`${url} ${width} : ${m.text()}`));
  page.on("pageerror", (e) => problems.push(`${url} ${width} : ${e.message}`));
  await page.goto(BASE + url, { waitUntil: "load" });
  if (process.env.CSS) await page.addStyleTag({ content: process.env.CSS });
  await page.evaluate(async (selector) => {
    for (const card of document.querySelectorAll(selector)) {
      card.scrollIntoView({ block: "center", behavior: "instant" });
      const image = card.querySelector("img");
      for (let i = 0; i < 50 && !(image.complete && image.naturalWidth); i++) await new Promise((r) => setTimeout(r, 100));
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }, CARDS);
  await page.waitForTimeout(400);
  const lang = url === "/" ? "fr" : "en";
  const grid = 'section[aria-labelledby="rayons-titre"] ul';
  const clip = (selector) => page.locator(selector).first().evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { x: 0, y: r.top + scrollY, width: innerWidth, height: r.height };
  });
  if (SHOTS && dpr === 1) {
    await page.screenshot({ path: `${SHOTS}/accueil-${lang}-${width}.jpg`, type: "jpeg", quality: 85 });
    await page.addStyleTag({ content: "header, .fixed { visibility: hidden !important; }" });
    await page.screenshot({ path: `${SHOTS}/rayons-${lang}-${width}.jpg`, type: "jpeg", quality: 85, fullPage: true, clip: await clip(grid) });
  }
  await page.addStyleTag({
    content: `header, .fixed { visibility: hidden !important; }
      ${TILES} *, ${CARDS} h3, ${CARDS} svg { color: var(--essai) !important; transition: none !important; }
      ${TILES} .eyebrow::before { opacity: 0 !important; }`,
  });
  await page.waitForTimeout(600);
  const areas = await page.evaluate(([tiles, cards]) => {
    const box = (r) => ({ x: r.left, y: r.top + scrollY, w: r.width, h: r.height });
    // La carte rogne ce qui dépasse (flèche de « Household cleaning » à 320 px).
    const inside = (r, f) => { const x = Math.max(r.x, f.x), y = Math.max(r.y, f.y); return { x, y, w: Math.min(r.x + r.w, f.x + f.w) - x, h: Math.min(r.y + r.h, f.y + f.h) - y }; };
    const lines = (e) => {
      const range = document.createRange();
      range.selectNodeContents(e);
      return [...range.getClientRects()].map(box);
    };
    return [...document.querySelectorAll(tiles), ...document.querySelectorAll(cards)].flatMap((link) => {
      const frame = link.getBoundingClientRect();
      const texts = [...link.querySelectorAll("h3, span")].filter((e) => e.children.length === 0 && e.textContent.trim());
      return [
        ...texts.map((e) => ({ name: e.textContent, rects: lines(e) })),
        { name: `flèche ${texts.at(-1).textContent}`, rects: [box(link.querySelector("svg:last-of-type").getBoundingClientRect())] },
      ].map((a) => ({ ...a, rects: a.rects.map((r) => inside(r, box(frame))), tile: link.matches(tiles), top: (Math.min(...a.rects.map((r) => r.y)) - scrollY - frame.top) / frame.height, height: frame.height }));
    });
  }, [TILES, CARDS]);
  const bottom = Math.ceil(Math.max(...areas.flatMap((a) => a.rects.map((r) => r.y + r.h)))) + 2;
  const render = async (color) => {
    await page.evaluate((c) => document.documentElement.style.setProperty("--essai", c), color);
    await page.waitForTimeout(150);
    const shot = await page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width, height: bottom } });
    return sharp(shot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  };
  const { data, info } = await render("transparent");
  const { data: white } = await render("#fff");
  const { data: black } = await render("#000");
  for (const area of areas) {
    let low = Infinity;
    for (const r of area.rects)
      for (let y = Math.floor(r.y * dpr); y < Math.ceil((r.y + r.h) * dpr); y++)
        for (let x = Math.floor(r.x * dpr); x < Math.ceil((r.x + r.w) * dpr); x++) {
          const p = (y * info.width + x) * 3;
          if (!area.tile && white[p] - black[p] < 60) continue;
          low = Math.min(low, 1.05 / (luminance(data[p], data[p + 1], data[p + 2]) + 0.05));
        }
    results.push({ url, width, dpr, low, ...area });
  }
  await context.close();
}
await Promise.all(Array.from({ length: 4 }, async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await measure(job); }));
await browser.close();

for (const [title, tile] of [["blocs du haut", true], ["cartes des rayons", false]]) {
  const group = results.filter((r) => r.tile === tile);
  console.log(`${title} : ${group.length} mesures, pire ${Math.min(...group.map((r) => r.low)).toFixed(2)}:1`);
  if (process.env.DETAIL && tile) for (const r of group.filter((x) => x.dpr === 1)) console.log(`   ${r.url} ${r.width} ${r.name} : ${r.low.toFixed(2)} ; haut du texte à ${(r.top * 100).toFixed(0)} % de ${r.height} px`);
}
const failures = [...results.filter((r) => !(r.low >= 4.5)).map((r) => `${r.url} à ${r.width} px (densité ${r.dpr}), « ${r.name} » : ${r.low.toFixed(2)}:1, haut du texte à ${(r.top * 100).toFixed(0)} %`), ...new Set(problems)];
if (!results.length) failures.push("aucune mesure");
console.log(failures.length ? failures.join("\n") : "Aucun écart, console vide.");
process.exit(failures.length ? 1 : 0);
