// Formulaire unique de demande (session 12, cahier des pages B et recette F3 / F4) : 8 types, erreurs, confirmations,
// logo, champ piège, double clic, secours. Phase 1 : la route /api/demande envoie au faux Apps Script
// (tests/apps-script/mock-server.mjs) ; phase 2 (MOCK_PLATEFORME=http://localhost:4010) : à la fausse plateforme.
//
// Usage (Playwright n'est pas une dépendance du projet) :
//   MOCK_PORT=4011 node tests/apps-script/mock-server.mjs &
//   APPS_SCRIPT_URL=http://localhost:4011/exec APPS_SCRIPT_SECRET=secret-de-test-assez-long-0123456789 npx next dev
//   PLAYWRIGHT=~/outils-doc/node_modules GAS=http://localhost:4011 node tests/e2e/demande.mjs [URL de base]
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");

const BASE = process.argv[2] ?? "http://localhost:3000";
const GAS = process.env.GAS ?? "http://localhost:4011";
const NB = "\u00a0";
const failures = [];
let checks = 0;
const check = (ok, message) => {
  checks += 1;
  if (!ok) failures.push(message);
};

const gas = async (route, body) => {
  const response = await fetch(`${GAS}${route}`, body ? { method: "POST", body: JSON.stringify(body) } : undefined);
  return response.json().catch(() => ({}));
};
const journal = async () => (await gas("/__journal")).journal ?? (await gas("/__journal"));
const demandes = async () => {
  const entries = await journal();
  return (Array.isArray(entries) ? entries : []).filter((entry) => entry.corps?.form === "demande" || entry.body?.form === "demande");
};
const bodyOf = (entry) => entry.corps ?? entry.body;

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: "fr-FR" });
const consoleErrors = [];

