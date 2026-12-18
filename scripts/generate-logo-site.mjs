#!/usr/bin/env node
// Fichiers du logo servis par le site (session 9), à partir des sources de brand/bsa-company-2026/ (jamais modifiées) :
//   1. public/brand/*.svg   : versions SVG utilisées par le site, optimisées par SVGO SANS toucher aux tracés
//                             (convertPathData, mergePaths, convertShapeToPath… désactivés) ;
//   2. public/brand/bsa-company-couleur.png : logo couleur pour le JSON-LD Organization (Google), 1 200 px de large,
//                             fond transparent remplacé par du blanc ;
//   3. public/og-image.png  : image de partage 1 200 × 630 : logo blanc de 260 px de haut, centré, sur #0A0A0A,
//                             une ligne de texte dessous (IBM Plex Sans, #A3A3A3).
// Les versions noires « petite taille » et « BSA seul » (bsa-company-noir-petit.svg, bsa-seul-noir.svg, session 9) et
// violettes (bsa-company-violet-petit.svg, bsa-seul-violet.svg, session 12) sont dans brand/bsa-company-2026/svg/ :
// copies des versions couleur dont seul le remplissage change (dégradé → #0A0A0A ou #4324A0, tracés identiques).
// Depuis la session 12 (décision de Raphy), le logo est VIOLET PLEIN #4324A0 sur fond clair, BLANC sur fond sombre.
//
// Outils (hors dépendances du projet, comme pour la documentation PDF) : playwright, svgo et la police IBM Plex Sans,
// dans le dossier désigné par DOC_TOOLS ; sharp vient de Next.
//
//   npm i --prefix ~/outils-doc playwright svgo @fontsource/ibm-plex-sans && npx --prefix ~/outils-doc playwright install chromium
//   DOC_TOOLS=~/outils-doc node scripts/generate-logo-site.mjs          (tout)
//   DOC_TOOLS=~/outils-doc node scripts/generate-logo-site.mjs --svg    (étape 1 seulement : SVG servis)
import { readFileSync, writeFileSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import sharp from "sharp";

const ROOT = new URL("..", import.meta.url).pathname;
const SOURCES = join(ROOT, "brand/bsa-company-2026");
const TOOLS = process.env.DOC_TOOLS;
if (!TOOLS) {
  console.error("DOC_TOOLS manquant : dossier contenant node_modules/playwright, svgo et @fontsource/ibm-plex-sans (voir l'en-tête).");
  process.exit(1);
}
const toolsRequire = createRequire(join(TOOLS, "package.json"));
const { optimize } = toolsRequire("svgo");
const { chromium } = toolsRequire("playwright");

const size = (file) => `${(statSync(file).size / 1024).toFixed(1)} Ko`;

/* ---------- 1. SVG servis ---------- */

/** Versions utilisées par le site : en-tête (fond clair, violet plein depuis la session 12), pied de page (fond sombre). */
const SERVED = ["bsa-company-violet-petit", "bsa-company-blanc-petit"];
const SVG_ONLY = process.argv.includes("--svg");

const svgoConfig = {
  multipass: false,
  plugins: [
    {
      name: "preset-default",
      params: {
        overrides: {
          // Les tracés restent ceux du fichier d'origine : aucune réécriture des chemins ni des formes.
          convertPathData: false,
          mergePaths: false,
          convertShapeToPath: false,
          convertTransform: false,
          // Coordonnées (viewBox, découpes) gardées telles quelles.
          cleanupNumericValues: false,
        },
      },
    },
  ],
};

for (const name of SERVED) {
  const source = readFileSync(join(SOURCES, "svg", `${name}.svg`), "utf8");
  const { data } = optimize(source, svgoConfig);
  const target = join(ROOT, "public/brand", `${name}.svg`);
  writeFileSync(target, data + "\n");
  // Contrôle : les tracés (attributs d) sont identiques à ceux de la source.
  const paths = (svg) => [...svg.matchAll(/ d="([^"]*)"/g)].map((m) => m[1]).join("|");
  if (paths(source) !== paths(data)) throw new Error(`${name} : SVGO a modifié les tracés`);
  console.log(`public/brand/${name}.svg : ${Buffer.byteLength(source)} → ${Buffer.byteLength(data)} octets (tracés identiques)`);
}

if (SVG_ONLY) process.exit(0);

/* ---------- 2. Logo couleur pour le JSON-LD (Google) ---------- */

const jsonLdLogo = join(ROOT, "public/brand/bsa-company-couleur.png");
await sharp(join(SOURCES, "png/bsa-company-couleur.png"))
  .resize({ width: 1200 })
  .flatten({ background: "#ffffff" })
  .png({ compressionLevel: 9, palette: false })
  .toFile(jsonLdLogo);
console.log(`public/brand/bsa-company-couleur.png : 1200 px, fond blanc, ${size(jsonLdLogo)}`);

/* ---------- 3. Image de partage ---------- */

/** Même texte que le titre de la page d'accueil (après « BSA Company | ») : l'ancienne image n'avait pas de texte. */
const OG_TEXT = "Sourcing pour la grande distribution et équipement des entreprises";
const plex = readFileSync(join(TOOLS, "node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2")).toString("base64");
const white = readFileSync(join(SOURCES, "svg/bsa-company-blanc.svg")).toString("base64");

// Logo de 260 px de haut (viewBox 273,41 × 159,39) ; marge de 2 jambages au moins entre le logo et le texte
// (jambage = fût du B, 20,4 unités pour des capitales de 100 → 2x ≈ 67 px à cette taille, dont 12 px déjà dans le viewBox).
const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face { font-family: "Plex"; src: url(data:font/woff2;base64,${plex}) format("woff2"); font-weight: 400; }
html, body { margin: 0; width: 1200px; height: 630px; background: #0A0A0A; }
body { display: flex; flex-direction: column; align-items: center; justify-content: center; }
img { display: block; height: 260px; width: auto; }
p { margin: 56px 0 0; font: 400 28px/36px "Plex"; color: #A3A3A3; letter-spacing: 0; }
</style></head><body>
<img src="data:image/svg+xml;base64,${white}" alt="">
<p>${OG_TEXT}</p>
</body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: "load" });
await page.evaluate(() => document.fonts.ready);
const png = await page.screenshot({ type: "png" });
await browser.close();
const ogTarget = join(ROOT, "public/og-image.png");
await sharp(png).png({ compressionLevel: 9 }).toFile(ogTarget);
console.log(`public/og-image.png : 1200 × 630, ${size(ogTarget)}`);
