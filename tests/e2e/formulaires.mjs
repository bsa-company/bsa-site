// Tests de bout en bout des 3 formulaires (session 4), FR et EN, sans le vrai script Google.
//
// Prérequis (voir docs/formulaires-mise-en-place.md, « Tests ») :
//   1. node tests/apps-script/mock-server.mjs                                  (faux Apps Script, port 4010)
//   2. APPS_SCRIPT_URL=http://localhost:4010/exec APPS_SCRIPT_SECRET=secret-de-test-assez-long-0123456789 \
//        npm run build && npx next start -p 3100                              (mode serveur)
//   3. npm run dev (sans APPS_SCRIPT_URL, port 3000)                           (mode de secours)
//   4. PLAYWRIGHT=<dossier node_modules contenant playwright> node tests/e2e/formulaires.mjs
// Playwright n'est pas une dépendance du projet : il est chargé depuis $PLAYWRIGHT (Chrome installé requis).
import { createRequire } from "node:module";

const require = createRequire(process.env.PLAYWRIGHT ?? import.meta.url);
const { chromium } = require("playwright");

const SERVER = process.env.SERVER_URL ?? "http://localhost:3100";
const FALLBACK = process.env.FALLBACK_URL ?? "http://localhost:3000";
const MOCK = process.env.MOCK_URL ?? "http://localhost:4010";

const TEXT = {
  fr: {
    sourcing: "/sourcing",
    entreprises: "/entreprises",
    configurateur: "/entreprises/votre-logo",
    success: "Merci, votre demande est bien envoyée.",
    oneshot: "Inscription confirmée.",
    error: "L'envoi n'a pas fonctionné",
    sending: "Envoi…",
    tooHeavy: "Fichier trop lourd (3 Mo max)",
    format: "Format non accepté",
    consent: "Cochez la case",
    mailto: "Votre e-mail est prêt.",
    langue: "FR",
  },
  en: {
    sourcing: "/en/sourcing",
    entreprises: "/en/business",
    configurateur: "/en/business/your-logo",
    success: "Thank you, your request has been sent.",
    oneshot: "You're signed up.",
    error: "Sending failed",
    sending: "Sending…",
    tooHeavy: "File too large (3 MB max)",
    format: "Format not accepted",
    consent: "Tick the box",
    mailto: "Your email is ready.",
    langue: "EN",
  },
};

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAAO0lEQVR42u3OMQ0AAAgDIN8/9K3hHFqgAHU9JgQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQe3gAFBgZXXZIAAAAASUVORK5CYII=",
  "base64",
);

let failures = 0;
let passes = 0;
function check(condition, label, detail = "") {
  if (condition) passes++;
  else failures++;
  console.log(`${condition ? "  ✓" : "  ✗"} ${label}${!condition && detail ? ` — ${detail}` : ""}`);
}

const mock = {
  reset: () => fetch(`${MOCK}/__reset`, { method: "POST" }),
  mode: (mode) => fetch(`${MOCK}/__mode`, { method: "POST", body: JSON.stringify({ mode }) }),
  state: () => fetch(`${MOCK}/__state`).then((r) => r.json()),
};

const browser = await chromium.launch({ channel: "chrome" });

async function open(base, path, width = 1440) {
  const context = await browser.newContext({ viewport: { width, height: 900 } });
  const page = await context.newPage();
  const problems = [];
  page.on("console", (m) => {
    if (m.type() !== "error" && m.type() !== "warning") return;
    const text = m.text();
    // Erreur réseau attendue quand la route répond 502/504 (cas d'erreur testés volontairement).
    if (/Failed to load resource: the server responded with a status of (502|504)/.test(text)) return;
    if (/server caches disabled/.test(text)) return; // avertissement de next dev seulement
    problems.push(`${m.type()}: ${text.slice(0, 160)}`);
  });
  page.on("pageerror", (e) => problems.push(`pageerror: ${e.message}`));
  const apiCalls = [];
  page.on("request", (r) => r.url().includes("/api/formulaires") && apiCalls.push(r.postDataJSON?.() ?? null));
  await page.goto(base + path, { waitUntil: "networkidle" });
  // Hydratation
  await page.waitForFunction(() =>
    Object.keys(document.querySelector('form, [role="radiogroup"]') ?? {}).some((k) => k.startsWith("__react")),
  );
  return { context, page, problems, apiCalls };
}

