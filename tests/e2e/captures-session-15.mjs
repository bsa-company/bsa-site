// Captures avant / après de la session 15 (rayon Jouets), Chromium, FR et EN, à 390, 768 et 1440 px (pleine page, JPEG) :
// accueil, /sourcing, page Entretien, page MDD et, une fois en place, page Jouets.
//
// Usage : PLAYWRIGHT=~/outils-doc/node_modules node tests/e2e/captures-session-15.mjs [URL de base] [avant|apres]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const STEP = process.argv[3] ?? "apres";
const DIR = `docs/captures/session-15/${STEP}`;
mkdirSync(DIR, { recursive: true });

const PAGES = {
  accueil: ["/", "/en"],
  sourcing: ["/sourcing", "/en/sourcing"],
  entretien: ["/sourcing/entretien", "/en/sourcing/household-cleaning"],
  mdd: ["/sourcing/mdd", "/en/sourcing/private-labels"],
  ...(STEP === "avant" ? {} : { jouets: ["/sourcing/jouets", "/en/sourcing/toys"] }),
};
const jobs = Object.entries(PAGES).flatMap(([name, urls]) =>
  urls.flatMap((url, index) => [390, 768, 1440].map((width) => ({ name, url, lang: index ? "en" : "fr", width }))),
);
const total = jobs.length;
const browser = await chromium.launch();
/** 4 pages à la fois. */
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      const context = await browser.newContext({ viewport: { width: job.width, height: 900 }, reducedMotion: "reduce" });
      const page = await context.newPage();
      await page.goto(BASE + job.url, { waitUntil: "load" });
      // Images différées : parcourir la page avant la capture.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((resolve) => setTimeout(resolve, 60));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${DIR}/${job.name}-${job.lang}-${job.width}.jpg`, fullPage: true, type: "jpeg", quality: 70 });
      await context.close();
    }
  }),
);
await browser.close();
console.log(`${total} captures dans ${DIR}`);
