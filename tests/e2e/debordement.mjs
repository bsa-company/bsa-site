// Débordement horizontal (session 14 bis) : scrollWidth = largeur d'écran sur toutes les URL du sitemap, FR et EN, en 320,
// 360, 375, 390 et 430 px. En cas d'écart, les éléments les plus profonds qui dépassent sont affichés.
//
// Usage : PLAYWRIGHT=~/outils-doc/node_modules node tests/e2e/debordement.mjs [URL de base]
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");
const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");

const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const browser = await chromium.launch();
const failures = [];
let checks = 0;
for (const url of paths) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && failures.push(`${url} : console ${m.text()}`));
  page.on("pageerror", (e) => failures.push(`${url} : ${e.message}`));
  await page.goto(BASE + url, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  for (const width of [320, 360, 375, 390, 430]) {
    await page.setViewportSize({ width, height: 844 });
    await page.waitForTimeout(150);
    const { scroll, wide } = await page.evaluate((limit) => {
      const over = [...document.querySelectorAll("main *, footer *")].filter((e) => e.getBoundingClientRect().right > limit + 0.5);
      return {
        scroll: document.documentElement.scrollWidth,
        wide: over.filter((e) => !over.some((o) => o !== e && e.contains(o))).slice(0, 4)
          .map((e) => `${e.tagName}[${e.getAttribute("name") ?? ""}] « ${e.textContent.slice(0, 50)} » ${Math.round(e.getBoundingClientRect().right)}`),
      };
    }, width);
    checks += 1;
    if (scroll !== width) failures.push(`${url} à ${width} px : scrollWidth ${scroll} ; ${wide.join(" | ")}`);
  }
  await page.close();
}
await browser.close();
console.log(`${checks} contrôles (${paths.length} URL × 5 largeurs) sur ${BASE}.`);
console.log(failures.length ? failures.join("\n") : "Aucun écart.");
process.exit(failures.length ? 1 : 0);
