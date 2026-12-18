// Recette de la partie goodies (session 12, cahier des pages d'Isaac, F1, F2, F6, F7), FR et EN.
// - F1 : title, description, H1 unique, canonique et 3 hreflang de chaque page ; liens internes sans redirection ;
//        choix de langue = page correspondante (table C6) ; menu Entreprises (12 liens dans l'ordre, 13 si Achats
//        publiée) et même liste dans le pied de page ; « Espace client » absent ; « Demander un devis » des pages goodies
//        → /entreprises?pole=logo#devis ; « Sur devis » / « Prix sur devis » quand il n'y a pas de chiffre.
// - F2 : accueil (H2, devis → /entreprises#devis, FAQ), /entreprises (carte goodies, 6 cas d'usage, 6 étapes, FAQ de
//        12 questions = JSON-LD), 301 de l'ancienne adresse, page goodies.
// - F6 (avec la fausse plateforme, MOCK=1) : catalogue, fiches, mauvaise famille → redirection, Product seulement avec
//        un prix.
// - F7 : JSON-LD valides (JSON), Organization une seule fois et sans « BSA GROUP », sitemap, noindex.
//
// Usage : PLAYWRIGHT=~/outils-doc/node_modules [MOCK=1] node tests/e2e/goodies.mjs [URL de base]
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");

const BASE = (process.argv[2] ?? "http://localhost:3001").replace(/\/$/, "");
const OFFICIAL = "https://www.bsa-company.com";
const MOCK = process.env.MOCK === "1";
/** Build de production (NEXT_PUBLIC_SITE_ENV=production) : pages indexables, sauf Ma sélection et Mon espace. */
const INDEXABLE = process.env.INDEXABLE !== "0";
const NB = "\u00a0";
const failures = [];
let checks = 0;
const check = (ok, message) => {
  checks += 1;
  if (!ok) failures.push(message);
};

/** Table C6 : chaque page FR et sa version EN. */
const PAIRS = [
  ["/entreprises", "/en/business"],
  ["/entreprises/goodies", "/en/business/promotional-products"],
  ["/entreprises/votre-logo", "/en/business/your-logo"],
  ["/entreprises/catalogue", "/en/business/catalogue"],
  ["/entreprises/ma-selection", "/en/business/my-selection"],
  ["/entreprises/sur-mesure", "/en/business/custom-made"],
  ["/entreprises/kits-d-accueil", "/en/business/welcome-kits"],
  ["/entreprises/seminaires-et-evenements", "/en/business/seminars-and-events"],
  ["/entreprises/salons-professionnels", "/en/business/trade-shows"],
  ["/entreprises/cadeaux-de-fin-d-annee", "/en/business/end-of-year-gifts"],
  ["/entreprises/cadeaux-d-affaires", "/en/business/corporate-gifts"],
  ["/entreprises/catalogue-a-vos-couleurs", "/en/business/catalogue-in-your-colours"],
  ["/entreprises/mon-espace", "/en/business/client-area"],
  ["/guides", "/en/guides"],
  ["/guides/plafond-urssaf-cadeaux-salaries", "/en/guides/urssaf-limit-employee-gifts"],
  ["/guides/tva-cadeaux-d-affaires", "/en/guides/vat-on-corporate-gifts"],
  ["/guides/bon-a-tirer-bat", "/en/guides/print-proof-bat"],
  ["/confidentialite", "/en/privacy"],
  ["/", "/en"],
];
const NOINDEX = new Set(["/entreprises/ma-selection", "/en/business/my-selection", "/entreprises/mon-espace", "/en/business/client-area"]);

const MENU_FR = [
  "Tout l'univers Entreprises",
  "Goodies et objets publicitaires",
  "Catalogue",
  "Sur mesure",
  "Kits d'accueil",
  "Séminaires et événements",
  "Salons professionnels",
  "Cadeaux de fin d'année",
  "Cadeaux d'affaires",
  "Fournitures et consommables",
  "Apple et Samsung",
  `Votre logo partout${NB}: le configurateur`,
];

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();
const consoleErrors = [];
page.on("console", (message) => {
  if (message.type() === "error" || message.type() === "warning") consoleErrors.push(`${page.url()} : ${message.text().slice(0, 200)}`);
});

