// Captures avant / après de la session 14, en Chromium, FR et EN : accueil, /sourcing, /entreprises, page MDD, page One Shot,
// confidentialité et mentions légales, à 390 et 1440 px (pleine page, JPEG) ; accueil à 360 × 640, 390 × 844 et
// 430 × 932 (premier écran seul).
//
// Usage : PLAYWRIGHT=~/outils-doc/node_modules node tests/e2e/captures-session-14.mjs [URL de base] [avant|apres]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const DIR = `docs/captures/session-14/${process.argv[3] ?? "apres"}`;
mkdirSync(DIR, { recursive: true });

const PAGES = {
  accueil: ["/", "/en"],
  sourcing: ["/sourcing", "/en/sourcing"],
  entreprises: ["/entreprises", "/en/business"],
  mdd: ["/sourcing/mdd", "/en/sourcing/private-labels"],
  "one-shot": ["/sourcing/one-shot", "/en/sourcing/one-shot"],
  confidentialite: ["/confidentialite", "/en/privacy"],
  "mentions-legales": ["/mentions-legales", "/en/legal-notice"],
};

const browser = await chromium.launch();
async function open(url, viewport) {
  const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(BASE + url, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  return { context, page };
}

for (const [name, urls] of Object.entries(PAGES)) {
  for (const [index, url] of urls.entries()) {
    const lang = index ? "en" : "fr";
    for (const [width, height] of [[390, 844], [1440, 900]]) {
      const { context, page } = await open(url, { width, height });
      // Images différées : parcourir la page avant la capture.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((resolve) => setTimeout(resolve, 60));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${DIR}/${name}-${lang}-${width}.jpg`, type: "jpeg", quality: 60, fullPage: true });
      await context.close();
    }
  }
}
for (const [index, url] of PAGES.accueil.entries()) {
  for (const [width, height] of [[360, 640], [390, 844], [430, 932]]) {
    const { context, page } = await open(url, { width, height });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${DIR}/accueil-${index ? "en" : "fr"}-ecran-${width}x${height}.jpg`, type: "jpeg", quality: 75 });
    await context.close();
  }
}
await browser.close();
console.log(`Captures dans ${DIR}`);