async function open(url) {
  const page = await context.newPage();
  page.on("console", (message) => {
    // Le 502 provoqué volontairement (faux script en panne, recette F4) n'est pas une erreur du site.
    if (message.text().includes("status of 502")) return;
    if (message.type() === "error" || message.type() === "warning") consoleErrors.push(`${url} : ${message.text()}`);
  });
  page.on("pageerror", (error) => consoleErrors.push(`${url} : ${error.message}`));
  await page.goto(`${BASE}${url}`, { waitUntil: "load" });
  // Hydratation : le formulaire est prêt quand son identifiant de demande est posé (effet client).
  await page.waitForLoadState("networkidle", { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(600);
  return page;
}

const form = (page, selector = "#devis") => page.locator(`${selector} form`).first();
const field = (page, name, selector) => form(page, selector).locator(`[name="${name}"]`).first();
const submit = (page, selector) => form(page, selector).locator('button[type="submit"]').click();
const alertText = (page, selector) => form(page, selector).locator('[role="alert"]').first().innerText().catch(() => "");
const confirmation = async (page, selector = "#devis") => {
  await page.locator(`${selector} [data-form-state="succes"]`).waitFor({ timeout: 60_000 });
  return page.locator(`${selector} [data-form-state="succes"]`).innerText();
};
const png = (size) => {
  const header = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([header, Buffer.alloc(size - header.length, 7)]);
};

async function fillDevis(page, company = "BSA Essai") {
  await field(page, "name").fill("Essai Recette");
  await field(page, "company").fill(company);
  await field(page, "email").fill("contact@bsa-company.com");
  await field(page, "headcount").selectOption("250-1000");
  await form(page).locator('input[name="poles"][value="logo"]').check({ force: true });
  await field(page, "products").fill("200 gourdes, 200 sweats");
}

await gas("/__reset", {});
await gas("/__mode", { mode: "success" });

/* ---------- F3 devis : erreurs ---------- */
{
  const page = await open("/entreprises?type=devis#devis");
  await submit(page);
  check((await alertText(page)).includes("Vérifiez les champs signalés."), "devis vide : encadré d'erreur");
  const text = await form(page).innerText();
  for (const message of [
    "Indiquez votre nom.",
    "Indiquez le nom de votre entreprise.",
    "Indiquez votre adresse e-mail.",
    "Choisissez le nombre de salariés.",
    "Choisissez au moins un pôle.",
    `Décrivez votre besoin ou indiquez les produits souhaités (10${NB}caractères au minimum).`,
  ]) {
    check(text.includes(message), `devis vide : « ${message} »`);
  }
  await page.waitForFunction(() => document.activeElement?.getAttribute("name") === "name", null, { timeout: 3000 }).catch(() => {});
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("name"));
  check(focused === "name", `devis vide : focus sur le premier champ (${focused})`);

  // Site web : accepte www.entreprise.fr et https://entreprise.fr/, refuse « entreprise »
  for (const [value, ok] of [["www.entreprise.fr", true], ["https://entreprise.fr/", true], ["entreprise", false]]) {
    await field(page, "companySite").fill(value);
    await field(page, "companySite").blur();
    const has = (await form(page).innerText()).includes(`Adresse du site à vérifier (exemple${NB}: www.entreprise.fr).`);
    check(has === !ok, `site « ${value} » ${ok ? "accepté" : "refusé"}`);
  }
  await field(page, "companySite").fill("");

  // Logo trop lourd, mauvais format
  await form(page).locator('input[type="file"]').setInputFiles({ name: "gros.png", mimeType: "image/png", buffer: png(5 * 1024 * 1024) });
  await form(page).getByText("Fichier trop lourd", { exact: false }).first().waitFor({ timeout: 5000 }).catch(() => {});
  check((await form(page).innerText()).includes(`Fichier trop lourd (3${NB}Mo max)`), "logo de 5 Mo refusé");
  await form(page).locator('input[type="file"]').setInputFiles({ name: "doc.docx", mimeType: "application/msword", buffer: Buffer.from("PK\u0003\u0004test") });
  await form(page).getByText("Format non accepté", { exact: false }).first().waitFor({ timeout: 5000 }).catch(() => {});
  check((await form(page).innerText()).includes(`Format non accepté${NB}:`), "fichier .docx refusé");

  // Changement de type : champs et annonce
  await form(page).locator('input[name="requestType"][value="rappel"]').check({ force: true });
  const live = await page.locator('#devis [role="status"][aria-live="polite"]').first().innerText();
  check(live.includes(`Formulaire mis à jour${NB}: Être rappelé.`), `annonce du changement de type (${live})`);
  check((await field(page, "headcount").count()) === 0, "rappel : pas de tranche de salariés");
  check((await field(page, "moment").count()) === 1, "rappel : champ « Moment souhaité pour l'appel »");
  await page.close();
}

/* ---------- F3 / F4 devis complet avec logo PNG de 1 Mo ---------- */
{
  const before = (await demandes()).length;
  const page = await open("/entreprises?pole=logo&utm_source=test&utm_campaign=recette#devis");
  await fillDevis(page);
  await form(page).locator('input[type="file"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png(1024 * 1024) });
  // Double clic rapide : une seule demande
  await form(page).locator('button[type="submit"]').dblclick();
  const text = await confirmation(page);
  check(text.includes("Demande reçue."), "devis : « Demande reçue. »");
  check(text.includes("Votre interlocuteur vous répond par e-mail."), "devis : texte de confirmation");
  check(text.includes("07 44 79 32 41"), "devis : ligne téléphone");
  check(!/48|heure|jour/.test(text.replace("du lundi au vendredi", "")), "devis : aucun délai annoncé");
  const after = await demandes();
  check(after.length === before + 1, `devis : une seule demande reçue (${after.length - before})`);
  const body = bodyOf(after.at(-1) ?? {});
  check(body?.fields?.type === "Devis", "devis : type « Devis » dans le Sheet");
  check(String(body?.objet ?? "").startsWith("Demande du site · Devis · BSA Essai · "), `devis : objet (${body?.objet})`);
  check(String(body?.corps ?? "").includes(`Données complètes${NB}:`), "devis : corps avec le JSON complet");
  check(body?.fields?.utm === "source=test · campaign=recette", `devis : utm (${body?.fields?.utm})`);
  check(body?.fields?.arrivee === "/entreprises", `devis : page d'arrivée (${body?.fields?.arrivee})`);
  check(Boolean(body?.logo), "devis : logo transmis au script");
  await page.close();
}

/* ---------- F3 catalogue ---------- */
{
  const page = await open("/entreprises/catalogue-a-vos-couleurs");
  const sel = "#formulaire";
  await field(page, "name", sel).fill("Essai Recette");
  await field(page, "company", sel).fill("BSA Essai");
  await field(page, "email", sel).fill("contact@bsa-company.com");
  await submit(page, sel);
  check((await form(page, sel).innerText()).includes("Indiquez le site de votre entreprise ou joignez votre logo."), "catalogue : site ou logo");
  await field(page, "companySite", sel).fill("www.bsa-company.com");
  await submit(page, sel);
  const text = await confirmation(page, sel);
  check(text.includes("Demande reçue."), "catalogue : confirmation");
  check((await page.locator(`${sel} [data-form-state="succes"] h2`).count()) === 1, "catalogue : titre de confirmation en h2");
  await page.close();
}

/* ---------- F3 échantillons, rappel, question ---------- */
{
  const page = await open("/entreprises?type=echantillons#devis");
  await field(page, "name").fill("Essai Recette");
  await field(page, "company").fill("BSA Essai");
  await field(page, "email").fill("contact@bsa-company.com");
  await submit(page);
  check((await form(page).innerText()).includes("Indiquez l'adresse de livraison des échantillons."), "échantillons : adresse");
  await page.close();
}
{
  const page = await open("/entreprises?type=rappel#devis");
  await field(page, "name").fill("Essai Recette");
  await field(page, "email").fill("contact@bsa-company.com");
  await submit(page);
  check((await form(page).innerText()).includes("Indiquez un numéro où vous rappeler."), "rappel : téléphone");
  await field(page, "phone").fill("07 44 79 32 41");
  await submit(page);
  check((await confirmation(page)).includes("Votre interlocuteur vous rappelle au numéro indiqué."), "rappel : confirmation");
  await page.close();
}
{
  const page = await open("/entreprises?type=question#devis");
  await field(page, "email").fill("contact@bsa-company.com");
  await submit(page);
  check((await form(page).innerText()).includes("Écrivez votre question."), "question : texte obligatoire");
  await page.close();
}

/* ---------- F3 objet sur mesure ---------- */
{
  const page = await open("/entreprises/sur-mesure#demande");
  const sel = "#demande";
  check((await form(page, sel).innerText()).includes(`Un fichier${NB}: croquis, photo ou logo`), "sur mesure : libellé du fichier");
  await field(page, "name", sel).fill("Essai Recette");
  await field(page, "company", sel).fill("BSA Essai");
  await field(page, "email", sel).fill("contact@bsa-company.com");
  await submit(page, sel);
  check((await form(page, sel).innerText()).includes("Décrivez l'objet souhaité."), "sur mesure : description");
  await page.close();
}

/* ---------- F3 accès à l'espace client : même message ---------- */
{
  const texts = [];
  for (const email of ["contact@bsa-company.com", "inconnu@example.com"]) {
    const page = await open("/entreprises/mon-espace");
    await field(page, "email", "#acces").fill(email);
    await submit(page, "#acces");
    texts.push(await confirmation(page, "#acces"));
    await page.close();
  }
  check(texts[0] === texts[1], "espace client : même message pour une adresse connue et inconnue");
}

/* ---------- F3 champ piège ---------- */
{
  const before = (await demandes()).length;
  const page = await open("/entreprises?type=question#devis");
  await field(page, "email").fill("contact@bsa-company.com");
  await field(page, "message").fill("Question de recette, champ piège rempli.");
  await page.evaluate(() => {
    const input = document.querySelector('#devis input[name="website"]');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(input, "robot");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await submit(page);
  check((await confirmation(page)).includes("Demande reçue."), "champ piège : confirmation affichée");
  check((await demandes()).length === before, "champ piège : rien reçu");
  await page.close();
}

/* ---------- F4 secours en panne puis « Réessayer » (même identifiant), réseau ---------- */
{
  await gas("/__mode", { mode: "error" });
  const page = await open("/entreprises?type=question#devis");
  const requests = [];
  page.on("request", (request) => requests.push(request.url()));
  await field(page, "email").fill("contact@bsa-company.com");
  await field(page, "message").fill("Question de recette, envoi en échec puis réessai.");
  await submit(page);
  await page.locator('#devis [role="alert"]').waitFor({ timeout: 60_000 });
  const alert = await alertText(page);
  check(alert.includes("L'envoi n'a pas fonctionné. Vos réponses sont conservées"), "erreur générale affichée");
  check((await field(page, "message").inputValue()).includes("Question de recette"), "valeurs conservées après erreur");
  await gas("/__mode", { mode: "success" });
  const before = (await demandes()).length;
  await page.getByRole("button", { name: "Réessayer" }).click();
  check((await confirmation(page)).includes("Demande reçue."), "réessai : confirmation");
  const all = await demandes();
  const ids = all.map((entry) => bodyOf(entry)?.fields?.identifiant);
  check(all.length >= before + 1, "réessai : demande reçue");
  // Même identifiant aux deux tentatives
  const last = ids.at(-1);
  check(ids.filter((id) => id === last).length === 2, `réessai : même identifiant aux deux tentatives (${ids.filter((id) => id === last).length})`);
  const external = requests.filter((url) => !url.startsWith(BASE) && !url.startsWith("data:") && !url.startsWith("blob:"));
  check(external.length === 0, `aucun appel du navigateur hors du site (${external.slice(0, 3).join(", ")})`);
  check(requests.filter((url) => url.includes("/api/demande")).length >= 1, "envoi par /api/demande");
  await page.close();
}

/* ---------- EN ---------- */
{
  const page = await open("/en/business?type=devis#devis");
  await field(page, "name").fill("Test Run");
  await field(page, "company").fill("BSA Essai");
  await field(page, "email").fill("contact@bsa-company.com");
  await field(page, "headcount").selectOption("lt50");
  await form(page).locator('input[name="poles"][value="logo"]').check({ force: true });
  await field(page, "message").fill("Test request in English, please ignore.");
  await submit(page);
  const text = await confirmation(page);
  check(text.includes("Request received.") && text.includes("Your contact at BSA will reply by email."), "EN : confirmation");
  await page.close();
}

/* ---------- 375 px : formulaire sans débordement ---------- */
{
  const page = await context.newPage();
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto(`${BASE}/entreprises#devis`, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 0, `375 px : débordement de ${overflow} px`);
  await page.close();
}

await browser.close();
check(consoleErrors.length === 0, `console : ${consoleErrors.slice(0, 5).join(" | ")}`);
console.log(`${checks} contrôles, ${failures.length} échec(s)`);
for (const failure of failures) console.log(`  ✗ ${failure}`);
process.exit(failures.length ? 1 : 0);
