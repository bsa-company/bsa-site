// Netteté du logo dans le configurateur « Votre logo partout » (session 8) : WebKit et Chromium, profil « iPhone 15 »
// (393 × 659, devicePixelRatio 3), 8 produits × logo d'exemple NOVA et PNG de test 1 200 × 600 × taille 100 % et 140 %,
// plus la démo NOVA de /entreprises (mug).
//
// Mesure objective : pour chaque cas, captures de l'aperçu entier (pixels de l'écran, ×3) avec le logo (A) et sans
// (B, logo masqué) ; la différence |A − B| ne contient que le logo. Deux paires :
//   - « photo »    : l'aperçu tel quel (le logo fondu dans la photo) ;
//   - « fond uni » : photo masquée, fond blanc (produits clairs) ou noir (produits sombres) : seuls les bords du logo
//                    comptent, sans la texture du tissu (que chaque moteur réduit différemment). Critère principal.
// Sur la différence, dans la boîte du logo (+ 8 px) :
//   - `lapVar`  variance du laplacien (4 voisins) : plus elle est haute, plus les contours sont nets ;
//   - `nettete` moyenne(laplacien²) / moyenne(gradient²), en 1/px² : insensible au contraste (fusion, opacité).
// Géométrie (fond uni) : centre de gravité et boîte du logo, en px CSS dans l'aperçu ; avec un dossier de référence
// (4e argument : une mesure précédente), écart de position et de taille par cas.
//
// Usage (Playwright et sharp ne sont pas des dépendances du projet) :
//   mkdir ~/outils-nettete && cd ~/outils-nettete && npm init -y && npm i playwright sharp && npx playwright install webkit chromium
//   PLAYWRIGHT=~/outils-nettete/node_modules node tests/e2e/nettete-logo.mjs [URL] [sortie] [dossier de référence]
// URL par défaut : https://www.bsa-company.com/entreprises/votre-logo ; sortie : docs/captures/session-8/mesure.
// Résultats : resultats.json, resultats.md, planches PNG (WebKit | Chromium, pixels réels, sans redimensionnement),
// démo NOVA (teaser-mug-*.png) et le PNG de test.
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { webkit, chromium, devices } = require("playwright");
const sharp = require("sharp");

const URL_PAGE = process.argv[2] ?? "https://www.bsa-company.com/entreprises/votre-logo";
const OUT = path.resolve(process.argv[3] ?? "docs/captures/session-8/mesure");
const REFERENCE = process.argv[4] ? path.resolve(process.argv[4]) : null;
const PRODUCTS = ["mug", "gourde", "tshirt", "sweat", "doudoune", "totebag", "housse", "tapis"];
const DARK = new Set(["gourde", "sweat", "doudoune", "tapis"]);
const SIZES = [100, 140];
const DEVICE = devices["iPhone 15"];
const DPR = DEVICE.deviceScaleFactor;
const IS_LOGO = "/logo-exemple-nova|^blob:/";

