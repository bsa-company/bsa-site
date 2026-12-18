#!/usr/bin/env node
// Documentation PDF du site (session 7) : docs/documentation/contenu.html (parties 1 à 7, rédigées à la main)
// + annexes de code lues sur le disque → docs/documentation/documentation-site-bsa.html → « Documentation site BSA.pdf ».
//
// Outils (hors dépendances du projet, comme les tests Playwright) : un dossier node_modules qui contient playwright,
// pdfjs-dist et les polices @fontsource, désigné par DOC_TOOLS. Chrome doit être installé (channel "chrome").
//
//   npm i --prefix ~/outils-doc playwright pdfjs-dist @fontsource/ibm-plex-sans @fontsource/ibm-plex-mono \
//     @fontsource-variable/bricolage-grotesque
//   DOC_TOOLS=~/outils-doc node scripts/generate-documentation.mjs
//
// Étapes : 1) HTML (sommaire, annexes) ; 2) contrôle anti-secret du HTML (arrêt si une chaîne suspecte est trouvée) ;
// 3) PDF (1re passe) → pages réelles des titres (destinations nommées du PDF) → numéros du sommaire → PDF (2e passe) ;
// 4) contrôle anti-secret du texte extrait du PDF, pages vides, nombre de pages et taille.
import { execFileSync } from "node:child_process";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const DIR = join(ROOT, "docs/documentation");
const HTML_OUT = join(DIR, "documentation-site-bsa.html");
const PDF_OUT = join(DIR, "Documentation site BSA.pdf");

const TOOLS = process.env.DOC_TOOLS;
if (!TOOLS) {
  console.error("DOC_TOOLS manquant : dossier contenant node_modules/playwright, pdfjs-dist et les polices (voir l'en-tête).");
  process.exit(1);
}
const toolsRequire = createRequire(join(TOOLS, "package.json"));
const modulePath = (name) => join(TOOLS, "node_modules", name);

/* ---------- Fichiers repris en annexe (contenu intégral) ---------- */

const ANNEXES = [
  { file: "apps-script/Code.gs", note: "Script Google Apps Script du compte contact@ (sans secret)." },
  { file: "lib/devis/submit.ts", note: "Point d'envoi unique des trois formulaires (mode serveur ou e-mail de secours)." },
  { file: "app/api/formulaires/route.ts", note: "Route POST /api/formulaires (fonction Node sur Vercel)." },
  { file: "lib/formulaires/serveur.ts", note: "Logique de la route : anti-spam, validation, mise en forme pour le Sheet, relais vers Apps Script." },
  { file: "lib/site.ts", note: "Coordonnées publiques, identité légale, adresse officielle, mode production." },
  { file: "lib/brands.ts", note: "Les 22 marques du bandeau et l'équilibrage optique des logos." },
  { file: "lib/media.ts", note: "Détection des photos au build et miniatures floues." },
  { file: "next.config.ts", note: "Redirections 301 de l'ancien site, X-Robots-Tag hors www.bsa-company.com." },
  {
    file: "proxy.ts",
    note: "Équivalent du middleware : il n'y a pas de fichier middleware.ts, Next.js 16 l'a remplacé par proxy.ts.",
  },
  { file: "app/[locale]/layout.tsx", note: "Mise en page racine : polices, en-tête, pied de page, statistiques." },
  { file: "app/sitemap.ts", note: "Sitemap des 38 URL avec les alternatives hreflang." },
  { file: "app/robots.ts", note: "robots.txt : ouvert en production, fermé ailleurs." },
  { file: "package.json", note: "Dépendances et scripts npm." },
  { file: "messages/fr.json", note: "Tous les textes du site en français." },
  { file: "messages/en.json", note: "Tous les textes du site en anglais." },
];

/* ---------- Outils ---------- */

const escapeHtml = (text) =>
  String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const slug = (text) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Bloc de code numéroté : une ligne par élément (retour à la ligne des lignes longues, sans débordement). */