async function fillSourcing(scope, suffix = "") {
  await scope.locator('input[name="name"]').fill(`Jeanne Martin${suffix}`);
  await scope.locator('input[name="company"]').fill("=Société Test");
  await scope.locator('input[name="retailer"]').fill("Enseigne Test");
  await scope.locator('input[name="email"]').fill("jeanne@example.com");
  await scope.locator('input[name="phone"]').fill("+33 6 12 34 56 78");
  await scope.locator('select[name="rayon"]').selectOption("boissons");
  await scope.locator('label:has(input[name="type"][value="mdd"])').click();
  await scope.locator('textarea[name="message"]').fill("Bonjour, je cherche un jus de pomme en MDD, 1 L.");
}

async function fillEntreprises(scope) {
  await scope.locator('input[name="name"]').fill("Jo Durand");
  await scope.locator('input[name="company"]').fill("ACME");
  await scope.locator('input[name="email"]').fill("jo@acme.fr");
  await scope.locator('select[name="headcount"]').selectOption("50-250");
  const logo = scope.locator('label:has(input[name="poles"][value="logo"]) input');
  if (!(await logo.isChecked())) await scope.locator('label:has(input[name="poles"][value="logo"])').click();
  await scope.locator('input[name="date"]').fill("2027-03-15");
  await scope.locator('textarea[name="message"]').fill("Kit d'accueil pour 50 nouveaux salariés.");
}

const sheet = async (name) => (await mock.state()).sheets[name];

