// Vitesse de la machine à offres (Playwright), sur un build de PRODUCTION, en mémoire, avec 2 500 ms par appel au script :
//   npm run mock:offres
//   OFFRES_ENV_FICHIER=/tmp/gestion.env npm run offres:mot-de-passe        (mot-de-passe-de-test)
//   (variables de /tmp/gestion.env) export OFFRES_STOCKAGE=memoire OFFRES_MEMOIRE_URL=http://localhost:4020/exec
//   npx next build && OFFRES_LATENCE_MS=2500 npx next start -p 3100        (relancer `next start` avant chaque mesure : cache vide)
//   PLAYWRIGHT=~/outils-doc/node_modules node tests/offres/vitesse.mjs [http://localhost:3100]
// SEUILS=non : mesure sans juger. Rend un tableau : durée vue par la personne, et appels au script (avant / après l'affichage).
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");
const BASE = process.argv[2] ?? "http://localhost:3100";
const FAUX = process.env.MOCK_URL ?? "http://localhost:4020";
const MOT_DE_PASSE = process.env.MOT_DE_PASSE ?? "mot-de-passe-de-test";
const faux = async (chemin, corps) => (await fetch(FAUX + chemin, corps ? { method: "POST", body: JSON.stringify(corps) } : undefined)).json();
const pause = (ms) => new Promise((suite) => setTimeout(suite, ms));

const mesures = [];
const echecs = [];
let tranquille = false;
/** Attend que le script ne reçoive plus rien pendant 3,2 s (un appel arrive au script après ses 2,5 s de latence). */
async function calme() {
  if (tranquille) return;
  let avant = -1;
  for (;;) {
    const n = (await faux("/__appels")).length;
    if (n === avant) return void (tranquille = true);
    avant = n;
    await pause(3200);
  }
}
/**
 * `declencher` lance l'action ; `selecteur` dit ce qui doit apparaître. L'heure est prise DANS la page (premier dessin où
 * l'élément est là), pas à travers Playwright.
 */
async function mesurer(nom, seuil, page, declencher, condition, argument) {
  await calme();
  await faux("/__appels", {});
  const depart = Date.now();
  tranquille = false;
  await declencher();
  await page.waitForFunction(condition, argument, { polling: "raf", timeout: 40_000 });
  const fin = await page.evaluate(() => Date.now());
  const debut = (await page.evaluate(() => window.__clic).catch(() => null)) ?? depart;
  const ms = fin - Math.max(debut, depart);
  const avant = (await faux("/__appels")).filter(([, heure]) => heure <= fin).length;
  await calme();
  const tous = await faux("/__appels");
  mesures.push({ action: nom, ms, objectif: seuil ?? "", "appels avant": avant, "appels après": tous.length - avant, actions: tous.map(([a]) => a).join(" ") });
  if (seuil && ms > seuil && process.env.SEUILS !== "non") echecs.push(`${nom} : ${ms} ms (objectif ${seuil})`);
}
const h1 = (texte) => [...document.querySelectorAll("h1")].some((e) => e.checkVisibility() && e.textContent.trim() === texte);

await faux("/__raz", {});
const { idOffre, magasins, Produits } = await faux("/__etat");
const navigateur = await chromium.launch();
const c = await navigateur.newContext({ viewport: { width: 1440, height: 900 } });
// Heure du clic, gardée d'une page à l'autre.
await c.addInitScript(() => {
  window.__clic = Number(sessionStorage.getItem("clic")) || undefined;
  addEventListener("click", () => sessionStorage.setItem("clic", String((window.__clic = Date.now()))), true);
});
const page = await c.newPage();
await page.goto(`${BASE}/gestion`);
await page.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
await mesurer("Connexion, jusqu'à la liste", null, page, () => page.getByRole("button", { name: "Se connecter" }).click(), () => document.querySelectorAll("main li input[type=checkbox]").length > 0);

