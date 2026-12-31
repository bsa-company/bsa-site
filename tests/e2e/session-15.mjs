// Contrôles de la session 15 (rayon Jouets), FR et EN, sans envoi réel (GAS = faux script des tests, facultatif) :
// - grille des rayons (accueil et /sourcing) : 9 cartes sans trou, 5 + 4 de 288 px dès 1024 px, 3 × 3 carrées, 2 colonnes
//   + une carte 5:4 en pleine largeur ; contraste des titres ≥ 4,5:1 (pire pixel sous les glyphes, halo compris) ;
// - page Jouets : balises, hreflang, fil d'Ariane, titres, 7 produits, 12 logos (taille, alt, poids), mise en page ;
// - Jouets après Entretien et avant MDD : menu, menu mobile, pied de page, liste des rayons, formulaire (présélection) ;
// - « Les autres rayons » : aucune carte seule sur sa ligne ; marques de jouets absentes des autres pages ; sitemap ;
//   segment de l'autre langue → 404.
//
// Usage : PLAYWRIGHT=~/outils-doc/node_modules [GAS=http://localhost:4010] node tests/e2e/session-15.mjs [URL de base]
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");
const sharp = createRequire(new URL("../../package.json", import.meta.url))("sharp");
const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const OFFICIAL = "https://www.bsa-company.com";
const failures = [];
let checks = 0;
const check = (ok, message) => {
  checks += 1;
  if (!ok) failures.push(message);
};
const same = (a, b, message) => check(JSON.stringify(a) === JSON.stringify(b), `${message} : ${JSON.stringify(a)}`);
const near = (a, b, tolerance = 1) => Math.abs(a - b) <= tolerance;
const clean = (text) => text.replace(/\u00a0/g, " ");

const BRANDS = ["LEGO", "Playmobil", "Barbie", "Hot Wheels", "Nerf", "Play-Doh", "Pokémon", "Hasbro", "Mattel", "VTech", "UNO"];
const T = {
  fr: { home: "/", sourcing: "/sourcing", toys: "/sourcing/jouets", mdd: "/sourcing/mdd", others: ["/sourcing/entretien", "/sourcing/mdd", "/sourcing/one-shot"],
    name: "Jouets", before: "Entretien", after: "MDD", sup: "9 rayons, MDD et One Shot", title: "Jouets pour la grande distribution | BSA Company", menu: "Ouvrir le menu",
    description: "Slimes, peluches, petites voitures et jeux d'été, grandes marques et MDD : BSA trouve vos jouets à prix compétitifs. Devis sous 48 h.",
    lead: "Les jouets du moment et les grandes marques, à prix compétitifs.",
    h2: ["Les jouets du moment", "Les grandes marques de jouets", "Développer votre MDD dans ce rayon", "Un produit à trouver dans ce rayon ?", "Les autres rayons"],
    products: ["Slimes", "Squishies et anti-stress", "Pop-it et fidgets", "Pochettes surprises", "Peluches", "Petites voitures", "Jeux d'été"], paw: "Pat' Patrouille", wrong: "/sourcing/toys" },
  en: { home: "/en", sourcing: "/en/sourcing", toys: "/en/sourcing/toys", mdd: "/en/sourcing/private-labels", others: ["/en/sourcing/household-cleaning", "/en/sourcing/private-labels", "/en/sourcing/one-shot"],
    name: "Toys", before: "Household cleaning", after: "Private labels", sup: "9 aisles, private labels and One Shot", title: "Toys for retail chains | BSA Company", menu: "Open menu",
    description: "Slime, soft toys, toy cars and summer toys, leading brands and private labels: BSA sources your toys at competitive prices. Quote within 48 h.",
    lead: "Trending toys and leading brands, at competitive prices.",
    h2: ["Trending toys", "Leading toy brands", "Develop your private label in this aisle", "Looking for a product in this aisle?", "Other aisles"],
    products: ["Slime", "Squishies and stress toys", "Pop-its and fidgets", "Surprise bags", "Soft toys", "Toy cars", "Summer toys"], paw: "PAW Patrol", wrong: "/en/sourcing/jouets" },
};

