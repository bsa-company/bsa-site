// Logo violet plein #4324A0 de l'en-tête (session 12) : couleur rendue, netteté en Chromium et WebKit « iPhone 15 »
// (DPR 3), captures agrandies du logo dans docs/captures/session-12/logo/. Le pied de page garde le logo blanc.
//
// Usage : PLAYWRIGHT=~/outils-doc/node_modules node tests/e2e/logo-violet.mjs [URL de base]
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium, webkit, devices } = require("playwright");
const sharp = require(path.resolve("node_modules/sharp"));

const BASE = process.argv[2] ?? "https://www.bsa-company.com";
const OUT = "docs/captures/session-12/logo";
const failures = [];
const runs = [
  ["chromium-1440", chromium, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 }],
  ["chromium-375", chromium, { viewport: { width: 375, height: 800 }, deviceScaleFactor: 3 }],
  ["webkit-iphone15", webkit, { ...devices["iPhone 15"] }],
];
for (const [name, engine, options] of runs) {
  const browser = await engine.launch();
  const page = await browser.newPage(options);
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const info = await page.evaluate(() => {
    const header = document.querySelector('header img[src*="/brand/"]');
    const footer = document.querySelector('footer img[src*="/brand/"]');
    const b = header.getBoundingClientRect();
    return { src: header.getAttribute("src"), footer: footer?.getAttribute("src"), box: { x: b.x, y: b.y, width: b.width, height: b.height }, filter: getComputedStyle(header).filter };
  });
  const shot = await page.screenshot({ clip: { x: info.box.x - 4, y: info.box.y - 4, width: info.box.width + 8, height: info.box.height + 8 } });
  await sharp(shot).toFile(`${OUT}/en-tete-${name}.png`);
  // Couleur : pixels les plus saturés du logo ≈ #4324A0 ; netteté : part de pixels de bord nets (transition courte).
  const { data, info: meta } = await sharp(shot).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let best = null;
  let dark = 0;
  for (let i = 0; i < data.length; i += 3) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const distance = Math.hypot(r - 0x43, g - 0x24, b - 0xa0);
    if (!best || distance < best.distance) best = { r, g, b, distance };
    if (distance < 12) dark += 1;
  }
  // Largeur de la transition fond → logo sur une ligne au milieu du « B » : nombre de pixels intermédiaires.
  const y = Math.round(meta.height * 0.35);
  let intermediate = 0;
  for (let x = 0; x < meta.width; x += 1) {
    const i = (y * meta.width + x) * 3;
    const d = Math.hypot(data[i] - 0x43, data[i + 1] - 0x24, data[i + 2] - 0xa0);
    if (d > 20 && d < 150) intermediate += 1;
  }
  const ok = info.src === "/brand/bsa-company-violet-petit.svg" && info.footer === "/brand/bsa-company-blanc-petit.svg" && best.distance < 6 && info.filter === "none";
  console.log(
    `${name} : ${info.src}, ${info.box.height.toFixed(1)} px de haut, pixel le plus proche de #4324A0 : rgb(${best.r}, ${best.g}, ${best.b}) (écart ${best.distance.toFixed(1)}), ${dark} pixels au violet exact, ${intermediate} pixels de transition sur une ligne, filtre CSS : ${info.filter} ${ok ? "OK" : "ÉCART"}`,
  );
  if (!ok) failures.push(name);
  await browser.close();
}
process.exit(failures.length ? 1 : 0);