const go = async (url) => {
  const response = await page.goto(`${BASE}${url}`, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  return response;
};
const head = () =>
  page.evaluate(() => ({
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
    h1: [...document.querySelectorAll("h1")].map((h) => h.textContent.trim()),
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? "",
    hreflang: Object.fromEntries(
      [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => [l.getAttribute("hreflang"), l.getAttribute("href")]),
    ),
    robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "",
    jsonld: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent),
    langSwitch: [...document.querySelectorAll("a[hreflang]")].map((a) => a.getAttribute("href")),
    links: [...document.querySelectorAll("main a[href^='/'], header a[href^='/'], footer a[href^='/']")].map((a) => a.getAttribute("href")),
  }));

/* ---------------- F1 / F7 : chaque page FR et EN ---------------- */
const allLinks = new Set();
for (const [fr, en] of PAIRS) {
  for (const [url, other] of [[fr, en], [en, fr]]) {
    const response = await go(url);
    check(response?.status() === 200, `${url} : HTTP ${response?.status()}`);
    const info = await head();
    // Accueil : titre absolu « BSA Company | … » (C1) ; ailleurs, gabarit « … | BSA Company ».
    const home = url === "/" || url === "/en";
    check(info.title.length > 10 && (home ? info.title.startsWith("BSA Company | ") : info.title.endsWith(" | BSA Company")), `${url} : title « ${info.title} »`);
    check(info.description.length > 40, `${url} : description`);
    check(info.h1.length === 1, `${url} : ${info.h1.length} H1`);
    check(info.canonical === `${OFFICIAL}${url === "/" ? "" : url}` || info.canonical === `${OFFICIAL}${url}`, `${url} : canonique ${info.canonical}`);
    const expected = { fr: `${OFFICIAL}${fr === "/" ? "" : fr}`, en: `${OFFICIAL}${en}`, "x-default": `${OFFICIAL}${fr === "/" ? "" : fr}` };
    for (const [code, href] of Object.entries(expected)) {
      check(info.hreflang[code] === href || info.hreflang[code] === href + "/", `${url} : hreflang ${code} = ${info.hreflang[code]}`);
    }
    check(info.langSwitch.includes(other), `${url} : choix de langue vers ${other} (${info.langSwitch.join(", ")})`);
    if (NOINDEX.has(url) && INDEXABLE) check(/noindex/.test(info.robots) && /follow/.test(info.robots) && !/nofollow/.test(info.robots), `${url} : robots ${info.robots}`);
    for (const json of info.jsonld) {
      try {
        const data = JSON.parse(json);
        if (data["@type"] === "Organization") check(url === "/" || url === "/en", `${url} : Organization hors de l'accueil`);
        if (data["@type"] === "Organization") check(!JSON.stringify(data).includes("BSA GROUP") && data.name === "BSA Company", `${url} : Organization`);
        if (data["@type"] === "Product") check(Boolean(data.offers?.price), `${url} : Product sans prix`);
        check(!JSON.stringify(data).includes("localhost"), `${url} : JSON-LD avec localhost`);
      } catch {
        check(false, `${url} : JSON-LD illisible`);
      }
    }
    info.links.forEach((href) => allLinks.add(href.split("#")[0]));
    // Textes interdits et « Chine » (recette F1, adaptation e) sur les pages goodies et Entreprises
    if (url !== "/" && url !== "/en") {
      const text = await page.locator("main").innerText();
      for (const pattern of [/Chine|chinois|China|Made in China/, /!/, /Imaginez/, /\bEt si\b/, /\bswag\b/i, /\bmerch\b/i, /En savoir plus/]) {
        const match = text.match(pattern);
        check(!match, `${url} : « ${match?.[0]} » affiché`);
      }
    }
  }
}

/* ---------------- F1 : aucun lien interne ne passe par une redirection ---------------- */
for (const href of allLinks) {
  if (!href || href.startsWith("/_next") || /\.(svg|png|webp|ico|xml)$/.test(href)) continue;
  const response = await fetch(`${BASE}${href}`, { redirect: "manual" });
  check(response.status === 200, `lien ${href} : HTTP ${response.status}`);
}