/** PNG de test : texte noir net sur fond transparent, filets fins (1 200 × 600). */
async function testPng(file) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="600" viewBox="0 0 1200 600">
    <g fill="#0a0a0a" font-family="Helvetica, Arial, sans-serif" font-weight="700" text-anchor="middle">
      <rect x="20" y="20" width="1160" height="560" fill="none" stroke="#0a0a0a" stroke-width="8"/>
      <text x="600" y="300" font-size="230" letter-spacing="-6">LOGO</text>
      <text x="600" y="470" font-size="110">TEST 1200</text>
      <path d="M80 520h1040" stroke="#0a0a0a" stroke-width="4"/>
    </g>
  </svg>`;
  await sharp(Buffer.from(svg)).png().toFile(file);
}

/** Différence |A − B| en luminance (Float64Array), sur la capture recadrée à l'aperçu. */
async function difference(withLogo, withoutLogo, box) {
  const read = (buffer) => sharp(buffer).extract(box).ensureAlpha().raw().toBuffer();
  const [a, b] = await Promise.all([read(withLogo), read(withoutLogo)]);
  const d = new Float64Array(box.width * box.height);
  for (let i = 0; i < d.length; i++) {
    const j = i * 4;
    d[i] = 0.299 * Math.abs(a[j] - b[j]) + 0.587 * Math.abs(a[j + 1] - b[j + 1]) + 0.114 * Math.abs(a[j + 2] - b[j + 2]);
  }
  return { d, width: box.width, height: box.height };
}

/** Boîte du logo (différence > 10) + 8 px, centre de gravité (pondéré par la différence), en pixels de l'écran. */
function footprint({ d, width, height }) {
  let minX = width, minY = height, maxX = -1, maxY = -1, sx = 0, sy = 0, sw = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const v = d[y * width + x];
      if (v <= 10) continue;
      sx += v * x;
      sy += v * y;
      sw += v;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return null;
  const left = Math.max(0, minX - 8);
  const top = Math.max(0, minY - 8);
  return {
    region: { left, top, width: Math.min(width, maxX + 9) - left, height: Math.min(height, maxY + 9) - top },
    // Géométrie en px CSS dans l'aperçu.
    bbox: { x: minX / DPR, y: minY / DPR, w: (maxX - minX + 1) / DPR, h: (maxY - minY + 1) / DPR },
    centroid: { x: sx / sw / DPR, y: sy / sw / DPR },
  };
}

function metrics({ d, width }, region) {
  let n = 0, sum = 0, sum2 = 0, grad2 = 0;
  for (let y = region.top + 1; y < region.top + region.height - 1; y++) {
    for (let x = region.left + 1; x < region.left + region.width - 1; x++) {
      const i = y * width + x;
      const lap = 4 * d[i] - d[i - 1] - d[i + 1] - d[i - width] - d[i + width];
      const gx = (d[i + 1] - d[i - 1]) / 2;
      const gy = (d[i + width] - d[i - width]) / 2;
      n += 1;
      sum += lap;
      sum2 += lap * lap;
      grad2 += gx * gx + gy * gy;
    }
  }
  const mean = sum / n;
  return { lapVar: sum2 / n - mean * mean, nettete: grad2 ? sum2 / grad2 : 0 };
}

const shot = (page) => page.screenshot({ animations: "disabled", caret: "hide" });

/**
 * Mesure du calque visible `layerSelector` (aperçu entier `stageSelector`) : paires photo et fond uni.
 * Rien n'est modifié dans la page hors de la visibilité du logo et de la photo, rétablies ensuite.
 */
async function measureLayer(page, stageSelector, layerSelector, dark) {
  const rect = await page.evaluate((selector) => {
    const r = document.querySelector(selector).getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  }, stageSelector);
  const box = {
    left: Math.round(rect.x * DPR),
    top: Math.round(rect.y * DPR),
    width: Math.round(rect.w * DPR),
    height: Math.round(rect.h * DPR),
  };
  const set = (state) =>
    page.evaluate(
      ({ selector, state, pattern, dark }) => {
        const layer = document.querySelector(selector);
        const re = new RegExp(pattern.slice(1, -1));
        for (const img of layer.querySelectorAll("img")) {
          const isLogo = re.test(img.getAttribute("src") ?? "");
          img.style.visibility = (isLogo && !state.logo) || (!isLogo && !state.photo) ? "hidden" : "";
        }
        layer.style.background = state.photo ? "" : dark ? "#0a0a0a" : "#ffffff";
      },
      { selector: layerSelector, state, pattern: IS_LOGO, dark },
    );
  const capture = async (state) => {
    await set(state);
    await page.waitForTimeout(150);
    return shot(page);
  };
  const photoA = await capture({ logo: true, photo: true });
  const photoB = await capture({ logo: false, photo: true });
  const flatA = await capture({ logo: true, photo: false });
  const flatB = await capture({ logo: false, photo: false });
  await set({ logo: true, photo: true });

  const flat = await difference(flatA, flatB, box);
  const photo = await difference(photoA, photoB, box);
  const foot = footprint(flat);
  const png = await sharp(photoA)
    .extract({ left: box.left + foot.region.left, top: box.top + foot.region.top, width: foot.region.width, height: foot.region.height })
    .png()
    .toBuffer();
  return {
    photo: metrics(photo, foot.region),
    flat: metrics(flat, foot.region),
    bbox: foot.bbox,
    centroid: foot.centroid,
    width: foot.region.width,
    height: foot.region.height,
    png,
  };
}

async function measureBrowser(type, pngPath) {
  const browser = await type.launch();
  const context = await browser.newContext({ ...DEVICE, locale: "fr-FR" });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") errors.push(message.text());
  });
  await page.goto(URL_PAGE, { waitUntil: "networkidle" });
  const results = [];
  const stage = '[role="img"]:has(> [data-image-slot^="configurateur-"])';

  for (const logo of ["nova", "png"]) {
    if (logo === "png") {
      await page.setInputFiles('input[type="file"]', pngPath);
      await page.waitForFunction(() => document.querySelectorAll('[data-image-slot^="configurateur-"] img[src^="blob:"]').length > 0);
      await page.waitForTimeout(500);
    }
    for (const size of SIZES) {
      await page.evaluate((value) => {
        const input = document.querySelector('input[type="range"]');
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, String(value));
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }, size);
      for (const [index, key] of PRODUCTS.entries()) {
        await page.locator('[role="radiogroup"] [role="radio"]').nth(index).click();
        const layer = `${stage} > [data-image-slot="configurateur-${key}"]`;
        await page.waitForFunction(
          (selector) => {
            const el = document.querySelector(selector);
            return el && getComputedStyle(el).opacity === "1" && !el.closest("[aria-busy]");
          },
          layer,
          { timeout: 20000 },
        );
        // L'aperçu sous l'en-tête (60 px) et au-dessus de la barre de devis (64 px).
        await page.evaluate((selector) => {
          window.scrollTo(0, window.scrollY + document.querySelector(selector).getBoundingClientRect().top - 80);
        }, stage);
        await page.waitForTimeout(600);
        // Image affichée : dimensions propres, et rapport à sa taille d'affichage en pixels de l'écran (`object-fit:
        // contain`) : ≥ 1 (à l'arrondi près) = jamais agrandie. Source : miniature du dépôt (logo traité, 1 200 px).
        const image = await page.evaluate(
          async ({ selector, pattern }) => {
            const imgs = [...document.querySelector(selector).querySelectorAll("img")];
            await Promise.all(imgs.map((img) => img.decode().catch(() => {})));
            const logo = imgs.find((img) => new RegExp(pattern.slice(1, -1)).test(img.getAttribute("src") ?? ""));
            const fit = Math.min(logo.offsetWidth / logo.naturalWidth, logo.offsetHeight / logo.naturalHeight);
            // Plan 3D : l'image est mise en page à 2× puis réduite de moitié par le transform du plan.
            const plane = getComputedStyle(logo).transform === "none" ? 1 : 2;
            const source = [...document.querySelectorAll('img[src^="blob:"][alt]')].find((img) => img.alt);
            return {
              natural: [logo.naturalWidth, logo.naturalHeight],
              facteur: plane / (fit * devicePixelRatio),
              source: source ? [source.naturalWidth, source.naturalHeight] : null,
            };
          },
          { selector: layer, pattern: IS_LOGO },
        );
        const m = await measureLayer(page, stage, layer, DARK.has(key));
        results.push({ logo, size, key, ...image, ...m });
        process.stdout.write(
          `${type.name()} ${logo} ${size} ${key} fond uni ${m.flat.lapVar.toFixed(0)} · photo ${m.photo.lapVar.toFixed(0)}\n`,
        );
      }
    }
  }
  await browser.close();
  return { results, errors };
}