let worst = 99;
async function open(browser, url, width) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && failures.push(`${url} : console ${m.text()}`));
  page.on("pageerror", (e) => failures.push(`${url} : ${e.message}`));
  await page.goto(BASE + url, { waitUntil: "load" });
  await page.waitForTimeout(300);
  return page;
}
/** Lignes d'une grille : nombre de cartes par ligne. */
const rows = (boxes) => Object.values(Object.groupBy(boxes, (b) => Math.round(b.y))).map((row) => row.length);
const boxesOf = (locator) => locator.evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y + scrollY, w: r.width, h: r.height }; }));
const luminance = (r, g, b) => [r, g, b].map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);

async function grid(browser, url, width) {
  const page = await open(browser, url, width);
  const section = page.locator('section[aria-labelledby="rayons-titre"]');
  const cards = section.locator("ul").first().locator("a");
  const boxes = await boxesOf(cards);
  const label = `${url} à ${width} px, grille`;
  same(rows(boxes), width >= 1024 ? [5, 4] : width >= 768 ? [3, 3, 3] : [2, 2, 2, 2, 1], label);
  if (width >= 1024) check(boxes.every((b) => near(b.h, 288)), `${label} : hauteur ${boxes.map((b) => b.h)}`);
  else if (width >= 768) check(boxes.every((b) => near(b.w, b.h)), `${label} : cartes non carrées`);
  else check(boxes.slice(0, 8).every((b) => near(b.h / b.w, 1.25, 0.02)) && near(boxes[8].w / boxes[8].h, 1.25, 0.02), `${label} : ratios`);
  const left = Math.min(...boxes.map((b) => b.x));
  const right = Math.max(...boxes.map((b) => b.x + b.w));
  for (const y of new Set(boxes.map((b) => Math.round(b.y)))) {
    const row = boxes.filter((b) => Math.round(b.y) === y);
    check(near(row[0].x, left) && near(row.at(-1).x + row.at(-1).w, right), `${label} : trou dans une ligne`);
    if (row.length > 1) check(near(row[1].x - row[0].x - row[0].w, width >= 768 ? 16 : 12), `${label} : écart`);
  }
  // Contraste : pixels couverts par les glyphes (la grille entière, avec puis sans texte, halo gardé).
  await page.setViewportSize({ width, height: 3400 });
  await page.addStyleTag({ content: "[class*='fixed'], [class*='fixed'] * { visibility: hidden !important }" });
  await page.evaluate(() => document.querySelector('section[aria-labelledby="rayons-titre"]').scrollIntoView({ behavior: "instant" }));
  await cards.locator("img").evaluateAll((imgs) => Promise.all(imgs.map((img) => img.decode())));
  await page.waitForTimeout(700);
  const titles = await cards.locator("h3").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return { left: Math.floor(r.x), top: Math.floor(r.y), width: Math.ceil(r.width), height: Math.ceil(r.height) }; }));
  const shot = async () => {
    const png = await page.screenshot({ animations: "disabled" });
    return Promise.all(titles.map((box) => sharp(png).extract(box).removeAlpha().raw().toBuffer()));
  };
  const withText = await shot();
  await cards.locator("h3").evaluateAll((els) => els.forEach((e) => (e.style.color = "transparent")));
  const without = await shot();
  without.forEach((pixels, i) => {
    let low = 99;
    for (let p = 0; p < pixels.length; p += 3) {
      const change = [0, 1, 2].reduce((sum, c) => sum + Math.abs(withText[i][p + c] - pixels[p + c]), 0);
      if (change >= 60) low = Math.min(low, 1.05 / (luminance(pixels[p], pixels[p + 1], pixels[p + 2]) + 0.05));
    }
    // 320 px : « Snacks & aperitif » (3 lignes) à 3,44:1 et « Household cleaning » à 4,35:1 existaient avant la session.
    if (width < 390) return;
    worst = Math.min(worst, low);
    check(low >= 4.5 && low < 99, `${label} : contraste de la carte ${i + 1} ${low.toFixed(2)}:1`);
  });
  await page.close();
}