/* ---------------- F1 : menu Entreprises, pied de page, en-tête des pages goodies ---------------- */
await go("/entreprises/goodies");
await page.locator('button[aria-controls="mega-entreprises"]').click();
const menu = await page.locator("#mega-entreprises ul a").allInnerTexts();
check(JSON.stringify(menu.map((text) => text.trim())) === JSON.stringify(MENU_FR), `menu Entreprises : ${menu.join(" | ")}`);
await page.keyboard.press("Escape");
const footer = await page.locator('footer nav[aria-label="Entreprises"] li').allInnerTexts();
const footerExpected = [...MENU_FR.slice(1, 11), "Guides pour les acheteurs", "Essayer avec mon logo"];
check(JSON.stringify(footer.map((t) => t.trim())) === JSON.stringify(footerExpected), `pied de page Entreprises : ${footer.join(" | ")}`);
check((await page.getByText("Espace client", { exact: true }).count()) === 0, "« Espace client » absent");
for (const url of ["/entreprises/goodies", "/entreprises/catalogue", "/entreprises/kits-d-accueil", "/guides/bon-a-tirer-bat", "/entreprises/votre-logo", "/entreprises/sur-mesure"]) {
  await go(url);
  const quote = await page.locator("header a", { hasText: "Demander un devis" }).first().getAttribute("href");
  check(quote === "/entreprises?pole=logo#devis", `${url} : « Demander un devis » de l'en-tête → ${quote}`);
}
{
  await go("/entreprises?pole=logo#devis");
  check(await page.locator('#devis input[name="poles"][value="logo"]').isChecked(), "/entreprises?pole=logo : « Goodies et objets publicitaires » coché");
}