/** Démo NOVA du teaser de /entreprises : premier produit (mug), animation arrêtée par le mouvement réduit. */
async function measureTeaser(type) {
  const browser = await type.launch();
  const context = await browser.newContext({ ...DEVICE, locale: "fr-FR", reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto(URL_PAGE.replace(/\/votre-logo\/?$/, ""), { waitUntil: "networkidle" });
  const stage = '[role="img"]:has(> [data-image-slot="configurateur-mug"])';
  const layer = `${stage} > [data-image-slot="configurateur-mug"]`;
  await page.locator(stage).scrollIntoViewIfNeeded();
  await page.evaluate((selector) => {
    window.scrollTo(0, window.scrollY + document.querySelector(selector).getBoundingClientRect().top - 120);
  }, stage);
  await page.waitForFunction(
    (selector) => [...document.querySelector(selector).querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0),
    layer,
  );
  await page.waitForTimeout(800);
  const m = await measureLayer(page, stage, layer, false);
  await browser.close();
  return m;
}

/** Planche : une ligne par produit, WebKit à gauche, Chromium à droite, pixels réels. */
async function planche(rows, file, title) {
  const gap = 24;
  const label = 170;
  const colW = Math.max(...rows.flatMap((row) => [row.webkit.width, row.chromium.width]));
  const heights = rows.map((row) => Math.max(row.webkit.height, row.chromium.height, 90));
  const width = label + 2 * colW + 4 * gap;
  const height = 100 + heights.reduce((s, h) => s + h + gap, gap);
  const text = (x, y, value, size = 22) =>
    `<text x="${x}" y="${y}" font-family="Helvetica, Arial, sans-serif" font-size="${size}" fill="#0a0a0a">${value}</text>`;
  let svg = text(gap, 36, title, 26) + text(label + 2 * gap, 84, "WebKit") + text(label + colW + 3 * gap, 84, "Chromium");
  const layers = [];
  let y = 100 + gap;
  rows.forEach((row, i) => {
    svg += text(gap, y + 24, row.key);
    svg += text(gap, y + 50, `W ${row.webkit.flat.lapVar.toFixed(0)}`, 16);
    svg += text(gap, y + 72, `C ${row.chromium.flat.lapVar.toFixed(0)}`, 16);
    layers.push({ input: row.webkit.png, left: label + 2 * gap, top: y });
    layers.push({ input: row.chromium.png, left: label + colW + 3 * gap, top: y });
    y += heights[i] + gap;
  });
  layers.push({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${svg}</svg>`), left: 0, top: 0 });
  await sharp({ create: { width, height, channels: 3, background: "#ffffff" } })
    .composite(layers)
    .png({ compressionLevel: 9 })
    .toFile(file);
}

await mkdir(OUT, { recursive: true });
const pngPath = path.join(OUT, "logo-test-1200x600.png");
await testPng(pngPath);

const runs = {};
for (const type of [webkit, chromium]) runs[type.name()] = await measureBrowser(type, pngPath);
const teaser = {};
for (const type of [webkit, chromium]) {
  teaser[type.name()] = await measureTeaser(type);
  await writeFile(path.join(OUT, `teaser-mug-${type.name()}.png`), teaser[type.name()].png);
}
const reference = REFERENCE ? JSON.parse(await readFile(path.join(REFERENCE, "resultats.json"), "utf8")).results : null;

const strip = (result) => Object.fromEntries(Object.entries(result).filter(([name]) => name !== "png"));
const json = [];
const table = [];
for (const logo of ["nova", "png"]) {
  for (const size of SIZES) {
    const rows = PRODUCTS.map((key) => {
      const find = (name) => runs[name].results.find((r) => r.logo === logo && r.size === size && r.key === key);
      return { key, webkit: find("webkit"), chromium: find("chromium") };
    });
    await planche(rows, path.join(OUT, `planche-${logo}-${size}.png`), `${logo === "nova" ? "NOVA (SVG)" : "PNG 1200 × 600"}, taille ${size} %`);
    for (const row of rows) {
      const entry = {
        logo,
        size,
        key: row.key,
        webkit: strip(row.webkit),
        chromium: strip(row.chromium),
        ratioFlat: row.webkit.flat.lapVar / row.chromium.flat.lapVar,
        ratioPhoto: row.webkit.photo.lapVar / row.chromium.photo.lapVar,
      };
      const ref = reference?.find((r) => r.logo === logo && r.size === size && r.key === row.key);
      if (ref) {
        // Écart de géométrie avec la référence (px CSS) : centre de gravité et dimensions de la boîte.
        const delta = (name) => ({
          centre: Math.hypot(entry[name].centroid.x - ref[name].centroid.x, entry[name].centroid.y - ref[name].centroid.y),
          taille: Math.max(Math.abs(entry[name].bbox.w - ref[name].bbox.w), Math.abs(entry[name].bbox.h - ref[name].bbox.h)),
          lapVarReference: ref[name].flat.lapVar,
        });
        entry.reference = { webkit: delta("webkit"), chromium: delta("chromium") };
      }
      json.push(entry);
      const r = entry.reference;
      table.push(
        `| ${logo} | ${size} % | ${row.key} | ${row.webkit.flat.lapVar.toFixed(0)} | ${row.chromium.flat.lapVar.toFixed(0)} | ${entry.ratioFlat.toFixed(2)} | ${row.webkit.photo.lapVar.toFixed(0)} | ${row.chromium.photo.lapVar.toFixed(0)} | ${entry.ratioPhoto.toFixed(2)} |` +
          (r ? ` ${r.webkit.lapVarReference.toFixed(0)} → ${row.webkit.flat.lapVar.toFixed(0)} | ${Math.max(r.webkit.centre, r.chromium.centre).toFixed(2)} | ${Math.max(r.webkit.taille, r.chromium.taille).toFixed(2)} |` : ""),
      );
    }
  }
}

const sorted = (values) => [...values].sort((a, b) => a - b);
const flatRatios = sorted(json.map((r) => r.ratioFlat));
const photoRatios = sorted(json.map((r) => r.ratioPhoto));
const summary = {
  url: URL_PAGE,
  date: new Date().toISOString(),
  device: "iPhone 15 (393 × 659, DPR 3)",
  fondUni: { ratioMin: flatRatios[0], ratioMedian: flatRatios[flatRatios.length >> 1] },
  photo: { ratioMin: photoRatios[0], ratioMedian: photoRatios[photoRatios.length >> 1] },
  teaser: {
    webkit: { fondUni: teaser.webkit.flat.lapVar, photo: teaser.webkit.photo.lapVar },
    chromium: { fondUni: teaser.chromium.flat.lapVar, photo: teaser.chromium.photo.lapVar },
    ratioFlat: teaser.webkit.flat.lapVar / teaser.chromium.flat.lapVar,
  },
  // PNG de test : image affichée / taille d'affichage en pixels de l'écran (≥ 1 : jamais agrandie) et logo source.
  imagePng: {
    facteurMin: Math.min(...json.filter((r) => r.logo === "png").flatMap((r) => [r.webkit.facteur, r.chromium.facteur])),
    source: json.find((r) => r.logo === "png")?.webkit.source ?? null,
  },
  geometrie: reference
    ? {
        ecartCentreMax: Math.max(...json.map((r) => Math.max(r.reference.webkit.centre, r.reference.chromium.centre))),
        ecartTailleMax: Math.max(...json.map((r) => Math.max(r.reference.webkit.taille, r.reference.chromium.taille))),
      }
    : null,
  errors: { webkit: runs.webkit.errors, chromium: runs.chromium.errors },
};
await writeFile(path.join(OUT, "resultats.json"), JSON.stringify({ summary, results: json }, null, 2));
const fmt = (n) => n.toFixed(2);
await writeFile(
  path.join(OUT, "resultats.md"),
  [
    `# Netteté du logo — ${URL_PAGE}`,
    "",
    `${summary.date} · ${summary.device}`,
    "",
    `Rapport WebKit / Chromium (variance du laplacien) — fond uni : min ${fmt(summary.fondUni.ratioMin)}, médiane ${fmt(summary.fondUni.ratioMedian)} · sur photo : min ${fmt(summary.photo.ratioMin)}, médiane ${fmt(summary.photo.ratioMedian)}.`,
    `PNG de test : logo source ${summary.imagePng.source?.join(" × ")} px (après retrait des marges) ; image affichée ≥ ${fmt(summary.imagePng.facteurMin)} × sa taille à l'écran en pixels réels (jamais agrandie).`,
    summary.geometrie
      ? `Géométrie par rapport à la référence (${path.relative(process.cwd(), REFERENCE)}) : écart du centre ≤ ${fmt(summary.geometrie.ecartCentreMax)} px CSS, écart de taille ≤ ${fmt(summary.geometrie.ecartTailleMax)} px CSS.`
      : "",
    "",
    `| Logo | Taille | Produit | WebKit (fond uni) | Chromium (fond uni) | W / C | WebKit (photo) | Chromium (photo) | W / C |${reference ? " WebKit réf. → ici | Δ centre (px) | Δ taille (px) |" : ""}`,
    `|---|---|---|---|---|---|---|---|---|${reference ? "---|---|---|" : ""}`,
    ...table,
    "",
    `Démo NOVA de /entreprises (mug) — fond uni : WebKit ${teaser.webkit.flat.lapVar.toFixed(0)}, Chromium ${teaser.chromium.flat.lapVar.toFixed(0)} (rapport ${fmt(summary.teaser.ratioFlat)}) · photo : WebKit ${teaser.webkit.photo.lapVar.toFixed(0)}, Chromium ${teaser.chromium.photo.lapVar.toFixed(0)}.`,
    "",
    `Erreurs ou avertissements console : WebKit ${runs.webkit.errors.length}, Chromium ${runs.chromium.errors.length}.`,
    "",
  ].join("\n"),
);
console.log(JSON.stringify(summary, null, 2));