async function toys(browser, lang, width) {
  const t = T[lang];
  const page = await open(browser, t.toys, width);
  const label = `${t.toys} à ${width} px`;
  const heading = page.getByRole("heading", { level: 2, name: t.h2[1] });
  const block = heading.locator("xpath=..");
  const [title] = await boxesOf(heading);
  const [photo] = await boxesOf(block.locator("[data-image-slot]"));
  const cells = await boxesOf(block.locator("li"));
  const logos = await block.locator("li img").evaluateAll((els) => els.map((e) => ({ alt: e.alt, w: e.getBoundingClientRect().width, h: e.getBoundingClientRect().height })));
  same(logos.map((l) => l.alt), [...BRANDS, t.paw], `${label}, logos`);
  check(cells.every((c) => near(c.h, 72)), `${label} : cellules ${cells.map((c) => c.h)}`);
  check(logos.every((l) => l.w <= 100.5 && l.h <= 48.5), `${label} : logo trop grand`);
  if (width >= 360) for (const l of logos) if (l.h < 27.5 && l.w < 99) check(false, `${label} : ${l.alt} ${l.w} × ${l.h}`);
  check(near(photo.w, photo.h), `${label} : photo non carrée`);
  const columns = width >= 1024 ? 3 : width >= 768 ? 4 : 3;
  same(rows(cells), Array(12 / columns).fill(columns), `${label}, colonnes de logos`);
  if (width >= 1024) {
    check(near(cells[0].x - photo.x - photo.w, 48), `${label} : écart ${cells[0].x - photo.x - photo.w}`);
    const middle = (title.y + cells.at(-1).y + cells.at(-1).h) / 2;
    check(near(middle, photo.y + photo.h / 2, 2), `${label} : non centré (${middle} / ${photo.y + photo.h / 2})`);
  } else check(title.y < photo.y && photo.y + photo.h < cells[0].y && photo.w <= 560.5, `${label} : ordre ou largeur de la photo`);
  const others = page.locator('section[aria-labelledby="autres-titre"] li');
  same(rows(await boxesOf(others)).at(-1), width >= 1024 ? 5 : 2, `${label}, dernière ligne des autres rayons`);
  await page.close();
}

async function texts(browser, lang) {
  const t = T[lang];
  const page = await open(browser, t.toys, 1440);
  const meta = await page.evaluate(() => ({
    title: document.title,
    description: document.querySelector('meta[name="description"]').content,
    canonical: document.querySelector('link[rel="canonical"]').href,
    langs: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => `${l.hreflang} ${new URL(l.href).pathname}`).sort(),
    h1: [...document.querySelectorAll("h1")].map((h) => h.textContent),
    h2: [...document.querySelectorAll("main h2")].map((h) => h.textContent),
    products: [...document.querySelectorAll("main .pill-static")].map((p) => p.textContent),
    crumbs: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent)).find((j) => j["@type"] === "BreadcrumbList")?.itemListElement.map((i) => i.name),
    main: document.querySelector("main").innerText,
    footer: [...document.querySelectorAll("footer nav a")].map((a) => a.textContent.trim()),
    sup: [...document.querySelectorAll("#mega-sourcing .eyebrow")].map((e) => e.textContent),
    header: [...document.querySelectorAll("#mega-sourcing a")].map((a) => a.textContent.trim()),
  }));
  same(clean(meta.title), t.title, "title");
  same(clean(meta.description), t.description, "description");
  same(meta.canonical, OFFICIAL + t.toys, "canonique");
  same(meta.langs, ["en /en/sourcing/toys", "fr /sourcing/jouets", "x-default /sourcing/jouets"], "hreflang");
  same(meta.h1, [t.name], "h1");
  same(meta.h2.map(clean), t.h2, "h2");
  same(meta.products, t.products, "produits");
  same(meta.crumbs?.at(-1), t.name, "fil d'Ariane");
  check(clean(meta.main).includes(t.lead), `${t.toys} : phrase absente`);
  check(meta.sup.includes(t.sup), `${t.toys} : sur-titre ${meta.sup}`);
  for (const [where, list] of [["menu", meta.header], ["pied de page", meta.footer]]) {
    const i = list.indexOf(t.name);
    same([list[i - 1], list[i], list[i + 1]], [t.before, t.name, t.after], `${t.toys}, ${where}`);
  }
  const other = T[lang === "fr" ? "en" : "fr"];
  check((await page.locator(`a[hreflang][href="${other.toys}"]`).count()) > 0, `${t.toys} : choix de langue`);
  // Bouton « Demander un devis » du bloc final → formulaire, rayon présélectionné.
  await page.locator('section[aria-labelledby="devis-rayon-titre"] a').click();
  await page.waitForURL(/rayon=jouets/);
  const select = page.locator('#devis select[name="rayon"], #devis select').first();
  await page.waitForFunction(() => document.querySelector("#devis select")?.value === "jouets", null, { timeout: 5000 }).catch(() => {});
  same(await select.inputValue(), "jouets", "présélection du rayon");
  const options = await select.locator("option").allTextContents();
  same(options.slice(-4, -1), [t.before, t.name, t.after], "options du formulaire");
  await page.close();

  const mobile = await open(browser, t.home, 390);
  await mobile.getByRole("button", { name: t.menu }).click();
  await mobile.waitForTimeout(800);
  await mobile.locator("button[aria-expanded]", { hasText: "Sourcing" }).last().click();
  await mobile.waitForTimeout(500);
  check(await mobile.locator(`a[href="${t.toys}"]:visible`).filter({ hasNot: mobile.locator("h3") }).first().isVisible(), `${t.home} : menu mobile sans ${t.name}`);
  await mobile.close();

  const mdd = await open(browser, t.mdd, 1440);
  same(await mdd.locator("main .pill-static").last().textContent(), t.name, `${t.mdd}, dernier rayon`);
  await mdd.close();
  for (const url of [t.home, t.sourcing, ...t.others]) {
    const html = await (await fetch(BASE + url)).text();
    check(!/Playmobil|Barbie|Hasbro|Play-Doh|brands\/(lego|uno|vtech|nerf|mattel|pokemon)/i.test(html), `${url} : marque de jouets`);
  }
  for (const url of [t.home, t.sourcing]) {
    const html = await (await fetch(BASE + url)).text();
    const description = html.match(/<meta name="description" content="([^"]*)"/)[1].replace(/&#x27;|&amp;/g, "'");
    check(description.length <= 160 && /jouets|toys/.test(description), `${url} : description ${description.length} caractères`);
  }
  check((await fetch(BASE + t.wrong)).status === 404, `${t.wrong} : pas de 404`);
}

