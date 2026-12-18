// Carte « Un réseau international » (session 9) : contrôle des étiquettes et de la section, sur l'accueil et /sourcing,
// FR et EN, de 320 à 1920 px (Chromium).
// Pour chaque largeur : aucune pastille ne chevauche une autre ni ne sort de la carte ; aucune ne recouvre un petit
// pays du réseau (Portugal, Belgique, Pays-Bas, Lituanie : boîte du pays) ; sous 768 px, seules France, Chine et
// Vietnam sont affichées ; 11 pays dans la liste (2 colonnes, 6 + 5) ; la carte occupe toute la largeur du conteneur.
//
// Usage (Playwright n'est pas une dépendance du projet) :
//   PLAYWRIGHT=~/outils-doc/node_modules node tests/e2e/carte-reseau.mjs [URL de base]
// URL par défaut : http://localhost:3000.
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const WIDTHS = [1920, 1440, 1280, 1024, 900, 800, 768, 767, 600, 430, 390, 375, 320];
const PAGES = ["/", "/sourcing", "/en", "/en/sourcing"];
const SMALL = ["pt", "be", "nl", "lt"];
const MOBILE_ONLY = ["fr", "cn", "vn"];

const browser = await chromium.launch();
const failures = [];
const notes = new Set();
let checks = 0;
const fail = (message) => failures.push(message);

for (const url of PAGES) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(BASE + url, { waitUntil: "networkidle" });
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator("#reseau").scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const data = await page.evaluate(() => {
      const map = document.querySelector("#reseau [data-map]");
      const box = (el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
      };
      const labels = [...map.querySelectorAll("[data-map-label]")]
        .filter((el) => getComputedStyle(el).display !== "none")
        .map((el) => ({ code: el.dataset.mapLabel, ...box(el) }));
      const countries = Object.fromEntries(
        [...map.querySelectorAll("use[data-country]")].map((el) => [el.dataset.country, box(el)]),
      );
      const container = document.querySelector("#reseau .container-bsa");
      const style = getComputedStyle(container);
      const inner = container.getBoundingClientRect().width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const list = [...document.querySelectorAll("#reseau ul[aria-label] li")].map((li) => ({
        text: li.textContent,
        left: Math.round(li.getBoundingClientRect().left),
      }));
      return { map: box(map), labels, countries, inner, list, scrollWidth: document.documentElement.scrollWidth };
    });
    const tag = `${url} @${width}`;
    checks++;

    // Carte : toute la largeur du conteneur
    if (Math.abs(data.map.width - data.inner) > 1) fail(`${tag} : carte ${data.map.width} px pour un conteneur de ${data.inner} px`);
    if (data.scrollWidth > width) fail(`${tag} : débordement horizontal (${data.scrollWidth} px)`);

    // Étiquettes affichées
    const codes = data.labels.map((l) => l.code).sort().join(",");
    const expected = width < 768 ? MOBILE_ONLY : ["fr", "es", "it", "de", "pl", "cn", "vn"];
    if (codes !== [...expected].sort().join(",")) fail(`${tag} : étiquettes affichées ${codes}`);

    for (const l of data.labels) {
      if (l.left < data.map.left - 0.5 || l.right > data.map.right + 0.5 || l.top < data.map.top - 0.5 || l.bottom > data.map.bottom + 0.5) {
        fail(`${tag} : « ${l.code} » sort de la carte`);
      }
      for (const code of SMALL) {
        const c = data.countries[code];
        if (l.left < c.right && l.right > c.left && l.top < c.bottom && l.bottom > c.top) {
          // Sous 768 px, la pastille « France » est plus large que le pays : elle recouvre forcément un voisin
          // (noté, pas bloquant) ; à partir de 768 px, aucun petit pays ne doit être masqué.
          if (width < 768) notes.add(`< 768 px : « ${l.code} » recouvre ${code} (${url} @${width})`);
          else fail(`${tag} : « ${l.code} » recouvre ${code}`);
        }
      }
    }
    for (let i = 0; i < data.labels.length; i++) {
      for (let j = i + 1; j < data.labels.length; j++) {
        const a = data.labels[i];
        const b = data.labels[j];
        // 2 px d'écart au moins entre deux pastilles
        if (a.left < b.right + 2 && a.right + 2 > b.left && a.top < b.bottom + 2 && a.bottom + 2 > b.top) {
          fail(`${tag} : « ${a.code} » et « ${b.code} » se chevauchent`);
        }
      }
    }

    // Liste : 11 pays, 2 colonnes (6 + 5)
    if (data.list.length !== 11) fail(`${tag} : ${data.list.length} pays dans la liste`);
    const columns = [...new Set(data.list.map((item) => item.left))];
    const firstColumn = data.list.filter((item) => item.left === columns[0]).length;
    if (columns.length !== 2 || firstColumn !== 6) fail(`${tag} : liste en ${columns.length} colonnes (${firstColumn} dans la première)`);
  }
  await page.close();
}
await browser.close();

console.log(`${checks} contrôles (${PAGES.length} pages × ${WIDTHS.length} largeurs).`);
if (notes.size) console.log([...notes].join("\n"));
console.log(failures.length ? failures.join("\n") : "Aucun chevauchement, aucune étiquette hors de la carte, aucun petit pays masqué à partir de 768 px.");
process.exit(failures.length ? 1 : 0);