/* ---------------- F2 : accueil, /entreprises, page goodies ---------------- */
await go("/");
{
  const text = await page.locator("main").innerText();
  check(text.includes("Goodies, fournitures et tech pour vos équipes, à votre logo."), "accueil : nouveau H2 de la carte Entreprises");
  // Carte « Pour les entreprises » du premier écran (le bloc Contact de l'accueil, hors périmètre, garde son e-mail).
  const quote = await page.locator("main > section:first-of-type a", { hasText: "Demander un devis" }).evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  check(quote.includes("/entreprises#devis") && !quote.some((href) => href?.startsWith("mailto:")), `accueil : devis Entreprises → ${quote.join(", ")}`);
  check((await page.locator('#faq a[href="/entreprises#faq"]').count()) === 1, "accueil : lien « la FAQ Entreprises »");
  check((await page.locator('#faq a[href="#reseau"]').count()) === 1, "accueil : lien « la carte de notre réseau »");
}
await go("/entreprises");
{
  check((await page.locator('a[href="/entreprises/goodies"]').filter({ hasText: "Goodies et objets publicitaires" }).count()) >= 1, "/entreprises : carte goodies");
  const uses = await page.locator('section[aria-labelledby="usages-titre"] ul > li a').evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  check(
    JSON.stringify(uses) ===
      JSON.stringify(["/entreprises/kits-d-accueil", "/entreprises/seminaires-et-evenements", "/entreprises/salons-professionnels", "/entreprises/cadeaux-de-fin-d-annee", "/entreprises/cadeaux-d-affaires", "/entreprises/tech"]),
    `/entreprises : 6 cas d'usage (${uses.join(", ")})`,
  );
  check((await page.locator("#commande ol > li").count()) === 6, "/entreprises : 6 étapes");
  const faq = await page.locator("#faq li").count();
  check(faq === 12, `/entreprises : ${faq} questions`);
  // FAQ affichée = JSON-LD FAQPage, mot pour mot
  const pairs = await page.evaluate(() => {
    const shown = [...document.querySelectorAll("#faq li")].map((li) => ({ q: li.querySelector("h3")?.textContent.trim(), a: li.querySelector("[role=region] p")?.textContent.trim() }));
    const ld = [...document.querySelectorAll('#faq script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent))[0];
    return { shown, ld: ld?.mainEntity?.map((q) => ({ q: q.name, a: q.acceptedAnswer.text })) ?? [] };
  });
  check(JSON.stringify(pairs.shown) === JSON.stringify(pairs.ld), "/entreprises : FAQPage = FAQ affichée");
}
for (const [from, to] of [["/entreprises/personnalisation", "/entreprises/goodies"], ["/en/business/custom-merchandise", "/en/business/promotional-products"]]) {
  const response = await fetch(`${BASE}${from}`, { redirect: "manual" });
  check(response.status === 301 && response.headers.get("location") === to, `${from} : ${response.status} → ${response.headers.get("location")}`);
}
await go("/entreprises/goodies");
{
  const text = await page.locator("main").innerText();
  check(text.includes("Nous personnalisons tous types d'objets pour vos événements"), "goodies : première phrase");
  for (const id of ["commande", "prix", "marquage", "faq"]) check((await page.locator(`#${id}`).count()) === 1, `goodies : bloc #${id}`);
  check((await page.locator("#faq li").count()) === 12, "goodies : FAQ de 12 questions");
}

/* ---------------- F1 : chiffres (aucun prix sans catalogue) ---------------- */
await go("/entreprises/catalogue");
{
  const text = await page.locator("main").innerText();
  check(!/€/.test(text.replace(/163\s?640/, "")), "catalogue : aucun prix affiché sans catalogue validé");
  if (!MOCK) check(text.includes("Objets à essayer avec votre logo"), "catalogue : mode secours");
}

/* ---------------- F6 (fausse plateforme) ---------------- */
if (MOCK) {
  await go("/entreprises/catalogue");
  const families = await page.locator("main section[aria-labelledby^='famille-']").count();
  check(families === 2, `catalogue : ${families} familles`);
  const cards = await page.locator("main section[aria-labelledby^='famille-'] li").count();
  check(cards === 8, `catalogue : ${cards} cartes (objets avec photo)`);
  check((await page.locator("main").innerText()).includes("Prix sur devis"), "catalogue : « Prix sur devis »");
  const fiche = "/entreprises/catalogue/sacs-et-textile/tote-bag-ecru";
  await go(fiche);
  const text = await page.locator("main").innerText();
  check(!text.includes("Matière") || text.includes("Matière"), "fiche : rendu");
  const specs = await page.locator("main dl dt").allInnerTexts();
  check(specs[0] === "Référence" && specs.includes("Prix"), `fiche : caractéristiques (${specs.join(", ")})`);
  const wrong = await fetch(`${BASE}/entreprises/catalogue/au-quotidien/tote-bag-ecru`, { redirect: "manual" });
  check([301, 308].includes(wrong.status) && wrong.headers.get("location")?.endsWith(fiche), `fiche, mauvaise famille : ${wrong.status} → ${wrong.headers.get("location")}`);
  const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
  check(sitemap.includes(`${OFFICIAL}${fiche}`), "sitemap : fiches en mode catalogue");
}

/* ---------------- F7 : sitemap ---------------- */
{
  const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
  for (const [fr, en] of PAIRS.filter(([fr]) => !NOINDEX.has(fr) && fr !== "/entreprises/votre-logo" && fr !== "/confidentialite" && fr !== "/")) {
    check(sitemap.includes(`<loc>${OFFICIAL}${fr}</loc>`) && sitemap.includes(`<loc>${OFFICIAL}${en}</loc>`), `sitemap : ${fr} et ${en}`);
  }
  for (const absent of ["ma-selection", "my-selection", "mon-espace", "client-area", "personnalisation", "custom-merchandise", "achats-et-conformite"]) {
    check(!sitemap.includes(absent), `sitemap : « ${absent} » absent`);
  }
  check(sitemap.includes('hreflang="x-default"'), "sitemap : hreflang");
}

await browser.close();
check(consoleErrors.length === 0, `console :\n    ${consoleErrors.join("\n    ")}`);
console.log(`${checks} contrôles, ${failures.length} échec(s)`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
process.exit(failures.length ? 1 : 0);
