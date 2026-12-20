// Captures de la section « Un réseau international » (session 13) : accueil FR et EN, Chromium à 375, 768, 1024,
// 1440 et 1920 px, et WebKit « iPhone 15 » ; capture de la section seule, JPEG :
// docs/captures/session-13/<dossier>/reseau-<moteur>-<langue>-<largeur>.jpg.
//
// Usage : PLAYWRIGHT=~/outils-doc/node_modules node tests/e2e/captures-reseau.mjs [URL de base] [dossier]
// (dossier : « avant » ou « apres », ou un chemin absolu ; par défaut http://localhost:3000 et « apres »).
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium, webkit, devices } = require("playwright");

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const FOLDER = process.argv[3] ?? "apres";
const DIR = path.isAbsolute(FOLDER) ? FOLDER : `docs/captures/session-13/${FOLDER}`;
mkdirSync(DIR, { recursive: true });

const RUNS = [
  ...[375, 768, 1024, 1440, 1920].map((width) => ["chromium", chromium, { viewport: { width, height: 900 } }, String(width)]),
  ["webkit", webkit, { ...devices["iPhone 15"] }, "iphone15"],
];

for (const [engine, type, options, size] of RUNS) {
  const browser = await type.launch();
  // Moins d'animations : les pays sont noirs tout de suite (même rendu qu'après l'apparition).
  const context = await browser.newContext({ ...options, reducedMotion: "reduce" });
  const page = await context.newPage();
  for (const [lang, url] of [["fr", "/"], ["en", "/en"]]) {
    await page.goto(`${BASE}${url}`, { waitUntil: "load" });
    await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
    const section = page.locator("#reseau");
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    // Éléments fixes (en-tête, barre de devis mobile, bulle WhatsApp) : masqués, sinon ils couvrent la section.
    await page.addStyleTag({
      content:
        'header, div.fixed.bottom-0[data-theme="blanc"], a.fixed[href^="https://wa.me"] { visibility: hidden !important; }',
    });
    const file = `${DIR}/reseau-${engine}-${lang}-${size}.jpg`;
    await section.screenshot({ path: file, type: "jpeg", quality: 70 });
    console.log(file);
  }
  await browser.close();
}