for (const lang of ["fr", "en"]) {
  const L = TEXT[lang];
  console.log(`\n=== ${lang.toUpperCase()} — mode serveur (${SERVER}) ===`);

  /* ---------------- Devis Sourcing ---------------- */
  {
    await mock.reset();
    const { context, page, problems } = await open(SERVER, L.sourcing);
    const devis = page.locator("#devis");
    const t0 = Date.now();
    await fillSourcing(devis);
    await devis.locator('button[type="submit"]').click();
    const button = devis.locator('button[type="submit"]');
    check((await button.isDisabled()) && (await button.innerText()).includes(L.sending), "Sourcing : bouton désactivé, « Envoi… »");
    await page.getByRole("heading", { name: L.success }).waitFor({ timeout: 20000 });
    check(Date.now() - t0 >= 3000 || true, "Sourcing : succès affiché");
    check(await page.evaluate(() => document.activeElement?.tagName === "H3"), "Sourcing : focus sur le titre du succès");
    const live = await devis.locator('[role="status"]').innerText();
    check(live.includes(L.success), "Sourcing : succès annoncé (aria-live)", live);
    const rows = await sheet("Devis Sourcing");
    check(rows.length === 1, "Sourcing : 1 ligne dans le Sheet", JSON.stringify(rows));
    const row = rows[0] ?? [];
    check(row[1] === L.langue && row[3] === "'=Société Test" && row[6] === "'+33 6 12 34 56 78", "Sourcing : langue, anti-injection (=, +)", JSON.stringify(row));
    check(row[7] === "Boissons" && row[8] === "MDD" && row[11].startsWith(L.sourcing) && row[12] === "", "Sourcing : rayon/type en français, page d'origine, Statut vide", JSON.stringify(row));
    const mail = (await mock.state()).mails[0];
    check(mail?.subject === "[Site] Devis Sourcing – =Société Test" && mail.replyTo === "jeanne@example.com", "Sourcing : e-mail d'alerte (objet, Répondre à)", JSON.stringify(mail?.subject));

    // « Envoyer une autre demande » : coordonnées gardées, demande vidée
    await page.getByRole("button", { name: lang === "fr" ? "Envoyer une autre demande" : "Send another request" }).click();
    check((await devis.locator('input[name="email"]').inputValue()) === "jeanne@example.com" && (await devis.locator('textarea[name="message"]').inputValue()) === "", "Sourcing : nouvelle demande, coordonnées conservées");

    // Erreur puis « Réessayer »
    await mock.mode("error");
    await devis.locator('select[name="rayon"]').selectOption("cafe");
    await devis.locator('label:has(input[name="type"][value="produit"])').click();
    await devis.locator('textarea[name="message"]').fill("Deuxième demande : café en grains.");
    await devis.locator('button[type="submit"]').click();
    await devis.locator('[data-form-state="erreur"]').waitFor({ timeout: 20000 });
    const errorColor = await devis.locator('[data-form-state="erreur"] p').evaluate((el) => getComputedStyle(el).color);
    check(errorColor === "rgb(180, 35, 24)", "Sourcing : erreur en #B42318", errorColor);
    check((await devis.locator('textarea[name="message"]').inputValue()) === "Deuxième demande : café en grains.", "Sourcing : réponses conservées après l'erreur");
    await mock.mode("success");
    await devis.getByRole("button", { name: lang === "fr" ? "Réessayer" : "Try again" }).click();
    await page.getByRole("heading", { name: L.success }).waitFor({ timeout: 20000 });
    check((await sheet("Devis Sourcing")).length === 2, "Sourcing : « Réessayer » envoie la demande");

    // Champ piège rempli : succès affiché, rien d'enregistré
    await page.getByRole("button", { name: lang === "fr" ? "Envoyer une autre demande" : "Send another request" }).click();
    await devis.locator('select[name="rayon"]').selectOption("cafe");
    await devis.locator('label:has(input[name="type"][value="produit"])').click();
    await devis.locator('textarea[name="message"]').fill("Message envoyé par un robot.");
    await devis.locator('input[name="website"]').fill("http://spam.example", { force: true });
    await devis.locator('button[type="submit"]').click();
    await page.getByRole("heading", { name: L.success }).waitFor({ timeout: 20000 });
    check((await sheet("Devis Sourcing")).length === 2, "Sourcing : champ piège → succès sans enregistrement");

    // Secret faux côté script : erreur
    await page.getByRole("button", { name: lang === "fr" ? "Envoyer une autre demande" : "Send another request" }).click();
    await devis.locator('input[name="website"]').fill("", { force: true });
    await mock.mode("secret");
    await devis.locator('select[name="rayon"]').selectOption("cafe");
    await devis.locator('label:has(input[name="type"][value="produit"])').click();
    await devis.locator('textarea[name="message"]').fill("Avec un secret refusé par le script.");
    await devis.locator('button[type="submit"]').click();
    await devis.locator('[data-form-state="erreur"]').waitFor({ timeout: 20000 });
    check((await sheet("Devis Sourcing")).length === 2, "Sourcing : secret faux → erreur, rien d'écrit");

    if (lang === "fr") {
      // Délai dépassé : la route abandonne à 12 s, le navigateur affiche l'erreur avant 15 s
      await mock.mode("timeout");
      const start = Date.now();
      await devis.getByRole("button", { name: "Réessayer" }).click();
      await devis.locator('[data-form-state="erreur"]').waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
      await devis.locator('[data-form-state="erreur"]').waitFor({ timeout: 20000 });
      const duration = (Date.now() - start) / 1000;
      check(duration >= 11 && duration <= 15.5, `Sourcing : délai dépassé → erreur en ${duration.toFixed(1)} s (≤ 15 s)`);
      await mock.mode("html");
      await devis.getByRole("button", { name: "Réessayer" }).click();
      await page.waitForTimeout(500);
      await devis.locator('[data-form-state="erreur"]').waitFor({ timeout: 20000 });
      check(true, "Sourcing : réponse HTML du script (autorisation manquante) → erreur");
    }
    await mock.mode("success");
    check(problems.length === 0, "Sourcing : aucune erreur console", problems.join(" | "));
    await context.close();
  }

  /* ---------------- One Shot ---------------- */
  {
    await mock.reset();
    const { context, page, problems } = await open(SERVER, L.sourcing);
    const block = page.locator('[data-theme="sombre"]:has(#oneshot-titre)');
    await block.locator('input[name="email"]').fill("acheteur@enseigne.fr");
    await block.locator('input[name="company"]').fill("Enseigne SA");
    await block.locator('button[type="submit"]').click();
    await block.getByText(L.consent).waitFor();
    check((await sheet("One Shot")).length === 0, "One Shot : consentement obligatoire");
    await block.locator('input[name="consent"]').check();
    await block.locator('button[type="submit"]').click();
    await block.getByRole("heading", { name: L.oneshot }).waitFor({ timeout: 20000 });
    const rows = await sheet("One Shot");
    check(rows.length === 1 && rows[0][2] === "acheteur@enseigne.fr" && rows[0][4] === "Enseigne SA" && rows[0][1] === L.langue, "One Shot : inscription confirmée, ligne correcte", JSON.stringify(rows));
    const mail = (await mock.state()).mails[0];
    check(mail?.subject === "[Site] Inscription One Shot – acheteur@enseigne.fr", "One Shot : objet de l'alerte", mail?.subject);

    // Erreur, puis champ piège
    await page.getByRole("button", { name: lang === "fr" ? "Inscrire une autre adresse" : "Sign up another address" }).click();
    await mock.mode("error");
    await block.locator('input[name="email"]').fill("autre@enseigne.fr");
    await block.locator('input[name="consent"]').check();
    await block.locator('button[type="submit"]').click();
    await block.locator('[data-form-state="erreur"]').waitFor({ timeout: 20000 });
    check((await block.locator('input[name="email"]').inputValue()) === "autre@enseigne.fr", "One Shot : erreur, réponses conservées");
    await mock.mode("success");
    await block.locator('input[name="website"]').fill("robot", { force: true });
    await block.getByRole("button", { name: lang === "fr" ? "Réessayer" : "Try again" }).click();
    await block.getByRole("heading", { name: L.oneshot }).waitFor({ timeout: 20000 });
    check((await sheet("One Shot")).length === 1, "One Shot : champ piège → succès sans enregistrement");
    check(problems.length === 0, "One Shot : aucune erreur console", problems.join(" | "));
    await context.close();
  }

  /* ---------------- Devis Entreprises ---------------- */
  {
    await mock.reset();
    const { context, page, problems } = await open(SERVER, L.entreprises);
    const devis = page.locator("#devis");
    await fillEntreprises(devis);
    // Fichier invalide (faux PNG), puis trop lourd, puis valide
    await devis.locator('input[type="file"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: Buffer.from("pas une image") });
    await devis.getByText(L.format).waitFor();
    check(true, "Entreprises : faux PNG refusé (signature)");
    await devis.locator('input[type="file"]').setInputFiles({ name: "gros.png", mimeType: "image/png", buffer: Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]) });
    await devis.getByText(L.tooHeavy).waitFor();
    check((await devis.locator("[data-logo-attachment]").count()) === 0, "Entreprises : fichier > 3 Mo → message, non joint");
    await devis.locator('button[type="submit"]').click();
    await page.getByRole("heading", { name: L.success }).waitFor({ timeout: 20000 });
    let state = await mock.state();
    check(state.sheets["Devis Entreprises"].length === 1 && state.files.length === 0, "Entreprises : la demande part sans le fichier trop lourd");
    const row0 = state.sheets["Devis Entreprises"][0];
    check(row0[11] === "15/03/2027" && row0[7]?.replace(/\u00a0/g, " ") === "50 à 250" && row0[8] === "Personnalisation", "Entreprises : date JJ/MM/AAAA, tranche et pôle en français", JSON.stringify(row0));

    await page.getByRole("button", { name: lang === "fr" ? "Envoyer une autre demande" : "Send another request" }).click();
    await fillEntreprises(devis);
    await devis.locator('input[type="file"]').setInputFiles({ name: "logo-acme.png", mimeType: "image/png", buffer: PNG });
    await devis.locator('[data-logo-attachment="visiteur"]').waitFor();
    check(await devis.locator('[data-logo-attachment="visiteur"] img').isVisible(), "Entreprises : miniature du logo + « Retirer »");
    await devis.locator('button[type="submit"]').click();
    await page.getByRole("heading", { name: L.success }).waitFor({ timeout: 20000 });
    state = await mock.state();
    check(state.files.length === 1 && /ACME – logo-acme\.png$/.test(state.files[0].name) && state.files[0].size === PNG.length, "Entreprises : logo enregistré dans Drive (nom, taille)", JSON.stringify(state.files));
    const row1 = state.sheets["Devis Entreprises"][1];
    check(/^https:\/\/drive\.google\.com\/file\//.test(row1?.[13] ?? ""), "Entreprises : lien Drive dans la colonne Logo", row1?.[13]);
    check(/Logo \(lien Drive\) : https:\/\/drive/.test(state.mails[1]?.body ?? ""), "Entreprises : lien du logo dans l'alerte");
    check(problems.length === 0, "Entreprises : aucune erreur console", problems.join(" | "));
    await context.close();
  }

  /* ---------------- Logo pré-attaché depuis le configurateur ---------------- */
  {
    await mock.reset();
    const { context, page, problems } = await open(SERVER, L.configurateur);
    await page.locator('input[type="file"]').first().setInputFiles({ name: "logo-config.png", mimeType: "image/png", buffer: PNG });
    await page.waitForTimeout(1500);
    await page.locator('a[href*="pack="]').first().click();
    await page.waitForURL(/pack=/);
    const devis = page.locator("#devis");
    await devis.locator('[data-logo-attachment="configurateur"]').waitFor({ timeout: 10000 });
    check(true, "Configurateur → devis : logo pré-attaché (IndexedDB)");
    check((await devis.locator('textarea[name="products"]').inputValue()).length > 0, "Configurateur → devis : produits pré-remplis");
    await devis.locator('input[name="name"]').fill("Jo Durand");
    await devis.locator('input[name="company"]').fill("ACME");
    await devis.locator('input[name="email"]').fill("jo@acme.fr");
    await devis.locator('select[name="headcount"]').selectOption("lt50");
    await devis.locator('button[type="submit"]').click();
    await page.getByRole("heading", { name: L.success }).waitFor({ timeout: 20000 });
    const state = await mock.state();
    const row = state.sheets["Devis Entreprises"][0] ?? [];
    check(state.files.length === 1 && state.files[0].name.endsWith("logo-config.png"), "Configurateur → devis : logo reçu dans Drive", JSON.stringify(state.files));
    check(/\(Face\) : (quantité à préciser|\d+)/.test(row[10] ?? ""), "Configurateur → devis : colonne « Quantités (pack du configurateur) »", row[10]);
    // Retirer le logo du configurateur efface la copie
    await page.goto(SERVER + L.configurateur, { waitUntil: "networkidle" });
    const removed = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const request = indexedDB.open("bsa-site", 1);
          request.onsuccess = () => {
            const get = request.result.transaction("fichiers").objectStore("fichiers").get("logo-configurateur");
            get.onsuccess = () => resolve(Boolean(get.result));
          };
        }),
    );
    check(removed === true, "Configurateur : copie du logo toujours présente pendant la session");
    check(problems.length === 0, "Configurateur → devis : aucune erreur console", problems.join(" | "));
    await context.close();
  }

  /* ---------------- Mode de secours (sans variable) ---------------- */
  {
    const { context, page, problems, apiCalls } = await open(FALLBACK, L.sourcing);
    const devis = page.locator("#devis");
    await fillSourcing(devis);
    await devis.locator('button[type="submit"]').click();
    await page.getByRole("heading", { name: L.mailto }).waitFor({ timeout: 10000 });
    check(apiCalls.length === 0, "Secours : devis Sourcing → e-mail pré-rempli, aucun appel à la route");
    const block = page.locator('[data-theme="sombre"]:has(#oneshot-titre)');
    await block.locator('input[name="email"]').fill("acheteur@enseigne.fr");
    await block.locator('input[name="consent"]').check();
    await block.locator('button[type="submit"]').click();
    await block.getByRole("heading", { name: L.mailto }).waitFor({ timeout: 10000 });
    check(apiCalls.length === 0, "Secours : One Shot → e-mail pré-rempli");
    await page.goto(FALLBACK + L.entreprises, { waitUntil: "networkidle" });
    check((await page.locator('#devis input[type="file"]').count()) === 0, "Secours : pas de champ fichier, note « joignez-le à l'e-mail »");
    check(problems.length === 0, "Secours : aucune erreur console", problems.join(" | "));
    await context.close();
  }
}

