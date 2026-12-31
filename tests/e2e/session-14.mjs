// Contrôles de la session 14, FR et EN (aucun envoi de formulaire) :
// - fenêtre « Vous êtes… » : en-tête, bloc Contact et barre du bas de l'accueil, en-tête des pages légales ; souris et
//   clavier (Chromium 1440 px), toucher (WebKit « iPhone 15 ») ; rôle, titre, focus (1re carte, Tab, Maj+Tab, retour),
//   fermeture (Échap, fond, croix), défilement bloqué, mise en page, cartes → formulaire visible sous l'en-tête ;
// - boutons qui ne changent pas : Sourcing, Entreprises, goodies, blocs du haut de l'accueil ;
// - accueil mobile : les 2 blocs entiers sans défiler (360 × 640, 390 × 844, 430 × 932), contraste des titres ≥ 4,5:1 ;
// - bulle WhatsApp en mobile : masquée au premier écran et avec la barre, ne recouvre jamais un bouton ni un lien ;
// - barre du bas de l'accueil, bas du pied de page dégagé ; textes des points 5 à 8 ; un seul « BSA Company » par titre.
//
// Usage : PLAYWRIGHT=~/outils-doc/node_modules [PARTIE=souris-fr|souris-en|toucher-fr|toucher-en|mobile|bulle-0…3|textes] node tests/e2e/session-14.mjs [URL de base] [dossier de captures]
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium, webkit, devices } = require("playwright");
const sharp = createRequire(new URL("../../package.json", import.meta.url))("sharp");

const BASE = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const SHOTS = process.argv[3];
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const failures = [];
/** PARTIE (facultatif) : une seule partie du contrôle, pour les lancer en parallèle ; sans elle, tout est contrôlé. */
const part = (name) => !process.env.PARTIE || process.env.PARTIE === name;
let checks = 0;
const check = (ok, message) => {
  checks += 1;
  if (!ok) failures.push(message);
};

const T = {
  fr: { home: "/", legal: "/mentions-legales", privacy: "/confidentialite", quote: "Demander un devis", title: "Vous êtes…", close: "Fermer",
    cards: ["Un magasin ou une enseigneProduits, MDD, One Shot", "Une entrepriseGoodies, fournitures, Apple et Samsung"], targets: ["/sourcing", "/entreprises"] },
  en: { home: "/en", legal: "/en/legal-notice", privacy: "/en/privacy", quote: "Request a quote", title: "You are…", close: "Close",
    cards: ["A store or retail chainProducts, private labels, One Shot", "A companyPromotional products, supplies, Apple and Samsung"], targets: ["/en/sourcing", "/en/business"] },
};
const DIALOG = '[role="dialog"]';
const consoleErrors = [];

async function open(context, url) {
  const page = await context.newPage();
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && consoleErrors.push(`${url} : ${m.text()}`));
  page.on("pageerror", (e) => consoleErrors.push(`${url} : ${e.message}`));
  await page.goto(BASE + url, { waitUntil: "load" });
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(400);
  return page;
}
const headerQuote = (page) => page.locator("header button[aria-haspopup=dialog]");
const contactQuote = (page) => page.locator("#contact button[aria-haspopup=dialog]");
const barQuote = (page) => page.locator("div.fixed.bottom-0 button[aria-haspopup=dialog]");
const focused = (page) => page.evaluate(() => {
  const e = document.activeElement;
  const d = document.querySelector('[role="dialog"]');
  return { inside: Boolean(d?.contains(e)), label: e?.getAttribute("aria-label") ?? e?.textContent };
});
const isFocused = (locator) => locator.evaluate((e) => e === document.activeElement);

/** Le formulaire (#devis) est arrivé sous l'en-tête. */
async function atForm(page, target, label) {
  await page.waitForURL((url) => url.pathname === target && url.hash === "#devis", { timeout: 15_000 }).catch(() => {});
  const place = async () => page.evaluate(() => document.querySelector("#devis")?.getBoundingClientRect().top ?? null);
  let top = null;
  for (let i = 0; i < 30; i++) {
    await page.waitForTimeout(150);
    const next = await place();
    if (next !== null && next === top && Math.abs(next) < 200) break;
    top = next;
  }
  const url = new URL(page.url());
  check(url.pathname === target && url.hash === "#devis" && top !== null && top > -10 && top < 170, `${label} : arrivée ${url.pathname}${url.hash}, #devis à ${top} px`);
  check((await page.locator(DIALOG).count()) === 0, `${label} : fenêtre encore ouverte`);
  check(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY !== "hidden"), `${label} : défilement encore bloqué`);
}