// Une commande, pour avoir quelque chose à ouvrir.
const magasin = await c.newPage();
const lien = `${BASE}/offres?o=${idOffre}&m=${magasins[0]}`;
await mesurer("Magasin : ouvrir l'offre (1re visite)", null, magasin, () => magasin.goto(lien), () => document.querySelectorAll("main li").length > 0);
const autre = await c.newPage();
await mesurer("Magasin : ouvrir l'offre (déjà connue)", null, autre, () => autre.goto(lien), () => document.querySelectorAll("main li").length > 0);
await autre.close();
await magasin.getByRole("button", { name: /^Ajouter un carton/ }).first().click();
await magasin.getByRole("button", { name: "Continuer" }).click();
await magasin.getByLabel("Téléphone portable *").fill("06 99 00 12 34");
await magasin.getByRole("radio", { name: "À 30 jours" }).check();
await mesurer("Magasin : commander", 3500, magasin, () => magasin.getByRole("button", { name: "Commander", exact: true }).click(), h1, "Merci, votre commande est enregistrée");
const [bon] = await Promise.all([magasin.waitForEvent("download"), (async () => {
  await faux("/__appels", {});
  await magasin.getByRole("link", { name: "Télécharger le bon de commande" }).click();
})()]);
await bon.path();
mesures.push({ action: "Magasin : télécharger le bon", ms: Date.now() - (await magasin.evaluate(() => window.__clic)), objectif: "", "appels avant": (await faux("/__appels")).length, "appels après": 0, actions: "" });

// Première page visible : l'écran a son titre et sa mise en page, même si les données arrivent plus tard.
await mesurer("Gestion : première page visible", 300, page, () => page.goto(`${BASE}/gestion/commandes`, { waitUntil: "commit" }), h1, "Commandes");
await page.waitForSelector("main li a");
await page.goto(`${BASE}/gestion`);
await page.waitForSelector("main li input[type=checkbox]");
await mesurer("Offres → Commandes", 200, page, () => page.getByRole("link", { name: /^Commandes/ }).click(), () => document.querySelector("main li a[href*='CMD-']")?.checkVisibility());
await mesurer("Commandes → détail", 200, page, () => page.locator("main li a").first().click(), () => [...document.querySelectorAll("h2")].some((e) => e.checkVisibility() && e.textContent === "Le magasin"));
await mesurer("Confirmer une commande", 3500, page, async () => {
  await page.getByRole("button", { name: "Confirmer la commande" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirmer la commande" }).click();
}, () => [...document.querySelectorAll("button")].some((e) => e.checkVisibility() && e.textContent === "Marquer comme livrée" && !e.disabled));
await mesurer("Détail → Offres", 200, page, () => page.getByRole("link", { name: "Offres", exact: true }).click(), () => [...document.querySelectorAll("main li input[type=checkbox]")].some((e) => e.closest("li").checkVisibility()));
await mesurer("Offres → Modifier", 200, page, () => page.getByRole("link", { name: /^Modifier/ }).first().click(), () => [...document.querySelectorAll("#champ-nom")].some((e) => e.checkVisibility() && e.value));
await page.goto(`${BASE}/gestion`);
await page.waitForSelector("main li input[type=checkbox]");
await mesurer("Cocher un produit", 100, page, () => page.locator("main li label").first().click(), () => !document.querySelector("main li input[type=checkbox]").checked);
await mesurer("Préparer l'envoi", null, page, () => page.getByRole("button", { name: /^Préparer l'envoi/ }).click(), () => document.querySelector("#objet")?.checkVisibility());
const brouillon = (await faux("/__etat")).Offres.find((o) => o.Statut === "Brouillon").ID;
for (const nom of ["PDF de l'offre", "PDF de l'offre (2e fois)", "Fiche PDF d'un produit"]) {
  await calme();
  await faux("/__appels", {});
  const depart = Date.now();
  tranquille = false;
  const r = await c.request.get(nom.startsWith("Fiche") ? `${BASE}/api/gestion/fiche/${Produits[0].ID}` : `${BASE}/api/offres/pdf/${brouillon}/BSA_Offres_de_la_semaine.pdf`);
  if (!r.ok()) echecs.push(`${nom} : ${r.status()}`);
  const appels = await faux("/__appels");
  mesures.push({ action: nom, ms: Date.now() - depart, objectif: "", "appels avant": appels.length, "appels après": 0, actions: appels.map(([a]) => a).join(" ") });
}
await navigateur.close();
console.table(mesures);
echecs.forEach((e) => console.log(" - " + e));
process.exit(echecs.length ? 1 : 0);