function codeBlock(source) {
  const lines = source.replace(/\n$/, "").split("\n");
  const body = lines.map((line) => `<span class="l">${escapeHtml(line) || " "}</span>`).join("");
  return `<div class="code numbered">${body}</div>`;
}

/** Arborescence complète du dépôt, à partir des fichiers suivis par git. */
function repositoryTree() {
  const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, encoding: "utf8" }).trim().split("\n");
  const root = {};
  for (const file of files) {
    let node = root;
    for (const part of file.split("/")) node = node[part] ??= {};
  }
  const lines = ["bsa-site/"];
  const walk = (node, prefix) => {
    const entries = Object.keys(node).sort((a, b) => {
      const dirA = Object.keys(node[a]).length > 0;
      const dirB = Object.keys(node[b]).length > 0;
      return dirA === dirB ? a.localeCompare(b, "fr") : dirA ? -1 : 1;
    });
    entries.forEach((name, index) => {
      const last = index === entries.length - 1;
      const isDir = Object.keys(node[name]).length > 0;
      lines.push(`${prefix}${last ? "└── " : "├── "}${name}${isDir ? "/" : ""}`);
      if (isDir) walk(node[name], prefix + (last ? "    " : "│   "));
    });
  };
  walk(root, "");
  return { text: lines.join("\n"), count: files.length };
}

/* ---------- Contrôle anti-secret ---------- */