/* ---------- Souris et clavier ---------- */
const browser = await chromium.launch();
for (const [lang, t] of Object.entries(T)) {
  if (!part(`souris-${lang}`)) continue;
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  for (const url of [t.home, t.legal, t.privacy]) {
    const triggers = url === t.home ? [["en-tête", headerQuote], ["contact", contactQuote]] : [["en-tête", headerQuote]];
    for (const [name, get] of triggers) {
      const label = `${url} (${name}, 1440)`;
      const page = await open(context, url);
      const button = get(page);
      check((await button.count()) === 1 && (await button.getAttribute("type")) === "button", `${label} : bouton`);
      await button.scrollIntoViewIfNeeded();
      await page.waitForTimeout(900);
      await button.focus();
      await page.keyboard.press("Enter");
      const dialog = page.locator(DIALOG);
      await dialog.waitFor({ timeout: 3000 });
      await page.waitForTimeout(350);
      check((await dialog.getAttribute("aria-modal")) === "true", `${label} : aria-modal`);
      check((await page.locator(`#${await dialog.getAttribute("aria-labelledby")}`).textContent()) === t.title, `${label} : titre`);
      const cards = dialog.locator("a");
      check(JSON.stringify(await cards.allTextContents()) === JSON.stringify(t.cards), `${label} : cartes ${await cards.allTextContents()}`);
      check(await isFocused(cards.first()), `${label} : focus sur la 1re carte`);
      const box = await dialog.boundingBox();
      const [a, b] = [await cards.nth(0).boundingBox(), await cards.nth(1).boundingBox()];
      check(box.width === 720 && Math.abs(box.x - 360) < 1 && Math.abs(box.y + box.height / 2 - 450) < 1, `${label} : fenêtre ${JSON.stringify(box)}`);
      check(a.y === b.y && Math.abs(b.x - a.x - a.width - 16) < 0.6 && a.height >= 120 && a.height === b.height, `${label} : cartes côte à côte`);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/fenetre-${lang}-${name.replace("en-tête", "entete")}-${url === t.home ? "accueil" : "legal"}-1440.jpg`, type: "jpeg", quality: 75 });
      // Piège du focus : 1re carte → 2e → croix → 1re, puis en arrière.
      const order = [];
      for (const key of ["Tab", "Tab", "Tab", "Shift+Tab", "Shift+Tab"]) {
        await page.keyboard.press(key);
        const f = await focused(page);
        order.push(f.inside ? f.label : `HORS ${f.label}`);
      }
      check(JSON.stringify(order) === JSON.stringify([t.cards[1], t.close, t.cards[0], t.close, t.cards[1]]), `${label} : ordre du focus ${order}`);
      // La page ne défile plus.
      const y = await page.evaluate(() => scrollY);
      await page.mouse.move(20, 600);
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(400);
      check((await page.evaluate(() => scrollY)) === y, `${label} : la page défile derrière la fenêtre`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(100);
      check((await dialog.count()) === 0 && (await isFocused(button)), `${label} : Échap et retour du focus`);
      // Fond, puis croix.
      await button.click();
      await dialog.waitFor();
      await page.mouse.click(40, 860);
      await page.waitForTimeout(100);
      check((await dialog.count()) === 0 && (await isFocused(button)), `${label} : clic sur le fond`);
      await button.click();
      const cross = dialog.locator(`button[aria-label="${t.close}"]`);
      await page.waitForTimeout(300);
      const crossBox = await cross.boundingBox();
      check(crossBox.width === 44 && crossBox.height === 44, `${label} : croix ${crossBox.width} × ${crossBox.height}`);
      await cross.click();
      await page.waitForTimeout(100);
      check((await dialog.count()) === 0 && (await isFocused(button)), `${label} : croix`);
      await page.mouse.wheel(0, y > 300 ? -300 : 300);
      await page.waitForTimeout(500);
      check((await page.evaluate(() => scrollY)) !== y, `${label} : le défilement ne reprend pas`);
      // Carte 1 au clavier, carte 2 à la souris.
      await button.focus();
      await page.keyboard.press("Enter");
      await dialog.waitFor();
      await page.waitForTimeout(250);
      await page.keyboard.press("Enter");
      await atForm(page, t.targets[0], `${label} → carte 1`);
      await page.goto(BASE + url, { waitUntil: "networkidle" });
      await get(page).click();
      await page.locator(`${DIALOG} a`).nth(1).click();
      await atForm(page, t.targets[1], `${label} → carte 2`);
      await page.close();
    }
  }

  // Boutons inchangés
  const page = await open(context, t.home);
  const hero = await page.locator('#premier-ecran a[href$="#devis"]').evaluateAll((links) => links.map((l) => l.getAttribute("href")));
  check(JSON.stringify(hero) === JSON.stringify(t.targets.map((p) => `${p}#devis`)), `${t.home} : boutons du haut ${hero}`);
  check((await page.locator('#contact a[href="mailto:contact@bsa-company.com"]').count()) === 1, `${t.home} : e-mail du bloc Contact`);
  const h1 = await page.locator("h1").allTextContents();
  check(h1.length === 1, `${t.home} : ${h1.length} H1`);
  for (const target of [...t.targets, lang === "fr" ? "/entreprises/goodies" : "/en/business/promotional-products"]) {
    const other = await open(context, target);
    check((await other.locator("[aria-haspopup=dialog]").count()) === 0, `${target} : bouton de fenêtre inattendu`);
    check((await other.locator('header a[href*="#devis"]').count()) === 1, `${target} : bouton de l'en-tête`);
    await other.close();
  }
  await page.close();
  await context.close();
}

/* ---------- Toucher (WebKit, iPhone 15) ---------- */
const safari = await webkit.launch();
for (const [lang, t] of Object.entries(T)) {
  if (!part(`toucher-${lang}`)) continue;
  const context = await safari.newContext({ ...devices["iPhone 15"] });
  for (const [url, name, get] of [
    [t.home, "en-tête", headerQuote],
    [t.home, "contact", contactQuote],
    [t.home, "barre", barQuote],
    [t.legal, "en-tête", headerQuote],
    [t.privacy, "en-tête", headerQuote],
  ]) {
    for (const card of [0, 1]) {
      const label = `${url} (${name}, iPhone 15, carte ${card + 1})`;
      const page = await open(context, url);
      if (name === "contact") await page.locator("#contact-titre").scrollIntoViewIfNeeded();
      if (name === "barre") await page.evaluate(() => window.scrollTo(0, 1500));
      await page.waitForTimeout(900);
      const button = get(page);
      await button.tap();
      const dialog = page.locator(DIALOG);
      await dialog.waitFor({ timeout: 3000 });
      await page.waitForTimeout(400);
      const size = page.viewportSize();
      const box = await dialog.boundingBox();
      const cards = dialog.locator("a");
      const [a, b] = [await cards.nth(0).boundingBox(), await cards.nth(1).boundingBox()];
      check(box.x === 0 && box.width === size.width && Math.abs(box.y + box.height - size.height) < 1, `${label} : panneau ${JSON.stringify(box)}`);
      check(Math.abs(b.y - a.y - a.height - 12) < 0.6 && a.x === b.x && a.height >= 120, `${label} : cartes empilées`);
      if (SHOTS && card === 0) await page.screenshot({ path: `${SHOTS}/fenetre-${lang}-${name.replace("en-tête", "entete")}-${url === t.home ? "accueil" : "legal"}-iphone15.jpg`, type: "jpeg", quality: 75 });
      if (card === 0) {
        await page.touchscreen.tap(size.width / 2, 40);
        await page.waitForTimeout(150);
        check((await dialog.count()) === 0 && (await isFocused(button)), `${label} : toucher du fond, retour du focus`);
        await button.tap();
        await dialog.waitFor();
        await page.waitForTimeout(400);
      }
      // Bord de la carte : toute la carte est cliquable.
      const target = await cards.nth(card).boundingBox();
      await page.touchscreen.tap(target.x + target.width - 6, target.y + 8);
      await atForm(page, t.targets[card], label);
      await page.close();
    }
  }
  // Menu mobile : son bouton de devis ouvre la même fenêtre.
  const page = await open(context, t.home);
  await page.locator('[aria-controls="menu-mobile"]').tap();
  await page.locator("#menu-mobile button[aria-haspopup=dialog]").tap();
  await page.locator(DIALOG).waitFor({ timeout: 3000 });
  await page.waitForTimeout(600);
  check((await page.locator("#menu-mobile").count()) === 0, `${t.home} : menu mobile encore ouvert`);
  await page.locator(`${DIALOG} a`).first().tap();
  await atForm(page, t.targets[0], `${t.home} (menu mobile)`);
  await context.close();
}
await safari.close();

/* ---------- Accueil mobile, barre du bas, bulle WhatsApp ---------- */
const luminance = (r, g, b) => [r, g, b].map((c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
let worst = Infinity;
for (const t of part("mobile") ? Object.values(T) : []) {
  for (const [width, height] of [[360, 640], [390, 844], [430, 932]]) {
    const label = `${t.home} (${width} × ${height})`;
    const context = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" });
    const page = await open(context, t.home);
    const tiles = await page.locator("#premier-ecran article").evaluateAll((articles) =>
      articles.map((article) => {
        const r = article.getBoundingClientRect();
        const link = [...article.querySelectorAll("a")].filter((a) => a.getClientRects().length);
        const inner = [...link[0].querySelectorAll("span, svg")].map((e) => e.getBoundingClientRect());
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height, links: link.map((a) => a.getAttribute("href")),
          fits: inner.every((i) => i.top >= r.top + 19 && i.bottom <= r.bottom - 19 && i.left >= r.left + 19 && i.right <= r.right - 19),
          full: link[0].getBoundingClientRect().height === r.height };
      }),
    );
    const [a, b] = tiles;
    check(tiles.length === 2 && a.top === 96 && Math.abs(b.bottom - height) < 1 && Math.abs(b.top - a.bottom - 8) < 1 && Math.abs(a.height - b.height) < 1 && a.height >= 240, `${label} : blocs ${JSON.stringify(tiles)}`);
    check(tiles.every((x) => x.fits && x.full && x.left === 20 && x.right === width - 20 && x.links.length === 1), `${label} : texte coupé ou lien partiel`);
    check(tiles.map((x) => x.links[0]).join() === t.targets.join(), `${label} : liens ${tiles.map((x) => x.links)}`);
    // Contraste : fond réel derrière les textes (texte masqué), pire pixel contre le blanc.
    const areas = await page.locator("#premier-ecran article > a > span").evaluateAll((s) => s.map((e) => e.getBoundingClientRect().toJSON()));
    await page.addStyleTag({ content: "#premier-ecran article > a > span { opacity: 0 !important; } a.fixed { display: none !important; }" });
    // Laisser le navigateur repeindre, sinon le texte blanc est encore sur la capture.
    await page.waitForTimeout(600);
    const shot = await page.screenshot();
    for (const r of areas) {
      const data = await sharp(shot).extract({ left: Math.floor(r.x), top: Math.floor(r.y), width: Math.floor(r.width), height: Math.floor(r.height) }).removeAlpha().raw().toBuffer();
      for (let i = 0; i < data.length; i += 3) worst = Math.min(worst, 1.05 / (luminance(data[i], data[i + 1], data[i + 2]) + 0.05));
    }
    await context.close();
  }
}
check(worst >= 4.5, `accueil mobile : contraste ${worst.toFixed(2)}:1`);

const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
let bubbleSeen = 0;
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  for (const [index, url] of [...paths, "/page-introuvable"].entries()) {
    if (!part(`bulle-${index % 4}`)) continue;
    const page = await context.newPage();
    await page.goto(BASE + url, { waitUntil: "load" });
    await page.waitForTimeout(500);
    const title = await page.title();
    check(title.split("BSA Company").length === 2, `${url} : titre « ${title} »`);
    const state = () => page.evaluate(() => {
      const bubble = document.querySelector('a.fixed[href^="https://wa.me"]');
      const style = getComputedStyle(bubble);
      const r = bubble.getBoundingClientRect();
      const bar = [...document.querySelectorAll("div.fixed.bottom-0")].find((e) => e.querySelector(".truncate"));
      const hero = document.querySelector("#premier-ecran");
      const shown = style.visibility === "visible" && Number(style.opacity) > 0;
      const covered = [...document.querySelectorAll("main a, main button, main input, main select, main textarea, footer a, footer button")].filter((e) => {
        const b = e.getBoundingClientRect();
        return b.width && b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top;
      }).map((e) => e.textContent);
      return { shown, covered, bar: bar ? bar.getBoundingClientRect().top < innerHeight : false, barTop: bar?.getBoundingClientRect().top, bubbleTop: r.top,
        hero: hero ? hero.getBoundingClientRect().bottom > 0 : null, footer: Math.max(...[...document.querySelectorAll("footer a, footer p, footer button")].map((e) => e.getBoundingClientRect().bottom)) };
    });
    check(!(await state()).shown, `${url} : bulle visible au premier écran`);
    const total = await page.evaluate(() => document.documentElement.scrollHeight);
    const step = ["/", "/en", "/mentions-legales", "/en/legal-notice", "/confidentialite", "/en/privacy", "/page-introuvable"].includes(url) ? 110 : 1500;
    for (let y = 0; y < total; y += step) {
      await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
      await page.waitForTimeout(320);
      const s = await state();
      if (s.shown) bubbleSeen += 1;
      check(!(s.shown && (s.covered.length || s.bar || s.hero)), `${url} à ${y} px : bulle sur ${JSON.stringify(s)}`);
    }
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await page.waitForTimeout(600);
    const end = await state();
    check(end.bar || end.shown, `${url} : ni barre ni bulle en bas de page`);
    check(end.footer <= (end.bar ? end.barTop : end.bubbleTop) + 0.5, `${url} : bas du pied de page caché (${end.footer} px)`);
    if (url === "/" || url === "/en") check(end.bar, `${url} : barre du bas absente`);
    await page.close();
  }
  await context.close();
}

/* ---------- Textes (points 5 à 8) ---------- */
const decode = (html) => html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<!--.*?-->/g, "").replace(/&#x27;/g, "'").replace(/&amp;/g, "&").replace(/\u00a0/g, " ");
const expect = {
  "/": ["9 rayons, MDD et One Shot", "Nos solutions", "dans 23 pays, de la France à la Chine", ">23 pays en Europe", ">pays dans notre réseau<"],
  "/en": ["9 aisles, private labels and One Shot", "Our solutions", "in 23 countries, from France to China", ">23 countries across Europe", ">countries in our network<"],
  "/sourcing/mdd": ["Les rayons où nous développons vos MDD", "Comment nous développons votre MDD", "Du cahier des charges à la production, avec les usines de notre réseau.", "Un projet de MDD ?", "Tous nos rayons"],
  "/en/sourcing/private-labels": ["Aisles where we develop your private labels", "How we develop your private label", "From specifications to production, with the factories in our network.", "A private-label project?", "All our aisles"],
  "/sourcing/one-shot": ["À quoi ressemble un One Shot", "Un lot à trouver pour vos magasins ?", "Tous nos rayons"],
  "/en/sourcing/one-shot": ["What a One Shot deal looks like", "Looking for a one-off lot for your stores?", "All our aisles"],
  "/sourcing/boissons": ["Les produits de ce rayon", "Développer votre MDD dans ce rayon", "Un produit à trouver dans ce rayon ?", "Les autres rayons"],
  "/en/sourcing/drinks": ["Products in this aisle", "Develop your private label in this aisle", "Looking for a product in this aisle?", "Other aisles"],
};
for (const [url, texts] of part("textes") ? Object.entries(expect) : []) {
  const html = decode(await (await fetch(BASE + url)).text());
  for (const text of texts) check(html.includes(text), `${url} : « ${text} » absent`);
  if (/mdd|private-labels|one-shot/.test(url)) check(!/de ce rayon|dans ce rayon|this aisle|autres rayons|Other aisles/.test(html), `${url} : ancienne phrase de rayon`);
}
for (const url of part("textes") ? paths : []) {
  const html = decode(await (await fetch(BASE + url)).text());
  check(!/dizaines de pays|dozens of countries|\{countries\}/i.test(html), `${url} : « des dizaines de pays »`);
}
await browser.close();
check(consoleErrors.length === 0, `console : ${consoleErrors.join(" | ")}`);

console.log(`${checks} contrôles sur ${BASE} ; contraste des blocs mobiles : ${worst.toFixed(2)}:1 au pire ; bulle vue ${bubbleSeen} fois en défilant.`);
console.log(failures.length ? failures.join("\n") : "Aucun écart.");
process.exit(failures.length ? 1 : 0);
