// Contrôle des textes et du logo sur toutes les URL du sitemap (session 9), FR et EN.
// - HTML brut (fetch) : zéro « produisons », « pays de production », « Where we produce », « Production en France »,
//   « dans toute l'Europe », « across Europe » (session 10), « TODO » ; aucune
//   référence à l'ancien logo (logo-bsa*, android-chrome*, brands/mono) ; « Chine », « China », « Vietnam » seulement
//   sur l'accueil et /sourcing (FR et EN) ;
// - texte affiché (Playwright, Chromium) des pages qui ont la section réseau : « Chine » / « China » / « Vietnam »
//   seulement dans #reseau ;
// - en-tête de l'accueil : favicon (icon.svg, favicon.ico, apple-icon.png), image de partage, logo du JSON-LD.
//
// Usage : PLAYWRIGHT=~/outils-doc/node_modules node tests/e2e/controle-textes.mjs [URL de base]
// URL par défaut : https://www.bsa-company.com (les URL du sitemap sont réécrites sur l'URL de base).
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");

const BASE = (process.argv[2] ?? "https://www.bsa-company.com").replace(/\/$/, "");
const OFFICIAL = "https://www.bsa-company.com";

const FORBIDDEN = [
  /produisons/i,
  /pays de production/i,
  /where we produce/i,
  /Production en France/i,
  /dans toute l(?:'|&#x27;|’)Europe/i,
  /across Europe/i,
  /TODO/,
  /logo-bsa/,
  /android-chrome/,
  /brands\/mono/,
];
const ASIA = /Chine|China|Vietnam/;
const NETWORK_PAGES = new Set(["/", "/en", "/sourcing", "/en/sourcing"]);

const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(OFFICIAL, "") || "/");
const failures = [];
const fail = (message) => failures.push(message);

for (const p of paths) {
  const response = await fetch(BASE + p);
  if (response.status !== 200) fail(`${p} : HTTP ${response.status}`);
  const html = await response.text();
  for (const pattern of FORBIDDEN) {
    const match = html.match(pattern);
    if (match) fail(`${p} : « ${match[0]} » dans le HTML`);
  }
  if (!NETWORK_PAGES.has(p) && ASIA.test(html)) fail(`${p} : « ${html.match(ASIA)[0]} » hors de la section réseau`);
  if (NETWORK_PAGES.has(p) && !ASIA.test(html)) fail(`${p} : section réseau sans « Chine » / « China »`);
}

// Texte affiché des pages avec la section réseau
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
for (const p of NETWORK_PAGES) {
  await page.goto(BASE + p, { waitUntil: "networkidle" });
  const outside = await page.evaluate(() => {
    const clone = document.body.cloneNode(true);
    clone.querySelector("#reseau")?.remove();
    clone.querySelectorAll("script, style").forEach((el) => el.remove());
    return clone.textContent;
  });
  const inside = await page.locator("#reseau").textContent();
  if (ASIA.test(outside)) fail(`${p} : « ${outside.match(ASIA)[0]} » affiché hors de #reseau`);
  if (!/Chine|China/.test(inside) || !/Vietnam/.test(inside)) fail(`${p} : #reseau sans Chine / Vietnam`);
}

// En-tête de l'accueil : icônes, image de partage, logo du JSON-LD
await page.goto(BASE + "/", { waitUntil: "networkidle" });
const head = await page.evaluate(() => ({
  icons: [...document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]')].map((l) => l.getAttribute("href")),
  og: document.querySelector('meta[property="og:image"]')?.getAttribute("content"),
  jsonld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join(""),
  logo: document.querySelector("header img")?.getAttribute("src"),
  footerLogo: document.querySelector("footer img")?.getAttribute("src"),
}));
await browser.close();

const expectIcon = (needle) => {
  if (!head.icons.some((href) => href?.includes(needle))) fail(`accueil : pas de lien vers ${needle} (${head.icons.join(", ")})`);
};
expectIcon("/icon.svg");
expectIcon("/favicon.ico");
expectIcon("/apple-icon.png");
if (!head.og?.endsWith("/og-image.png")) fail(`accueil : og:image = ${head.og}`);
if (!head.jsonld.includes('"logo":"https://www.bsa-company.com/brand/bsa-company-couleur.png"')) fail("accueil : logo du JSON-LD");
if (head.logo !== "/brand/bsa-company-noir-petit.svg") fail(`en-tête : logo ${head.logo}`);
if (head.footerLogo !== "/brand/bsa-company-blanc-petit.svg") fail(`pied de page : logo ${head.footerLogo}`);

for (const file of ["/icon.svg", "/favicon.ico", "/apple-icon.png", "/icone-192.png", "/icone-512.png", "/og-image.png", "/brand/bsa-company-couleur.png", "/brand/bsa-company-noir-petit.svg", "/brand/bsa-company-blanc-petit.svg", "/images/carte-reseau.svg", "/manifest.webmanifest"]) {
  const response = await fetch(BASE + file);
  if (response.status !== 200) fail(`${file} : HTTP ${response.status}`);
}
for (const file of ["/brand/logo-bsa-noir.svg", "/android-chrome-512x512.png", "/images/carte-europe.svg", "/brands/mono/lu.svg"]) {
  const response = await fetch(BASE + file);
  if (response.status === 200) fail(`${file} : encore servi`);
}

console.log(`${paths.length} URL du sitemap contrôlées sur ${BASE}.`);
console.log(failures.length ? failures.join("\n") : "Aucun écart.");
process.exit(failures.length ? 1 : 0);
