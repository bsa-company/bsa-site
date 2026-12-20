// Captures de la session 12 (pages nouvelles et modifiées), FR et EN, 1440 et 375 px, pleine page, JPEG :
// docs/captures/session-12/<dossier>/<page>-<langue>-<largeur>.jpg. Ma sélection est capturée avec 3 objets.
//
// Usage : PLAYWRIGHT=~/outils-doc/node_modules node tests/e2e/captures-session-12.mjs [URL de base] [dossier] [pages…]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");

const BASE = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const DIR = `docs/captures/session-12/${process.argv[3] ?? "pages"}`;
mkdirSync(DIR, { recursive: true });
const ALL = {
  accueil: ["/", "/en"],
  sourcing: ["/sourcing", "/en/sourcing"],
  entreprises: ["/entreprises", "/en/business"],
  goodies: ["/entreprises/goodies", "/en/business/promotional-products"],
  catalogue: ["/entreprises/catalogue", "/en/business/catalogue"],
  "ma-selection": ["/entreprises/ma-selection", "/en/business/my-selection"],
  "sur-mesure": ["/entreprises/sur-mesure", "/en/business/custom-made"],
  "kits-d-accueil": ["/entreprises/kits-d-accueil", "/en/business/welcome-kits"],
  "seminaires-et-evenements": ["/entreprises/seminaires-et-evenements", "/en/business/seminars-and-events"],
  "salons-professionnels": ["/entreprises/salons-professionnels", "/en/business/trade-shows"],
  "cadeaux-de-fin-d-annee": ["/entreprises/cadeaux-de-fin-d-annee", "/en/business/end-of-year-gifts"],
  "cadeaux-d-affaires": ["/entreprises/cadeaux-d-affaires", "/en/business/corporate-gifts"],
  "catalogue-a-vos-couleurs": ["/entreprises/catalogue-a-vos-couleurs", "/en/business/catalogue-in-your-colours"],
  "mon-espace": ["/entreprises/mon-espace", "/en/business/client-area"],
  guides: ["/guides", "/en/guides"],
  "guide-urssaf": ["/guides/plafond-urssaf-cadeaux-salaries", "/en/guides/urssaf-limit-employee-gifts"],
  "guide-tva": ["/guides/tva-cadeaux-d-affaires", "/en/guides/vat-on-corporate-gifts"],
  "guide-bat": ["/guides/bon-a-tirer-bat", "/en/guides/print-proof-bat"],
  fournitures: ["/entreprises/fournitures", "/en/business/office-supplies"],
  confidentialite: ["/confidentialite", "/en/privacy"],
  famille: ["/entreprises/catalogue/sacs-et-textile", "/en/business/catalogue/sacs-et-textile"],
  fiche: ["/entreprises/catalogue/au-quotidien/mug-blanc", "/en/business/catalogue/au-quotidien/mug-blanc"],
};
const wanted = process.argv.slice(4);
const pages = Object.entries(ALL).filter(([name]) => (wanted.length ? wanted.includes(name) : !["famille", "fiche"].includes(name)));
const SELECTION = {
  items: [
    { ref: "BSA-G-001", slug: "mug-blanc", family: "au-quotidien", name: "Mug blanc", nameEn: "White mug", photo160: null, qty: 200 },
    { ref: "BSA-G-007", slug: "tote-bag-ecru", family: "sacs-et-textile", name: "Tote bag écru", nameEn: null, photo160: null, qty: null },
    { ref: "BSA-G-006", slug: "sweat-a-capuche-noir", family: "sacs-et-textile", name: "Sweat à capuche noir", nameEn: null, photo160: null, qty: 50 },
  ],
  updatedAt: "2026-12-18T12:00:00.000Z",
};

const browser = await chromium.launch();
for (const width of [1440, 375]) {
  const context = await browser.newContext({ viewport: { width, height: width === 1440 ? 900 : 812 }, reducedMotion: "reduce" });
  await context.addInitScript((selection) => {
    if (location.pathname.includes("selection")) localStorage.setItem("bsa:selection:v1", JSON.stringify(selection));
  }, SELECTION);
  const page = await context.newPage();
  for (const [name, urls] of pages) {
    for (const [index, url] of urls.entries()) {
      await page.goto(`${BASE}${url}`, { waitUntil: "load" });
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
      // Images différées : défilement jusqu'en bas puis retour en haut.
      await page.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((resolve) => setTimeout(resolve, 60));
        }
        window.scrollTo(0, 0);
      });
      await page.waitForTimeout(800);
      // Éléments fixes (barre de devis mobile, bulle WhatsApp) : masqués, sinon la capture pleine page les montre au milieu.
      await page.addStyleTag({ content: 'div.fixed.bottom-0[data-theme="blanc"], a.fixed[href^="https://wa.me"] { visibility: hidden !important; }' });
      const file = `${DIR}/${name}-${index ? "en" : "fr"}-${width}.jpg`;
      await page.screenshot({ path: file, fullPage: true, type: "jpeg", quality: 55 });
      console.log(file);
    }
  }
  await context.close();
}
await browser.close();