const SECRET_PATTERNS = [
  [/AKfycb/, "identifiant de déploiement Apps Script (AKfycb…)"],
  [/APPS_SCRIPT_SECRET=/, "valeur de APPS_SCRIPT_SECRET"],
  [/APPS_SCRIPT_URL=\S/, "valeur de APPS_SCRIPT_URL"],
  [/script\.google\.com\/macros\/s\//, "URL d'application web Apps Script"],
  [/script\.googleusercontent\.com\/macros/, "URL de réponse Apps Script"],
  [/docs\.google\.com\/spreadsheets\/d\/[A-Za-z0-9_-]{20,}/, "URL réelle du Google Sheet"],
  [/drive\.google\.com\/(?:drive\/folders|file\/d)\/[A-Za-z0-9_-]{20,}/, "URL réelle d'un dossier ou fichier Drive"],
  [/AIza[0-9A-Za-z_-]{20,}/, "clé d'API Google"],
  [/\b(?:sk|pk|rk)-[A-Za-z0-9_-]{16,}/, "clé d'API (sk-…)"],
  [/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}|github_pat_/, "jeton GitHub"],
  [/\bxox[abposr]-/, "jeton Slack"],
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "clé privée"],
  [/\beyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{10,}/, "jeton JWT"],
  [/(?:password|mot de passe|passwd|secret|token|api[_-]?key)\s*[:=]\s*["']?[A-Za-z0-9_\-+/]{12,}/i, "affectation d'une valeur secrète"],
];

/** Chaînes longues à forte entropie (majuscules, minuscules et chiffres mêlés), hors noms de fichiers et chemins. */
function highEntropyTokens(text) {
  const found = new Set();
  for (const [token] of text.matchAll(/[A-Za-z0-9_+/=-]{28,}/g)) {
    if (/^[a-z0-9-]+$/.test(token) || /^[A-Z0-9_]+$/.test(token)) continue; // slugs, constantes
    if (!/[A-Z]/.test(token) || !/[a-z]/.test(token) || !/[0-9]/.test(token)) continue;
    const digits = token.replace(/[^0-9]/g, "").length;
    const upper = token.replace(/[^A-Z]/g, "").length;
    if (digits >= 4 && upper >= 4) found.add(token);
  }
  return [...found];
}

function secretScan(text, label) {
  const problems = [];
  for (const [pattern, description] of SECRET_PATTERNS) {
    const match = text.match(pattern);
    if (match) problems.push(`${description} : « ${match[0].slice(0, 40)} »`);
  }
  for (const token of highEntropyTokens(text)) problems.push(`chaîne qui ressemble à une clé : « ${token.slice(0, 40)} »`);
  if (problems.length) {
    console.error(`\n✗ Contrôle anti-secret (${label}) : ${problems.length} problème(s)`);
    for (const problem of problems) console.error("  - " + problem);
    process.exit(2);
  }
  console.log(`✓ Contrôle anti-secret (${label}) : aucune chaîne suspecte`);
}

/* ---------- 1. HTML ---------- */

const fontData = (path) => readFileSync(modulePath(path)).toString("base64");
const FONTS = `
@font-face { font-family: "IBM Plex Sans"; font-weight: 400; font-style: normal;
  src: url(data:font/woff2;base64,${fontData("@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2")}) format("woff2"); }
@font-face { font-family: "IBM Plex Sans"; font-weight: 400; font-style: normal; unicode-range: U+0100-024F, U+1E00-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF;
  src: url(data:font/woff2;base64,${fontData("@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-ext-400-normal.woff2")}) format("woff2"); }
@font-face { font-family: "IBM Plex Sans"; font-weight: 600; font-style: normal;
  src: url(data:font/woff2;base64,${fontData("@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2")}) format("woff2"); }
@font-face { font-family: "IBM Plex Sans"; font-weight: 400; font-style: italic;
  src: url(data:font/woff2;base64,${fontData("@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-italic.woff2")}) format("woff2"); }
@font-face { font-family: "IBM Plex Mono"; font-weight: 400; font-style: normal;
  src: url(data:font/woff2;base64,${fontData("@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2")}) format("woff2"); }
@font-face { font-family: "IBM Plex Mono"; font-weight: 600; font-style: normal;
  src: url(data:font/woff2;base64,${fontData("@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2")}) format("woff2"); }
@font-face { font-family: "Bricolage Grotesque"; font-weight: 200 800; font-style: normal;
  src: url(data:font/woff2;base64,${fontData("@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-opsz-normal.woff2")}) format("woff2-variations"); }
`;

const css = readFileSync(join(DIR, "style.css"), "utf8");
/**
 * Typographie française du texte rédigé : espace insécable avant : ; ! ? » et après «. Le code (pre, code, kbd),
 * les balises et les commentaires ne sont pas touchés.
 */
function typographie(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .split(/(<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>|<kbd[\s\S]*?<\/kbd>|<[^>]+>)/)
    .map((part, index) => (index % 2 ? part : part.replace(/ ([:;!?»])/g, "\u00a0$1").replace(/« /g, "«\u00a0")))
    .join("");
}

const content = typographie(readFileSync(join(DIR, "contenu.html"), "utf8"));
// Couverture : logo de 52 mm de large (≈ 114 px de haut), donc la version normale (charte : « petite taille » sous 60 px),
// officielle, noire ; ses identifiants sont préfixés pour ne pas entrer en conflit avec les autres SVG du document.
const logo = readFileSync(join(ROOT, "brand/bsa-company-2026/svg/bsa-company-noir.svg"), "utf8")
  .replace(/<\?xml[^>]*>/, "")
  .replace(/<title>[^<]*<\/title>/, "")
  .replace(/id="([^"]+)"/g, 'id="logo-$1"')
  .replace(/url\(#([^)]+)\)/g, "url(#logo-$1)");

// Annexes : arborescence + fichiers clés.
const tree = repositoryTree();
let annexes = `
<section class="chapitre" id="annexes">
  <p class="eyebrow">Partie 8</p>
  <h2 id="partie-8">8. Annexes : code</h2>
  <p>Ces annexes reprennent l'arborescence complète du dépôt et le contenu intégral des fichiers clés, tels qu'ils
  étaient le jour de la génération du document. Pour tout le reste du code, et pour la version à jour de ces
  fichiers : <a href="https://github.com/bsa-company/bsa-site">https://github.com/bsa-company/bsa-site</a>.</p>
  <h3 id="annexe-arborescence">8.1 Arborescence complète du dépôt</h3>
  <p class="note-fichier">${tree.count} fichiers du dépôt (hors <code>node_modules/</code>, <code>.next/</code>,
  <code>.env.local</code> et fichiers ignorés).</p>
  <div class="code tree">${escapeHtml(tree.text)}</div>
`;
ANNEXES.forEach(({ file, note }, index) => {
  const source = readFileSync(join(ROOT, file), "utf8");
  const lines = source.replace(/\n$/, "").split("\n").length;
  annexes += `
  <h3 id="annexe-${slug(file)}" class="annexe-titre">8.${index + 2} <span class="chemin">${escapeHtml(file)}</span></h3>
  <p class="note-fichier">${escapeHtml(note)} ${lines} lignes.</p>
  ${codeBlock(source)}`;
});
annexes += `\n</section>`;

const body = content + annexes;

// Sommaire : titres h2 (parties) et h3 (sous-parties) qui portent un id.
const headings = [...body.matchAll(/<h([23])\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/h\1>/g)].map(([, level, id, html]) => ({
  level: Number(level),
  id,
  text: html.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim(),
}));
const tocHtml = (pages = {}) => `
<nav class="sommaire" id="sommaire" aria-label="Sommaire">
  <h2 class="sommaire-titre">Sommaire</h2>
  <ol>
    ${headings
      .map(
        (heading) =>
          `<li class="toc-${heading.level}"><a href="#${heading.id}"><span class="toc-texte">${escapeHtml(
            heading.text,
          )}</span><span class="toc-points"></span><span class="toc-page">${pages[heading.id] ?? "00"}</span></a></li>`,
      )
      .join("\n    ")}
  </ol>
</nav>`;

const cover = `
<section class="couverture">
  <div class="couverture-logo">${logo}</div>
  <div class="couverture-centre">
    <p class="eyebrow">Documentation technique</p>
    <h1>Site bsa-company.com&nbsp;: documentation technique et passation</h1>
    <p class="couverture-sous-titre">Tout ce qu'il faut savoir pour faire vivre www.bsa-company.com&nbsp;: architecture,
    comptes, formulaires, procédures, dépannage et code.</p>
  </div>
  <dl class="couverture-meta">
    <div><dt>Version</dt><dd>1.2</dd></div>
    <div><dt>Date</dt><dd>18 décembre 2026</dd></div>
    <div><dt>Auteur</dt><dd>Acher Derhy</dd></div>
    <div><dt>Site</dt><dd>https://www.bsa-company.com</dd></div>
    <div><dt>Dépôt</dt><dd>https://github.com/bsa-company/bsa-site</dd></div>
  </dl>
  <p class="couverture-note">Ce document ne contient aucun secret&nbsp;: ni mot de passe, ni clé, ni valeur de variable
  d'environnement, ni adresse du script Google. Il indique seulement le nom de chaque secret et l'endroit où il est
  stocké.</p>
</section>`;

const page = (pages) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<title>Site bsa-company.com : documentation technique et passation</title>
<meta name="author" content="Acher Derhy">
<meta name="description" content="Documentation technique et passation du site www.bsa-company.com, version 1.2, 18 décembre 2026.">
<style>
/*FONTS*/
${css}
</style>
</head>
<body>
${cover}
${tocHtml(pages)}
${body}
</body>
</html>
`;

// Le contrôle anti-secret porte sur le document sans les polices (données base64 des fichiers de police).
const firstDraft = page({});
secretScan(firstDraft, "HTML source");
const withFonts = (html) => html.replace("/*FONTS*/", FONTS);

/* ---------- 2. PDF en deux passes (numéros de page du sommaire) ---------- */

const { chromium } = toolsRequire("playwright");
const pdfjs = await import(join(modulePath("pdfjs-dist"), "legacy/build/pdf.mjs"));

async function render(html) {
  writeFileSync(HTML_OUT, html);
  const browser = await chromium.launch({ channel: "chrome" });
  const tab = await browser.newPage();
  await tab.goto("file://" + HTML_OUT, { waitUntil: "load" });
  await tab.evaluate(() => document.fonts.ready);
  // Contrôle des débordements dans les conditions de l'impression : largeur utile de 170 mm (≈ 643 px).
  await tab.emulateMedia({ media: "print" });
  await tab.setViewportSize({ width: 643, height: 900 });
  const overflow = await tab.evaluate(() => {
    // Éléments plus larges que la zone de texte (170 mm ≈ 642 px) : tableau ou code qui déborderait.
    const width = document.querySelector(".chapitre")?.getBoundingClientRect().width ?? 0;
    return [...document.querySelectorAll("table, .code, pre, svg, img")]
      .filter((element) => element.scrollWidth > element.clientWidth + 1 || element.getBoundingClientRect().width > width + 1)
      .map((element) => element.outerHTML.slice(0, 80));
  });
  await tab.pdf({
    path: PDF_OUT,
    preferCSSPageSize: true,
    printBackground: true,
    outline: true,
    tagged: true,
  });
  await browser.close();
  return overflow;
}

async function openPdf() {
  return pdfjs.getDocument({ data: new Uint8Array(readFileSync(PDF_OUT)), verbosity: 0 }).promise;
}

async function headingPages(doc) {
  const pages = {};
  for (const heading of headings) {
    const destination = await doc.getDestination(heading.id);
    if (!destination) throw new Error(`Destination introuvable dans le PDF : #${heading.id}`);
    pages[heading.id] = (await doc.getPageIndex(destination[0])) + 1;
  }
  return pages;
}