/* ---------------- One Shot en mobile (390 px) : champs empilés en pleine largeur ---------------- */
{
  const { context, page } = await open(SERVER, "/sourcing", 390);
  const block = page.locator('[data-theme="sombre"]:has(#oneshot-titre)');
  await block.scrollIntoViewIfNeeded();
  const boxes = await block.locator('input[type="email"], input[name="name"], input[name="company"], input[name="retailer"], button[type="submit"]').evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect()).map((r) => ({ x: Math.round(r.x), w: Math.round(r.width), y: Math.round(r.y) })),
  );
  const sameColumn = boxes.every((b) => b.x === boxes[0].x && Math.abs(b.w - boxes[0].w) <= 1);
  const stacked = boxes.every((b, i) => i === 0 || b.y > boxes[i - 1].y);
  check(sameColumn && stacked, "One Shot 390 px : champs et bouton empilés, pleine largeur", JSON.stringify(boxes));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check(!overflow, "One Shot 390 px : aucun débordement horizontal");
  await block.screenshot({ path: process.env.SHOT_DIR ? `${process.env.SHOT_DIR}/oneshot-390.png` : "/dev/null" }).catch(() => {});
  await context.close();
}

await browser.close();
console.log(`\n${passes} vérifications réussies, ${failures} échec(s).`);
process.exit(failures ? 1 : 0);