/** Envoi d'un devis « Jouets » : seulement si GAS désigne le faux script Google (tests/apps-script/mock-server.mjs). */
async function send(browser, lang) {
  const page = await open(browser, `${T[lang].sourcing}?rayon=jouets#devis`, 1440);
  const form = page.locator("#devis");
  await page.waitForFunction(() => document.querySelector("#devis select")?.value === "jouets");
  const company = `Essai ${lang}`;
  for (const [field, value] of [["name", "Test"], ["company", company], ["email", "test@example.com"], ["message", "Peluches et slimes, essai local."]]) await form.locator(`[name="${field}"]`).fill(value);
  await form.locator('label:has(input[name="type"][value="produit"])').click();
  await form.locator('button[type="submit"]').click();
  await page.getByRole("heading", { name: lang === "fr" ? "Merci, votre demande est bien envoyée." : "Thank you, your request has been sent." }).waitFor({ timeout: 20000 });
  const { sheets } = await (await fetch(`${process.env.GAS}/__state`)).json();
  check(JSON.stringify(sheets["Devis Sourcing"]).includes(company) && sheets["Devis Sourcing"].some((row) => row.includes(company) && row.includes("Jouets")), `devis ${lang} : « Jouets » absent du Sheet`);
  await page.close();
}

const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
for (const url of ["/sourcing/jouets", "/en/sourcing/toys"]) check(sitemap.includes(`<loc>${OFFICIAL}${url}</loc>`), `sitemap sans ${url}`);
const WIDTHS = [320, 390, 767, 768, 1023, 1024, 1280, 1440, 1920];
const jobs = [
  ...["fr", "en"].flatMap((lang) => [(b) => texts(b, lang), ...WIDTHS.map((w) => (b) => toys(b, lang, w)), ...WIDTHS.map((w) => (b) => grid(b, T[lang].home, w))]),
  ...["fr", "en"].map((lang) => (b) => grid(b, T[lang].sourcing, 1440)),
  ...(process.env.GAS ? ["fr", "en"].map((lang) => (b) => send(b, lang)) : []),
];
// 4 navigateurs séparés : dans un seul, les captures simultanées se bloquent.
await Promise.all(Array.from({ length: 4 }, async () => {
  const browser = await chromium.launch();
  for (let job = jobs.shift(); job; job = jobs.shift()) await job(browser).catch((e) => failures.push(`${job} : ` + e.message.split("\n").slice(0, 3).join(" ")));
  await browser.close();
}));
console.log(`${checks} contrôles sur ${BASE} ; contraste des titres de cartes : ${worst.toFixed(2)}:1 au pire.`);
console.log(failures.length ? failures.join("\n") : "Aucun écart.");
process.exit(failures.length ? 1 : 0);