await render(withFonts(page({})));
let pages = await headingPages(await openPdf());
await render(withFonts(page(pages)));
let doc = await openPdf();
let check = await headingPages(doc);
if (JSON.stringify(check) !== JSON.stringify(pages)) {
  // Le sommaire a changé de longueur : une passe de plus.
  pages = check;
  await render(withFonts(page(pages)));
  doc = await openPdf();
  check = await headingPages(doc);
}
const overflow = await render(withFonts(page(check)));
doc = await openPdf();

/* ---------- 3. Contrôles du PDF ---------- */

let fullText = "";
const blankPages = [];
for (let index = 1; index <= doc.numPages; index++) {
  const pdfPage = await doc.getPage(index);
  const text = (await pdfPage.getTextContent()).items.map((item) => item.str).join(" ");
  fullText += `\n${text}`;
  // En-tête et numéro de page mis à part, une page doit avoir du texte.
  const meaningful = text.replace("BSA – Documentation site", "").replace(/Version 1\.2 · 18 décembre 2026/, "").replace(/\d+/g, "").trim();
  if (!meaningful) blankPages.push(index);
}
const textFile = join(tmpdir(), "documentation-site-bsa-texte.txt");
writeFileSync(textFile, fullText);
console.log(`  Texte extrait du PDF : ${textFile}`);
secretScan(fullText, "texte extrait du PDF");

const size = statSync(PDF_OUT).size;
console.log(`✓ HTML : ${HTML_OUT.replace(ROOT, "")}`);
console.log(`✓ PDF  : ${PDF_OUT.replace(ROOT, "")} — ${doc.numPages} pages, ${(size / 1024 / 1024).toFixed(2)} Mo`);
console.log(blankPages.length ? `✗ Pages sans texte : ${blankPages.join(", ")}` : "✓ Aucune page vide");
console.log(overflow.length ? `✗ Éléments qui débordent : ${overflow.length}\n  ${overflow.join("\n  ")}` : "✓ Aucun débordement horizontal");
console.log(`  Sommaire : ${headings.length} entrées ; parties : ${headings.filter((h) => h.level === 2).map((h) => `${h.text.split(" ")[0]} p. ${check[h.id]}`).join(", ")}`);
if (size > 5 * 1024 * 1024) console.log("! Le PDF dépasse 5 Mo : docs/documentation/ ne doit pas être versionné (.gitignore).");
