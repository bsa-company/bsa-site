// Marge de 2 jambages autour du logo BSA Company (session 9), en-tête et pied de page de l'accueil, Chromium de 375 à
// 1440 px (en-tête normal et condensé) et WebKit « iPhone 15 ».
//
// Usage (Playwright n'est pas une dépendance du projet) :
//   PLAYWRIGHT=~/outils-doc/node_modules node tests/e2e/marge-logo.mjs [URL de base]
// URL par défaut : https://www.bsa-company.com.
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium, webkit, devices } = require("playwright");

// Marge de 2 jambages autour du logo (fût du B : 20,4 unités ; viewBox 273,41 × 159,39 ; glyphes de x 10,82 à 269,72,
// y −2,04 à 144,89) : distance entre la boîte des glyphes et l'élément visible le plus proche (bords du bloc compris).
const VB = { x: 3.57, y: -7.25, w: 273.41, h: 159.39 }, G = { x0: 10.82, x1: 269.72, y0: -2.04, y1: 144.89 }, STEM = 20.4;
const base = process.argv[2] ?? "https://www.bsa-company.com";
const runs = [
  ["chromium", chromium, { viewport: { width: 1440, height: 900 } }, false],
  ["chromium", chromium, { viewport: { width: 1440, height: 900 } }, true],
  ["chromium", chromium, { viewport: { width: 1024, height: 800 } }, false],
  ["chromium", chromium, { viewport: { width: 768, height: 900 } }, false],
  ["chromium", chromium, { viewport: { width: 390, height: 844 } }, false],
  ["chromium", chromium, { viewport: { width: 375, height: 700 } }, false],
  ["webkit", webkit, { ...devices["iPhone 15"] }, false],
];
for (const [name, engine, ctxOpt, condensed] of runs) {
  const br = await engine.launch(); const page = await br.newPage(ctxOpt);
  await page.goto(base + "/", { waitUntil: "networkidle" });
  if (condensed) { await page.mouse.wheel(0, 600); await page.waitForTimeout(800); }
  for (const zone of ["header", "footer"]) {
    if (zone === "footer") { await page.locator("footer").scrollIntoViewIfNeeded(); await page.waitForTimeout(300); }
    const r = await page.evaluate(({ zone, VB, G, STEM }) => {
      const img = document.querySelector(`${zone} img[src*="/brand/"]`); const b = img.getBoundingClientRect();
      const s = b.height / VB.h;
      const glyph = { l: b.left + (G.x0 - VB.x) * s, r: b.left + (G.x1 - VB.x) * s, t: b.top + (G.y0 - VB.y) * s, b: b.top + (G.y1 - VB.y) * s };
      const need = 2 * STEM * s;
      const block = zone === "header" ? document.querySelector("header") : document.querySelector("footer");
      const bb = block.getBoundingClientRect();
      let min = Math.min(glyph.t - bb.top, bb.bottom - glyph.b), what = "bord du bloc";
      const link = img.closest("a");
      for (const el of block.querySelectorAll("svg, p, span, button, a, input, li")) {
        if (el === link || link.contains(el) || el.contains(img)) continue;
        const e = el.getBoundingClientRect(); const cs = getComputedStyle(el);
        if (!e.width || !e.height || cs.visibility === "hidden" || cs.display === "none") continue;
        if (e.bottom < 0 || e.top > innerHeight) continue;
        const dx = Math.max(e.left - glyph.r, glyph.l - e.right, 0), dy = Math.max(e.top - glyph.b, glyph.t - e.bottom, 0);
        const d = Math.max(dx, dy);
        if (d < min) { min = d; what = el.tagName.toLowerCase() + (el.getAttribute("aria-label") ? ` « ${el.getAttribute("aria-label")} »` : (el.textContent || "").trim().slice(0, 20) ? ` « ${(el.textContent || "").trim().slice(0, 20)} »` : ""); }
      }
      return { h: +b.height.toFixed(1), w: +b.width.toFixed(1), need: +need.toFixed(1), min: +min.toFixed(1), what, src: img.getAttribute("src") };
    }, { zone, VB, G, STEM });
    console.log(`${name} ${ctxOpt.viewport?.width ?? "iPhone 15"}${condensed ? " condensé" : ""} ${zone} : logo ${r.h} px de haut (${r.w} de large), marge requise ${r.need} px, marge réelle ${r.min} px (${r.what}) ${r.min >= r.need ? "OK" : "INSUFFISANTE"}`);
  }
  await br.close();
}
