// Espace /gestion, PDF, deux façons de commander et mails (Playwright). JAMAIS contre le vrai Google Sheet :
//   npm run mock:offres
//   OFFRES_ENV_FICHIER=/tmp/gestion.env npm run offres:mot-de-passe     (mot de passe de test : mot-de-passe-de-test)
//   (variables de /tmp/gestion.env) OFFRES_STOCKAGE=memoire OFFRES_MEMOIRE_URL=http://localhost:4020/exec npx next start -p 3100   (après npx next build)
//   PLAYWRIGHT=~/outils-doc/node_modules OFFRES_SESSION_SECRET=… OFFRES_GESTION_HASH=… node --experimental-strip-types \
//     --import ./tests/offres/charger.mjs tests/offres/gestion-parcours.mjs [http://localhost:3100] [dossier de captures]
// PARTIE=clavier,acces,parcours,pannes,hostiles,fond,coupe,mise,fiche, LARGEURS=375,768,1440, NAVIGATEUR=webkit : à lancer en parallèle, chacune avec son faux
// script et son serveur.
import { createHmac } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { ficheExemple, lirePhoto } from "./exemples.mjs";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const moteurs = require("playwright");
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const pdfjs = await import(require.resolve("pdfjs-dist/legacy/build/pdf.mjs"));
const BASE = process.argv[2] ?? "http://localhost:3100";
const CAPTURES = process.argv[3];
const FAUX = process.env.MOCK_URL ?? "http://localhost:4020";
const MOT_DE_PASSE = process.env.MOT_DE_PASSE ?? "mot-de-passe-de-test";
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true });
const partie = (nom) => !process.env.PARTIE || process.env.PARTIE.split(",").includes(nom);

const echecs = [];
let controles = 0;
const verifier = (ok, message) => {
  controles++;
  if (!ok) echecs.push(message);
};
const net = (texte) => texte.replace(/\s+/g, " ").trim();
const faux = async (chemin, corps) => (await fetch(FAUX + chemin, corps ? { method: "POST", body: JSON.stringify(corps) } : undefined)).json();
const etat = () => faux("/__etat");
const attendre = async (condition, message, delai = 15_000) => {
  const debut = Date.now();
  while (Date.now() - debut < delai) {
    const lu = await condition();
    if (lu) return lu;
    await new Promise((r) => setTimeout(r, 150));
  }
  verifier(false, `attente : ${message}`);
  return null;
};
async function textePdf(octets) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(octets), verbosity: 0 }).promise;
  const pages = [];
  for (let i = 1; i <= doc.numPages; i++) pages.push(net((await (await doc.getPage(i)).getTextContent()).items.map((t) => t.str).join(" ")));
  return pages;
}

const navigateur = await moteurs[process.env.NAVIGATEUR ?? "chromium"].launch();
async function contexte(largeur, options = {}) {
  const c = await navigateur.newContext({ viewport: { width: largeur, height: largeur < 700 ? 812 : 900 }, hasTouch: largeur < 1000, acceptDownloads: true, ...options });
  c.on("page", (page) => {
    page.on("console", (m) => {
      if (["error", "warning"].includes(m.type()) && !/status of (4|5)\d\d|net::ERR_FAILED/.test(m.text()) && !(process.env.NAVIGATEUR === "webkit" && /violet-petit\.svg was preloaded/.test(m.text()))) echecs.push(`console ${largeur} ${page.url()} : ${m.text().slice(0, 300)}`);
    });
    page.on("pageerror", (e) => echecs.push(`erreur ${largeur} ${page.url()} : ${e.message}`));
  });
  return c;
}
/** Portable, que les magasins de démonstration n'ont pas encore, puis paiement. */
const payer = async (page, mode = "À 30 jours") => {
  const portable = page.getByLabel("Téléphone portable *");
  if (!(await portable.inputValue())) await portable.fill("06 99 00 12 34");
  await page.getByRole("radio", { name: mode }).check();
};
const titre1 = (page) => page.locator("h1:visible").first().innerText();
async function connecter(c, chemin = "/gestion") {
  const page = await c.newPage();
  if (process.env.NAVIGATEUR === "webkit") {
    // Safari refuse un cookie « Secure » en http://localhost (build de production) : il est posé ici, sans cet attribut.
    const [name, value] = jeton(plusTard).split(/=(.*)/s);
    await c.addCookies([{ name, value, url: BASE }]);
    await page.goto(BASE + chemin, { waitUntil: "networkidle" });
    return page;
  }
  await page.goto(BASE + chemin, { waitUntil: "networkidle" });
  await page.getByLabel("Mot de passe").fill(MOT_DE_PASSE);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.waitForURL(BASE + chemin);
  await page.waitForLoadState("networkidle");
  return page;
}
/** Fin des écritures en arrière-plan. */
const enregistreDansLeSheet = (page) => page.getByText("Enregistré", { exact: true }).filter({ visible: true }).waitFor();
async function capture(page, nom, options = {}) {
  if (!CAPTURES) return;
  if (options.fullPage) await page.evaluate(() => scrollTo(0, 0)); // l'en-tête fixe reste en haut de l'image
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(CAPTURES, `${nom}.png`), ...options });
}
async function inspecter(page, nom) {
  await page.waitForTimeout(300); // fin des transitions (bouton survolé)
  const mesure = await page.evaluate(() => ({
    debord: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    petites: [...document.querySelectorAll("a, button, input:not([tabindex='-1']):not([type=hidden]), textarea, select")]
      .filter((e) => e.checkVisibility() && !e.closest("[inert]"))
      .map((e) => {
        const cible = e.matches("input") ? (e.closest("label") ?? e) : e;
        const r = cible.getBoundingClientRect();
        return { nom: (e.getAttribute("aria-label") ?? e.textContent ?? e.name).slice(0, 40), l: r.width, h: r.height, texte: getComputedStyle(cible).display === "inline" };
      })
      .filter((c) => !c.texte && (c.h < 43.5 || c.l < 43.5)),
    champs: [...document.querySelectorAll("input:not([type=hidden]):not(.sr-only), textarea, select")].filter((e) => e.checkVisibility() && parseFloat(getComputedStyle(e).fontSize) < 16).length,
  }));
  verifier(mesure.debord <= 0, `${nom} : débordement de ${mesure.debord} px`);
  verifier(mesure.petites.length === 0, `${nom} : zones trop petites ${JSON.stringify(mesure.petites)}`);
  verifier(mesure.champs === 0, `${nom} : ${mesure.champs} champ(s) sous 16 px`);
  await page.evaluate(AXE);
  const axe = await page.evaluate(() => window.axe.run({ exclude: ["iframe"] }, { iframes: false, runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] }));
  // Un lien passé sous la barre fixe au moment de la mesure n'est pas trop petit : sa taille est vérifiée plus haut.
  axe.violations = axe.violations.filter((v) => v.id !== "target-size" || v.nodes.some((n) => !/obscured/.test(n.any[0]?.message)));
  verifier(axe.violations.length === 0, `${nom} : axe ${axe.violations.map((v) => `${v.id} (${v.nodes[0].html.slice(0, 160)} ${v.nodes[0].any[0]?.message ?? ""})`).join(" | ")}`);
}

/* 1. Accès --------------------------------------------------------------------------------------------------------- */
const signature = (texte) => createHmac("sha256", `${process.env.OFFRES_SESSION_SECRET}\n${process.env.OFFRES_GESTION_HASH}`).update(texte).digest("base64url");
const jeton = (fin) => `bsa_gestion=${fin}.${signature(`session:${fin}`)}`;
const plusTard = Math.floor(Date.now() / 1000) + 3600;
async function acces() {
  const { idOffre } = await etat();
  const produit = (await etat()).Produits[0];
  const pages = ["/gestion", "/gestion/produit", `/gestion/produit/${produit.ID}`, "/gestion/envoi", "/gestion/apercu", "/gestion/commandes", "/gestion/commandes/CMD-2026-0001"];
  const routes = [
    ["POST", "/api/gestion/produits", { action: "archiver", id: produit.ID, archive: true }], ["POST", "/api/gestion/photo", {}], ["GET", `/api/gestion/photo/${produit.Photo}`],
    ["POST", "/api/gestion/fiche", {}], ["GET", `/api/gestion/fiche/${produit.ID}`], ["POST", "/api/gestion/offre", { action: "statut", idOffre, de: "Ouverte", vers: "Fermée" }],
    ["GET", "/api/gestion/produits"], ["GET", "/api/gestion/commandes"], ["GET", "/api/gestion/commandes/CMD-2026-0001"], ["POST", "/api/gestion/commandes/CMD-2026-0001", { action: "statut", de: "À confirmer", vers: "Confirmée" }],
    ["POST", "/api/gestion/deconnexion", {}],
  ];
  const bon = jeton(plusTard);
  // Le cache est rempli par une session ouverte : il ne doit rien laisser passer aux autres.
  for (const chemin of ["/api/gestion/produits", "/api/gestion/commandes"]) {
    const r = await fetch(BASE + chemin, { headers: { cookie: bon } });
    verifier(r.ok && (await r.json()).ok, `cache rempli : ${chemin}`);
  }
  const avant = JSON.stringify(await etat());
  const mauvais = {
    "sans cookie": "", "cookie expiré": jeton(Math.floor(Date.now() / 1000) - 60), "cookie falsifié": `${bon.slice(0, -3)}AAA`,
    "date changée": bon.replace(String(plusTard), String(plusTard + 9999)), "cookie vide": "bsa_gestion=", "texte quelconque": "bsa_gestion=oui",
  };
  for (const [cas, cookie] of Object.entries(mauvais)) {
    const headers = { cookie, origin: BASE };
    for (const chemin of pages) {
      const r = await fetch(BASE + chemin, { headers, redirect: "manual" });
      verifier(r.status === 307 && r.headers.get("location").includes("/gestion/connexion"), `${cas} : ${chemin} répond ${r.status}`);
    }
    for (const [method, chemin, corps] of routes) {
      const r = await fetch(BASE + chemin, { method, headers, body: corps && JSON.stringify(corps) });
      verifier(r.status === 401, `${cas} : ${method} ${chemin} répond ${r.status}`);
      verifier(!(await r.text()).includes(produit.Nom), `${cas} : ${method} ${chemin} montre un produit`);
    }
  }
  // Écriture demandée par un autre site, avec un cookie pourtant juste.
  for (const [method, chemin, corps] of routes.filter(([m]) => m === "POST")) {
    for (const origin of ["https://pirate.example", "null", undefined]) {
      const r = await fetch(BASE + chemin, { method, headers: { cookie: bon, ...(origin && { origin }) }, body: JSON.stringify(corps) });
      verifier(r.status === 403, `origine ${origin} : ${chemin} répond ${r.status}`);
    }
  }
  verifier(JSON.stringify(await etat()) === avant, "accès refusés : rien d'écrit");
  const ok = await fetch(`${BASE}/gestion`, { headers: { cookie: bon } });
  const html = await ok.text();
  verifier(ok.status === 200 && /Offre de la semaine/.test(html), "cookie juste : page ouverte");
  verifier(!html.includes(produit.Nom), "la page ne contient aucune donnée : elles viennent des routes protégées");
  verifier(/no-store/.test(ok.headers.get("cache-control")) && ok.headers.get("x-robots-tag") === "noindex, nofollow", `en-têtes de /gestion (${ok.headers.get("cache-control")})`);
  verifier(/<meta name="robots" content="noindex, nofollow"/.test(html), "balise robots");
  verifier(!(await (await fetch(`${BASE}/sitemap.xml`)).text()).includes("gestion"), "absent du sitemap");
  verifier(!(await (await fetch(`${BASE}/`)).text()).includes("/gestion"), "absent de l'accueil");
  verifier((await fetch(`${BASE}/en/gestion`)).status === 404, "pas de version anglaise");
  verifier((await fetch(`${BASE}/gestion/inconnue`, { headers: { cookie: bon } })).status === 404, "page inconnue : 404");
  verifier((await fetch(`${BASE}/api/gestion/commandes`, { headers: { cookie: bon } })).headers.get("cache-control").includes("no-store"), "route no-store");

  // Essais : 8 par adresse, puis même le bon mot de passe est refusé ; une autre adresse passe.
  await faux("/__cache", {});
  const essai = async (motDePasse, ip = "203.0.113.7", origin = BASE) => {
    const r = await fetch(`${BASE}/api/gestion/connexion`, { method: "POST", headers: { origin, "x-forwarded-for": ip }, body: JSON.stringify({ motDePasse }) });
    return { statut: r.status, corps: await r.text(), cookie: r.headers.get("set-cookie") };
  };
  verifier((await essai(MOT_DE_PASSE, "203.0.113.9", "https://pirate.example")).statut === 403, "connexion : origine étrangère refusée");
  const rates = [];
  for (let i = 0; i < 8; i++) rates.push(await essai("faux"));
  const bloque = await essai(MOT_DE_PASSE);
  verifier(rates.every((r) => r.statut === 401) && bloque.statut === 401 && bloque.corps === rates[0].corps && !bloque.cookie, `9e essai bloqué, même réponse (${bloque.statut})`);
  const autre = await essai(MOT_DE_PASSE, "203.0.113.8");
  verifier(autre.statut === 200 && /HttpOnly/i.test(autre.cookie) && /SameSite=lax/i.test(autre.cookie) && /Max-Age=7776000/.test(autre.cookie), `cookie : ${autre.cookie?.replace(/=[^;]+/, "=…")}`);
  await faux("/__cache", {});
}

/* 2. Parcours complet : 6 produits, 2 décochés, préparation, commande, confirmation ------------------------------------ */
const PHOTO = await lirePhoto("paysage", 2400, 90);
const PORTRAIT = await lirePhoto("portrait", 2000, 90);
const fichier = (nom, buffer, mimeType = "image/jpeg") => ({ name: nom, mimeType, buffer });
const lireProduits = async () => (await etat()).Produits;

async function parcours(largeur) {
  await faux("/__raz", {});
  await faux("/__cache", {});
  const c = await contexte(largeur);
  const anonyme = await c.newPage();
  await anonyme.goto(`${BASE}/gestion`, { waitUntil: "networkidle" });
  verifier((await titre1(anonyme)) === "Espace offres", `${largeur} : connexion`);
  await inspecter(anonyme, `connexion ${largeur}`);
  await anonyme.getByLabel("Mot de passe").fill("mauvais mot de passe");
  await anonyme.getByRole("button", { name: "Afficher" }).click();
  verifier((await anonyme.getByLabel("Mot de passe").getAttribute("type")) === "text", `${largeur} : Afficher`);
  await anonyme.getByRole("button", { name: "Se connecter" }).click();
  await anonyme.getByText("Mot de passe incorrect").waitFor();
  await capture(anonyme, `${largeur}-01-connexion`);
  await anonyme.close();
  const page = await connecter(c);

  // Archiver les 6 produits de démonstration, avec « Annuler » puis « Restaurer ».
  await capture(page, `${largeur}-02-liste-demo`, { fullPage: true });
  await page.getByRole("button", { name: /^Archiver/ }).first().click();
  await page.getByRole("button", { name: "Annuler" }).click();
  await attendre(async () => (await page.getByRole("button", { name: /^Archiver/ }).count()) === 6, "archivage annulé");
  for (let i = 0; i < 6; i++) await page.getByRole("button", { name: /^Archiver/ }).first().click();
  await page.getByText("Ajoutez votre premier produit").waitFor();
  verifier(await page.getByRole("button", { name: /^Préparer l'envoi/ }).isDisabled(), `${largeur} : préparer désactivé à zéro`);
  await attendre(async () => (await lireProduits()).every((p) => p["Archivé"] === "OUI"), "6 produits archivés dans le Sheet");
  await capture(page, `${largeur}-03-liste-vide`);
  await inspecter(page, `liste vide ${largeur}`);
  await page.getByRole("button", { name: /^Voir les produits archivés/ }).click();
  verifier((await page.getByRole("button", { name: /^Restaurer/ }).count()) === 6, `${largeur} : 6 à restaurer`);

  // Ajout de 6 produits.
  for (let i = 1; i <= 6; i++) {
    await page.goto(`${BASE}/gestion/produit`, { waitUntil: "networkidle" });
    if (i === 1) {
      await page.getByRole("button", { name: "Enregistrer" }).click();
      verifier((await page.getByText("Ajoutez une photo.").count()) === 1 && (await page.locator("[aria-invalid=true]").count()) === 4, `${largeur} : erreurs sous les champs`);
      await inspecter(page, `produit, erreurs ${largeur}`);
      await capture(page, `${largeur}-04-produit-erreurs`, { fullPage: true });
    }
    await page.locator("#photo-principale").setInputFiles(fichier("photo.jpg", i === 2 ? PORTRAIT : PHOTO));
    await page.getByRole("button", { name: "Changer la photo" }).waitFor();
    await page.getByLabel("Nom du produit").fill(`Produit parcours ${i}`);
    await page.getByLabel("Prix HT la pièce").fill(i === 1 ? "3,49" : i === 2 ? "2.5" : `${i},10`);
    await page.getByLabel("Pièces par carton").fill("48");
    await page.getByLabel("Minimum (cartons)").fill("4");
    if (i === 2) {
      await page.getByLabel("TVA").selectOption("55");
      const [de, a] = [page.getByLabel("Délai de livraison, de"), page.getByLabel("Délai de livraison, à")];
      verifier((await de.inputValue()) === "7" && (await a.inputValue()) === "10" && (await page.getByText("Paiement").count()) === 0, `${largeur} : délai proposé, plus de paiement`);
      const boite = await de.boundingBox();
      verifier(boite.width === 96 && boite.height === 48 && (await de.getAttribute("inputmode")) === "numeric", `${largeur} : champ du délai ${JSON.stringify(boite)}`);
      for (const [min, max, message] of [["0", "10", "Indiquez un délai entre 1 et 120 jours."], ["12", "10", "Le premier nombre doit être le plus petit."]]) {
        await de.fill(min);
        await a.fill(max);
        await page.getByRole("button", { name: "Enregistrer" }).click();
        await page.getByText(message).waitFor();
        verifier((await page.evaluate(() => document.activeElement.id)) === "champ-livraisonMin", `${largeur} : focus sur le délai`);
      }
      await inspecter(page, `délai, erreur ${largeur}`);
      await capture(page, `${largeur}-04b-delai-erreur`, { fullPage: true });
      await de.fill("2");
      await a.fill("2");
    }
    if (i === 1) {
      verifier(net(await page.getByText("Le carton :").innerText()) === "Le carton : 167,52 € HT. Commande minimum : 670,08 € HT.", `${largeur} : calcul en direct`);
      await page.getByLabel(/^Prix de vente conseillé/).fill("3");
      await page.getByText(/le magasin perd/).waitFor();
      await page.getByLabel(/^Prix de vente conseillé/).fill("6,99");
      verifier((await page.getByText(/^Marge du magasin/).innerText()).replace(/\s/g, " ") === "Marge du magasin : 2,34 € HT par pièce", `${largeur} : marge`);
      await page.getByLabel("Description courte").fill("Une phrase de description.");
      await page.getByLabel("Caractéristiques").fill("Dimensions : 6 cm\nMatière : bois");
      await page.locator("#photo-2").setInputFiles(fichier("deux.png", PORTRAIT));
      await page.getByLabel("Légende").fill("Vu de côté");
      await attendre(async () => (await page.getByRole("status").allInnerTexts()).every((t) => !/photo/.test(t)), "photos envoyées");
      // Rechargement : rien n'est perdu.
      await page.reload({ waitUntil: "networkidle" });
      verifier((await page.getByLabel("Nom du produit").inputValue()) === "Produit parcours 1" && (await page.getByLabel("Légende").first().inputValue()) === "Vu de côté", `${largeur} : saisie gardée après rechargement`);
      await page.getByText("Votre saisie non enregistrée a été retrouvée.").waitFor();
      await inspecter(page, `produit ${largeur}`);
      await capture(page, `${largeur}-05-produit`, { fullPage: true });
      await capture(page, `${largeur}-05-produit-ecran`);
      // Quitter : fenêtre du site, par un lien puis par Retour.
      await page.getByRole("link", { name: "Commandes" }).click();
      await page.getByRole("dialog").waitFor();
      await inspecter(page, `quitter ${largeur}`);
      await capture(page, `${largeur}-06-quitter`);
      await page.getByRole("button", { name: "Rester sur la page" }).click();
      await page.goBack().catch(() => {});
      await page.getByRole("dialog").waitFor();
      await page.keyboard.press("Escape");
      verifier((await page.getByLabel("Nom du produit").inputValue()) === "Produit parcours 1", `${largeur} : rester garde la saisie`);
      const [onglet] = await Promise.all([c.waitForEvent("page"), page.getByRole("button", { name: "Voir la fiche PDF" }).click()]);
      await onglet.close();
    }
    await attendre(async () => (await page.getByRole("status").allInnerTexts()).every((t) => !/photo/.test(t)), "photo envoyée");
    if (i === 1) await page.getByRole("button", { name: "Enregistrer" }).dblclick();
    else await page.getByRole("button", { name: "Enregistrer" }).click();
    await page.waitForURL(`${BASE}/gestion`);
    await page.getByText(`Produit parcours ${i}`).waitFor();
    // Sa photo aussi, sans recharger la page.
    const vignette = page.locator("main:visible li").filter({ hasText: `Produit parcours ${i}` }).locator("img");
    await attendre(() => vignette.evaluateAll((l) => l.length === 1 && l[0].complete && l[0].naturalWidth > 0), `photo de « Produit parcours ${i} » dans la liste, sans recharger`);
    // La liste l'a déjà ; un vrai rechargement attend qu'il soit dans le Sheet.
    await enregistreDansLeSheet(page);
  }
  const produits = (await lireProduits()).filter((p) => p.Nom.startsWith("Produit parcours"));
  verifier(produits.length === 6, `${largeur} : double appui sur Enregistrer, ${produits.length} produits`);
  verifier(produits[0]["Photo 2"] && produits[0]["Légende 2"] === "Vu de côté", `${largeur} : photo supplémentaire enregistrée`);

  verifier(produits.every((p) => p.Paiement === "À 30 jours") && produits[1]["Livraison min (jours)"] === 2 && produits[1]["Livraison max (jours)"] === 2, `${largeur} : délai et paiement dans le Sheet`);
  const liste = net(await page.locator("main:visible").innerText());
  verifier(liste.includes("carton de 48 · livraison 7 à 10 jours") && liste.includes("carton de 48 · livraison 2 jours") && !/paiement/i.test(liste), `${largeur} : délai dans la liste`);

  // 2 décochés.
  await page.waitForLoadState("networkidle");
  for (const i of [3, 5]) await page.locator("label").filter({ has: page.getByRole("checkbox", { name: `Dans l'offre : Produit parcours ${i}` }) }).click();
  verifier(net(await page.getByText(/sélectionnés? sur/).innerText()) === "4 produits sélectionnés sur 6", `${largeur} : compteur`);
  await inspecter(page, `liste ${largeur}`);
  await capture(page, `${largeur}-07-liste`, { fullPage: true });
  await page.getByRole("button", { name: "Préparer l'envoi (4 produits)" }).click();
  await page.waitForURL(`${BASE}/gestion/envoi`);
  await page.waitForLoadState("networkidle");
  verifier((await page.getByLabel("Objet").inputValue()).replace(/\s/g, " ") === "4 produits en stock cette semaine, livraison franco", `${largeur} : objet proposé`);
  const cadre = page.frameLocator('iframe[title="Aperçu du mail"]');
  const mail = net(await cadre.locator("body").innerText());
  verifier([1, 2, 4, 6].every((i) => mail.includes(`Produit parcours ${i}`)) && ![3, 5].some((i) => mail.includes(`Produit parcours ${i}`)), `${largeur} : 4 produits dans le mail`);
  verifier(mail.includes("3,49 € HT la pièce") && mail.includes("Carton de 48 pièces : 167,52 € HT") && mail.includes("Minimum 4 cartons : 670,08 € HT"), `${largeur} : montants du mail`);
  verifier(mail.includes("Livraison franco sous 7 à 10 jours") && mail.includes("Livraison franco sous 2 jours") && mail.includes("Paiement au choix : à la commande, à la livraison ou à 30 jours."), `${largeur} : délais et paiement du mail`);
  await page.getByLabel("Introduction").fill("Bonjour <b>à tous</b>,\nvoici ma sélection.");
  await page.getByLabel("Objet").click();
  await page.getByText("Enregistré", { exact: true }).filter({ visible: true }).waitFor();
  await page.waitForTimeout(600);
  verifier((await cadre.locator("body").innerText()).includes("<b>à tous</b>"), `${largeur} : introduction échappée`);
  await page.waitForTimeout(1500);
  await mesurerApercu(page, largeur);
  await inspecter(page, `envoi ${largeur}`);
  await capture(page, `${largeur}-08-envoi`, { fullPage: true });
  await page.getByText("Ordinateur", { exact: true }).click();
  await page.waitForTimeout(800);
  await capture(page, `${largeur}-09-envoi-ordinateur`);
  // Onglets de l'aperçu, à la souris puis au clavier.
  await page.getByRole("tab", { name: "PDF" }).click();
  verifier(net(await page.getByRole("tabpanel").innerText()).includes("La pièce jointe : bon de commande et fiches produits"), `${largeur} : texte de l'onglet PDF`);
  verifier((await page.getByRole("link", { name: "Télécharger" }).count()) === 1 && (await page.getByRole("tabpanel").count()) === 1, `${largeur} : onglet PDF`);
  await capture(page, `${largeur}-09-envoi-pdf`);
  await page.keyboard.press("ArrowRight");
  verifier(await page.getByRole("tab", { name: "Page de commande" }).evaluate((e) => e === document.activeElement && e.ariaSelected === "true"), `${largeur} : onglets au clavier`);
  await page.getByRole("link", { name: "Ouvrir" }).waitFor();
  await page.waitForTimeout(1000);
  await inspecter(page, `envoi, page de commande ${largeur}`);
  await capture(page, `${largeur}-09-envoi-page`);
  verifier(await page.getByRole("button", { name: "Envoyer un essai par Brevo" }).isVisible() && !(await page.getByRole("button", { name: "Envoyer aux magasins" }).count()), `${largeur} : envoi réel impossible`);
  await page.getByRole("button", { name: "Recevoir un mail de test" }).click();
  await page.getByText("Le mail de test est parti").waitFor({ timeout: 40_000 });
  const mails = (await etat()).mails;
  verifier(mails.length === 1 && mails[0].to === "test@bsa.example" && mails[0].subject.startsWith("[TEST] 4 produits") && mails[0].inlineImages.length === 5, `${largeur} : mail de test ${JSON.stringify(mails.map((m) => [m.to, m.subject, m.inlineImages]))}`);
  const brouillon = (await etat()).Offres.filter((o) => o.Statut === "Brouillon");
  verifier(brouillon.length === 1, `${largeur} : ${brouillon.length} brouillon(s)`);
  const idOffre = brouillon[0].ID;

  // PDF de l'offre.
  const adressePdf = `${BASE}/api/offres/pdf/${idOffre}/BSA_Offres_de_la_semaine.pdf`;
  verifier((await fetch(adressePdf)).status === 404, `${largeur} : PDF d'un brouillon fermé au public`);
  const pages = await textePdf(await (await c.request.get(adressePdf)).body());
  // Quatre produits : bon de commande vierge sur deux pages, puis une fiche par produit.
  const [fiche1, fiche2] = pages.slice(2);
  verifier(/BON DE COMMANDE/.test(pages[0]) && /BON POUR ACCORD/.test(pages[1]), `${largeur} : bon vierge en tête du PDF`);
  verifier(pages.length === 6 && ![3, 5].some((i) => pages.join().includes(`Produit parcours ${i}`)), `${largeur} : PDF de ${pages.length} pages`);
  verifier(/3,49 € HT/.test(fiche1) && /167,52 € HT/.test(fiche1) && /670,08 € HT/.test(fiche1) && /TVA 20 % en sus/.test(fiche1) && /TVA 5,5 % en sus/.test(fiche2), `${largeur} : montants du PDF ${fiche1}`);

  await page.goto(`${BASE}/gestion/apercu`, { waitUntil: "networkidle" });
  verifier((await page.locator("main:visible li").count()) === 4 && (await page.getByRole("button", { name: "Continuer" }).isDisabled()), `${largeur} : aperçu en lecture seule`);
  await inspecter(page, `aperçu ${largeur}`);
  await capture(page, `${largeur}-10-apercu`);

  // Page d'un magasin : fermée tant que l'offre est en brouillon, puis 4 produits.
  const magasin = (await etat()).magasins[0];
  const boutique = await c.newPage();
  const lien = `${BASE}/offres?o=${idOffre}&m=${magasin}`;
  await boutique.goto(lien, { waitUntil: "networkidle" });
  verifier(/réservée aux magasins/.test(await titre1(boutique)), `${largeur} : brouillon invisible pour un magasin`);
  const ouvrir = await c.request.post(`${BASE}/api/gestion/offre`, { headers: { origin: BASE }, data: { action: "statut", idOffre, de: "Brouillon", vers: "Ouverte" } });
  verifier(ouvrir.ok(), `${largeur} : ouverture de l'offre`);
  await boutique.goto(lien, { waitUntil: "networkidle" });
  const vitrine = await boutique.locator("body").innerText();
  verifier((await boutique.locator("main:visible li").count()) === 4 && ![3, 5].some((i) => vitrine.includes(`Produit parcours ${i}`)), `${largeur} : 4 produits pour le magasin`);
  verifier(!/Produit parcours (3|5)/.test(await (await fetch(lien)).text()), `${largeur} : produits décochés absents du HTML`);
  verifier((await fetch(adressePdf)).status === 200, `${largeur} : PDF public une fois l'offre ouverte`);

  // Clic n'importe où entre « – » et « + », y compris sur « carton ».
  const champ = boutique.getByRole("textbox", { name: /^Nombre de cartons/ }).first();
  for (const cible of ["mot", "gauche"]) {
    await boutique.locator("h1").click();
    const boite = await champ.locator("xpath=ancestor::label").boundingBox();
    if (cible === "mot") await boutique.getByText("carton", { exact: true }).first().click();
    else await boutique.mouse.click(boite.x + 6, boite.y + 24);
    const lu = await champ.evaluate((e) => document.activeElement === e && e.selectionStart === 0 && e.selectionEnd === e.value.length && e.value.length > 0);
    verifier(lu, `${largeur} : clic « ${cible} » sélectionne le nombre`);
  }
  await boutique.keyboard.type("4");
  await boutique.getByText("cartons", { exact: true }).first().click();
  await boutique.keyboard.type("5");
  verifier((await champ.inputValue()) === "5", `${largeur} : second clic sur « cartons » remplace le nombre`);
  await champ.fill("4");
  // Détail : en haut, photo entière, focus sur le titre, « Fermer » visible.
  const voir = boutique.getByRole("button", { name: /^Voir le détail/ });
  for (const i of [0, 1]) {
    await voir.nth(i).click();
    await boutique.waitForTimeout(300);
    const vu = await boutique.evaluate(() => {
      const d = document.querySelector("dialog[open]");
      const image = d.querySelector("img").parentElement.getBoundingClientRect();
      const r = d.getBoundingClientRect();
      const fermer = [...d.querySelectorAll("button")].at(-1).getBoundingClientRect();
      return { haut: d.querySelector(".overflow-y-auto").scrollTop, image: image.top >= r.top && image.bottom <= r.bottom, fermer: fermer.bottom <= innerHeight, focus: document.activeElement.id };
    });
    verifier(vu.haut === 0 && vu.image && vu.fermer && vu.focus === "titre-detail", `${largeur} : détail ${JSON.stringify(vu)}`);
    if (i === 0) await capture(boutique, `${largeur}-11-detail`);
    await boutique.locator("dialog .overflow-y-auto").evaluate((e) => e.scrollTo(0, 9999));
    await boutique.getByRole("button", { name: "Fermer" }).click();
  }

  // Bon à signer, puis commande ferme.
  await boutique.getByRole("button", { name: "Continuer" }).click();
  await boutique.getByLabel("E-mail *").fill("achats@magasin.example");
  await boutique.getByLabel("SIRET *").fill("01234567890123");
  await payer(boutique, "À la commande");
  await inspecter(boutique, `deux boutons ${largeur}`);
  await capture(boutique, `${largeur}-12-commande`, { fullPage: true });
  await boutique.getByRole("button", { name: "Je préfère un bon de commande à signer" }).dblclick();
  await boutique.getByRole("heading", { name: "Votre bon de commande est prêt" }).waitFor();
  verifier((await boutique.getByText(/envoyé par mail/).count()) === 0, `${largeur} : envoi annoncé trop tôt`);
  verifier(!/ferme|enregistrée/.test(await boutique.locator("main").innerText()), `${largeur} : un bon à signer n'est pas une commande ferme`);
  await inspecter(boutique, `bon prêt ${largeur}`);
  await capture(boutique, `${largeur}-13-bon-pret`, { fullPage: true });
  const [telechargement] = await Promise.all([boutique.waitForEvent("download"), boutique.getByRole("link", { name: "Télécharger le bon de commande" }).click()]);
  verifier(/^BSA_Bon_de_commande_CMD-\d{4}-0001\.pdf$/.test(telechargement.suggestedFilename()), `${largeur} : nom du fichier ${telechargement.suggestedFilename()}`);
  const bonASigner = (await textePdf(readFileSync(await telechargement.path()))).join(" ");
  verifier(/Cachet et signature/.test(bonASigner) && /À renvoyer signé à raphael@bsa-company.com/.test(bonASigner) && !/Validé en ligne/.test(bonASigner), `${largeur} : bon à signer`);
  verifier(/167,52 €/.test(bonASigner) && /670,08 €/.test(bonASigner), `${largeur} : montants du bon`);
  verifier(/Paiement choisi À la commande/.test(bonASigner), `${largeur} : paiement du bon`);
  await boutique.getByText("Vous allez recevoir votre bon de commande par mail.").waitFor();

  await boutique.getByRole("button", { name: "Revenir aux offres" }).click();
  await boutique.getByRole("textbox", { name: /^Nombre de cartons/ }).first().fill("4");
  await boutique.getByRole("textbox", { name: /^Nombre de cartons/ }).nth(1).fill("6");
  await boutique.getByRole("button", { name: "Continuer" }).click();
  await payer(boutique, "À la livraison");
  await boutique.getByRole("button", { name: "Commander", exact: true }).click();
  await boutique.getByText("Merci, votre commande est enregistrée").waitFor();
  await inspecter(boutique, `merci ${largeur}`);
  await capture(boutique, `${largeur}-14-merci`, { fullPage: true });
  const commandes = await attendre(async () => {
    const { Commandes } = await etat();
    return Commandes.length === 2 && Commandes.every((l) => l["Mail magasin"] === "Envoyé" && l["Mail BSA"] === "Envoyé") && Commandes;
  }, "4 mails envoyés");
  verifier(commandes?.[0].Statut === "En attente de signature" && commandes?.[1].Statut === "À confirmer", `${largeur} : statuts`);
  const partis = (await etat()).mails.slice(1);
  verifier(partis.length === 4 && partis.every((m) => m.to === "test@bsa.example" && m.subject.startsWith("[TEST]")), `${largeur} : mails DEMO vers l'adresse de test ${JSON.stringify(partis.map((m) => [m.to, m.subject]))}`);

  // Un numéro seul n'ouvre rien.
  const numero = commandes[1]["N°"];
  const liens = [`/api/offres/bon/${numero}`, `/api/offres/bon/${numero}?j=`, `/api/offres/bon/${numero}?j=${"A".repeat(43)}`, `/api/offres/bon/${numero}/etat`];
  for (const l of liens) verifier((await fetch(BASE + l)).status === 404, `${largeur} : ${l} ouvert`);
  const autreJeton = (await boutique.getByRole("link", { name: "Télécharger le bon de commande" }).getAttribute("href")).replace(numero, commandes[0]["N°"]);
  verifier((await fetch(BASE + autreJeton)).status === 404, `${largeur} : jeton d'une autre commande`);

  // Prix modifié après coup : ni l'offre, ni la commande, ni le bon ne changent.
  await page.goto(`${BASE}/gestion/produit/${produits[0].ID}`, { waitUntil: "networkidle" });
  await page.getByLabel("Prix HT la pièce").fill("9,99");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.waitForURL(`${BASE}/gestion`);
  verifier(/9,99/.test(await page.locator("main:visible li").filter({ hasText: "Produit parcours 1" }).innerText()), `${largeur} : prix modifié visible tout de suite`);
  await attendre(async () => (await lireProduits()).find((p) => p.Nom === "Produit parcours 1")["Prix HT pièce (centimes)"] === 999, "prix modifié dans le Sheet");
  verifier(/3,49/.test((await (await fetch(lien)).text())), `${largeur} : offre figée`);
  const bon = (await textePdf(await (await c.request.get(`${BASE}/api/offres/bon/${numero}`)).body())).join(" ");
  verifier(/167,52 €/.test(bon) && !/479,52/.test(bon) && /Validé en ligne par/.test(bon), `${largeur} : bon figé`);

  // Commandes : liste, recherche, détail, confirmation, action concurrente.
  await page.goto(`${BASE}/gestion/commandes`, { waitUntil: "networkidle" });
  verifier((await page.locator("main:visible li").count()) === 2 && net(await page.getByRole("link", { name: /^Commandes/ }).innerText()).includes("2"), `${largeur} : 2 commandes à traiter`);
  await inspecter(page, `commandes ${largeur}`);
  await capture(page, `${largeur}-15-commandes`, { fullPage: true });
  await page.getByPlaceholder("Numéro ou magasin").fill("0002");
  verifier((await page.locator("main:visible li").count()) === 1, `${largeur} : recherche`);
  await page.locator("main:visible li a").click();
  await page.waitForURL(/CMD-/);
  await page.waitForLoadState("networkidle");
  const detail = net(await page.locator("main:visible").innerText());
  verifier(detail.includes("Téléphone portable 06 99 00 12 34") && detail.includes("Téléphone du magasin 01 99 00 12 34"), `${largeur} : deux numéros`);
  verifier((await page.locator('main:visible a[href="tel:0699001234"], main:visible a[href="tel:0199001234"]').count()) === 2, `${largeur} : numéros cliquables`);
  verifier(detail.includes("Paiement choisi : à la livraison") && detail.includes("Livraison franco sous 7 à 10 jours"), `${largeur} : paiement et délai du détail`);
  await inspecter(page, `détail commande ${largeur}`);
  await capture(page, `${largeur}-16-commande`, { fullPage: true });
  const second = await c.newPage();
  await second.goto(page.url(), { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Confirmer la commande" }).click();
  await page.getByText("Le magasin sera prévenu par mail.").waitFor();
  await capture(page, `${largeur}-17-confirmer`);
  await page.getByRole("dialog").getByRole("button", { name: "Confirmer la commande" }).click();
  await page.getByRole("button", { name: "Marquer comme livrée" }).waitFor();
  await attendre(async () => /^\[TEST\] Votre commande est confirmée/.test((await etat()).mails.at(-1).subject), "mail de confirmation");
  await page.getByLabel("Mails").getByText("Envoyé").nth(1).waitFor();
  verifier(net(await page.getByRole("link", { name: /^Commandes/ }).innerText()).includes("1"), `${largeur} : une seule à traiter`);
  await second.getByRole("button", { name: "Annuler la commande" }).click();
  await second.getByText("Aucun mail ne part automatiquement").waitFor();
  await second.getByRole("dialog").getByRole("button", { name: "Annuler la commande" }).click();
  await second.getByText("vient d'être modifiée par quelqu'un d'autre").waitFor();
  verifier((await etat()).Commandes[1].Statut === "Confirmée", `${largeur} : seconde action refusée`);
  await capture(second, `${largeur}-18-concurrente`, { fullPage: true });
  await page.getByRole("button", { name: "Marquer comme livrée" }).click();
  await attendre(async () => (await etat()).Commandes[1].Statut === "Livrée", "livrée");

  // Les décochés sont toujours dans la liste.
  await page.goto(`${BASE}/gestion`, { waitUntil: "networkidle" });
  verifier((await page.getByRole("checkbox").count()) === 6 && !(await page.getByRole("checkbox", { name: /parcours 3/ }).isChecked()), `${largeur} : décochés toujours dans la liste`);
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await page.waitForURL(`${BASE}/gestion/connexion`);
  if (process.env.NAVIGATEUR === "webkit") {
    // Même limite de localhost : l'effacement d'un cookie « Secure » y est ignoré.
    await c.clearCookies();
    await page.waitForTimeout(1500);
  }
  await page.goto(`${BASE}/gestion/commandes`);
  verifier(page.url().includes("/gestion/connexion"), `${largeur} : déconnecté`);
  await c.close();
}

/* 3. Pannes : photo, case, mail ---------------------------------------------------------------------------------------- */
async function pannes() {
  await faux("/__raz", {});
  const c = await contexte(375);
  const page = await connecter(c);
  // Case en échec : retour à son état, avec un message.
  await page.route("**/api/gestion/produits", (r) => r.fulfill({ status: 502, json: { ok: false, erreur: "serveur" } }));
  const case1 = page.getByRole("checkbox").first();
  await page.locator("label").filter({ has: page.getByRole("checkbox") }).first().click();
  await page.getByText("Le choix n'a pas été enregistré.").waitFor();
  verifier(await case1.isChecked(), "échec : la case revient à son état");
  await capture(page, "375-20-case-echec");
  await page.unroute("**/api/gestion/produits");
  await page.getByRole("button", { name: "Tout décocher" }).click();
  await attendre(async () => (await lireProduits()).every((p) => p["Sélectionné"] === "NON"), "tout décocher");
  await page.getByRole("button", { name: "Tout cocher" }).click();
  await attendre(async () => (await lireProduits()).every((p) => p["Sélectionné"] === "OUI"), "tout cocher");

  // Photo : format illisible, réseau coupé puis Réessayer, rien de perdu.
  await page.goto(`${BASE}/gestion/produit`, { waitUntil: "networkidle" });
  await page.getByLabel("Nom du produit").fill("Avec panne");
  await page.locator("#photo-principale").setInputFiles(fichier("photo.heic", Buffer.from("ftypheic faux"), "image/heic"));
  await page.getByText("Ce format n'est pas lu par ce navigateur. Ajoutez la photo depuis votre iPhone, ou en JPG.").waitFor();
  await page.route("**/api/gestion/photo", (r) => r.abort());
  await page.locator("#photo-principale").setInputFiles(fichier("photo.jpg", PHOTO));
  await page.getByText("La photo n'est pas partie.").waitFor();
  await inspecter(page, "photo en échec");
  await capture(page, "375-21-photo-echec");
  await page.unroute("**/api/gestion/photo");
  const [requete] = await Promise.all([page.waitForRequest("**/api/gestion/photo"), page.getByRole("button", { name: "Réessayer" }).click()]);
  const envoyee = requete.postDataBuffer();
  if (envoyee) {
    const { width, height, format } = await require(path.resolve("node_modules/sharp"))(envoyee).metadata();
    verifier(format === "jpeg" && Math.max(width, height) === 2000 && Math.abs(width / height - 4 / 3) < 0.01, `photo réduite à ${width} × ${height}`);
  }
  await attendre(async () => (await page.getByText("La photo n'est pas partie.").count()) === 0, "photo renvoyée");
  verifier((await page.getByLabel("Nom du produit").inputValue()) === "Avec panne", "photo : le formulaire est gardé");
  // Serveur : un faux JPEG et une page HTML sont refusés.
  for (const corps of [Buffer.from("<html>"), Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.from("faux")])]) {
    verifier((await c.request.post(`${BASE}/api/gestion/photo`, { headers: { origin: BASE, "content-type": "image/jpeg" }, data: corps })).status() === 400, "faux JPEG accepté");
  }
  // Orientation EXIF respectée (photo d'iPhone tenue droite).
  const sharp = require(path.resolve("node_modules/sharp"));
  const tournee = await sharp(await lirePhoto("paysage", 800, 90)).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  const [autre] = await Promise.all([page.waitForRequest("**/api/gestion/photo"), page.locator("#photo-principale").setInputFiles(fichier("iphone.jpg", tournee))]);
  if (autre.postDataBuffer()) {
    const m = await sharp(autre.postDataBuffer()).metadata();
    verifier(m.height > m.width, `orientation : ${m.width} × ${m.height}`);
  }

  // Mail en panne : commande intacte, « Échec », « Renvoyer », jamais de doublon.
  const { idOffre, magasins } = await etat();
  const boutique = await c.newPage();
  await faux("/__mails", { panne: true });
  await boutique.goto(`${BASE}/offres?o=${idOffre}&m=${magasins[0]}`, { waitUntil: "networkidle" });
  await boutique.getByRole("button", { name: /^Ajouter un carton/ }).first().click();
  await boutique.getByRole("button", { name: "Continuer" }).click();
  await payer(boutique);
  const [requeteCommande] = await Promise.all([boutique.waitForRequest("**/api/offres/commande"), boutique.getByRole("button", { name: "Commander", exact: true }).click()]);
  await boutique.getByText("Merci, votre commande est enregistrée").waitFor();
  await attendre(async () => (await etat()).Commandes[0]?.["Mail BSA"] === "Échec", "mail en échec");
  await boutique.waitForTimeout(9000);
  verifier((await boutique.getByText(/envoyé par mail/).count()) === 0 && (await boutique.getByText("Le mail n'a pas pu partir.").count()) === 1, "mail en échec : aucune annonce d'envoi");
  await faux("/__mails", { panne: false });
  // Requête rejouée telle quelle : même numéro, aucun mail.
  const rejouee = await (await fetch(`${BASE}/api/offres/commande`, { method: "POST", body: requeteCommande.postData() })).json();
  await new Promise((r) => setTimeout(r, 1500));
  let lu = await etat();
  verifier(rejouee.ok && lu.Commandes.length === 1 && lu.mails.length === 0, `requête rejouée : ${lu.Commandes.length} commande, ${lu.mails.length} mail`);
  await page.goto(`${BASE}/gestion/commandes/${rejouee.commande.numero}`, { waitUntil: "networkidle" });
  verifier((await page.getByText("Échec").count()) === 2, "échec visible dans le détail");
  await capture(page, "375-22-mail-echec", { fullPage: true });
  await page.getByRole("button", { name: "Renvoyer : Mail au magasin" }).dblclick();
  await attendre(async () => (await etat()).Commandes[0]["Mail magasin"] === "Envoyé", "mail renvoyé");
  await page.getByRole("button", { name: "Renvoyer : Mail à BSA" }).click();
  await attendre(async () => (await etat()).Commandes[0]["Mail BSA"] === "Envoyé", "alerte renvoyée");
  await fetch(`${BASE}/api/offres/commande`, { method: "POST", body: requeteCommande.postData() });
  await new Promise((r) => setTimeout(r, 1500));
  lu = await etat();
  verifier(lu.mails.length === 2 && lu.Commandes.length === 1, `après renvois : ${lu.mails.length} mails`);
  await page.close();
  await c.close();
}

/* 3 bis. Écritures en arrière-plan, mail coupé, deux magasins à la fois, mise en page ------------------------------------- */
const cases = (page) => page.locator("main:visible label").filter({ has: page.getByRole("checkbox") });
async function fond() {
  await faux("/__raz", {});
  const c = await contexte(1440);
  const page = await connecter(c);
  await cases(page).nth(5).waitFor();
  const enSheet = async () => (await lireProduits()).map((p) => p["Sélectionné"] === "OUI");
  const alEcran = () => page.getByRole("checkbox").evaluateAll((e) => e.map((x) => x.checked));

  // 10 clics rapides, dont plusieurs sur la même case : l'état final du Sheet est celui de l'écran.
  const attendu = await enSheet();
  for (const i of [0, 1, 2, 0, 3, 4, 0, 1, 5, 2]) {
    await cases(page).nth(i).click();
    attendu[i] = !attendu[i];
  }
  verifier(JSON.stringify(await alEcran()) === JSON.stringify(attendu), "10 clics rapides : écran");
  await page.getByText("Enregistré", { exact: true }).filter({ visible: true }).waitFor();
  verifier(JSON.stringify(await enSheet()) === JSON.stringify(attendu), "10 clics rapides : Sheet");
  verifier(JSON.stringify(await alEcran()) === JSON.stringify(attendu), "10 clics rapides : rien ne revient en arrière");

  // « Préparer l'envoi » cliqué pendant un enregistrement lent : l'offre contient bien le dernier choix.
  await page.getByRole("button", { name: "Tout cocher" }).click();
  await page.getByText("Enregistré", { exact: true }).filter({ visible: true }).waitFor();
  await page.route("**/api/gestion/produits", async (r) => {
    if (r.request().method() === "POST") await new Promise((suite) => setTimeout(suite, 1200));
    await r.continue();
  });
  await cases(page).nth(0).click();
  await page.getByRole("button", { name: /^Préparer l'envoi/ }).click();
  verifier(page.url() === `${BASE}/gestion`, "préparer attend la fin des enregistrements");
  await page.waitForURL(`${BASE}/gestion/envoi`);
  await page.getByText("5 produits dans l'offre.").waitFor();
  await page.unroute("**/api/gestion/produits");

  // Archivage et modification refusés : retour à l'état réel, saisie gardée et reprise.
  await page.getByRole("link", { name: "Changer la sélection" }).click();
  await page.waitForURL(`${BASE}/gestion`);
  const panne = (r) => (r.request().method() === "POST" ? r.fulfill({ status: 502, json: { ok: false, erreur: "serveur" } }) : r.continue());
  await page.route("**/api/gestion/produits", panne);
  await page.getByRole("button", { name: /^Archiver/ }).first().click();
  await page.getByRole("alert").filter({ hasText: /pas été/ }).waitFor();
  verifier((await page.getByRole("checkbox").count()) === 6, "archivage en échec : le produit revient");
  const nom = (await lireProduits())[1].Nom;
  await page.getByRole("link", { name: /^Modifier/ }).nth(1).click();
  await page.locator("#champ-nom:visible").fill("DEMO Nom corrigé");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.waitForURL(`${BASE}/gestion`);
  const alerte = page.getByRole("alert").filter({ hasText: "Votre saisie est gardée" });
  await alerte.waitFor();
  verifier((await page.locator("main:visible li").nth(1).innerText()).includes(nom), "modification en échec : l'ancien nom revient");
  await capture(page, "1440-23-modification-echec");
  await page.unroute("**/api/gestion/produits");
  await alerte.getByRole("link", { name: "Reprendre" }).click();
  await page.locator("#champ-nom:visible").waitFor();
  verifier((await page.locator("#champ-nom:visible").inputValue()) === "DEMO Nom corrigé", "modification en échec : saisie retrouvée");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await attendre(async () => (await lireProduits())[1].Nom === "DEMO Nom corrigé", "modification reprise");
  verifier((await page.getByRole("alert").filter({ hasText: /gardée/ }).count()) === 0, "message d'échec effacé après la reprise");

  // Une modification faite à la main dans le Sheet arrive toute seule, en 60 s au plus.
  await page.getByRole("link", { name: "Offres", exact: true }).click();
  await faux("/__case", { onglet: "Produits", ligne: 4, colonne: 2, valeur: "DEMO Changé à la main" });
  const debut = Date.now();
  await page.getByText("DEMO Changé à la main").waitFor({ timeout: 62_000 }).catch(() => verifier(false, "changement à la main absent après 60 s"));
  console.log(`changement à la main visible après ${Math.round((Date.now() - debut) / 1000)} s`);
  await c.close();
}

/** Deux magasins en même temps : chacun ne voit que ses coordonnées, même quand le cache tient les deux. */
async function deuxMagasins() {
  await faux("/__raz", {});
  const { idOffre, magasins, Magasins } = await etat();
  const noms = magasins.slice(0, 2).map((code) => Object.values(Magasins.find((m) => Object.values(m).includes(code))));
  const propres = [0, 1].map((i) => noms[i].filter((v) => typeof v === "string" && v.length > 5 && v !== magasins[i] && !noms[1 - i].includes(v)));
  verifier(propres.every((p) => p.length > 0), "deux magasins : données distinctes à comparer");
  for (let tour = 0; tour < 6; tour++) {
    const lus = await Promise.all([0, 1, 0, 1].map(async (i) => [i, await (await fetch(`${BASE}/api/offres/offre?o=${idOffre}&m=${magasins[i]}`)).text(), await (await fetch(`${BASE}/offres?o=${idOffre}&m=${magasins[i]}`)).text()]));
    for (const [i, donnees, html] of lus) {
      verifier(donnees.includes(propres[i][0]) && ![donnees, html].some((t) => propres[1 - i].some((v) => t.includes(v)) || t.includes(magasins[1 - i])), `deux magasins : mélange (tour ${tour})`);
    }
  }
  const [a, b] = await Promise.all([0, 1].map(async (i) => {
    const c = await contexte(1440);
    const page = await c.newPage();
    await page.goto(`${BASE}/offres?o=${idOffre}&m=${magasins[i]}`);
    await page.getByRole("button", { name: /^Ajouter un carton/ }).nth(i).click();
    await page.getByRole("button", { name: "Continuer" }).click();
    for (const [champ, valeur] of [["Société *", "Test"], ["SIRET *", "01234567890123"], ["Nom du contact *", "Test"], ["Téléphone portable *", "0699001234"], ["E-mail *", `m${i}@magasin.example`], ["Adresse de livraison *", "1 rue"], ["Code postal *", "01000"], ["Ville *", "Ville"]]) await page.getByLabel(champ).fill(valeur);
    await payer(page);
    return page;
  }));
  await Promise.all([a, b].map((p) => p.getByRole("button", { name: "Commander", exact: true }).click()));
  await Promise.all([a, b].map((p) => p.getByRole("heading", { name: "Merci, votre commande est enregistrée" }).waitFor()));
  const { Commandes } = await etat();
  verifier(Commandes.length === 2 && new Set(Commandes.map((x) => x["N°"])).size === 2 && [0, 1].every((i) => Commandes.some((x) => Object.values(x).includes(magasins[i]) && Object.values(x).includes(`m${i}@magasin.example`))), "deux commandes simultanées : une par magasin");
  await a.context().close();
  await b.context().close();
}

/** Arrière-plan coupé : commande confirmée, état du mail visible, « Renvoyer » une seule fois. */
async function mailCoupe() {
  await faux("/__raz", {});
  const { idOffre, magasins, Produits } = await etat();
  const c = await contexte(1440);
  await faux("/__mails", { coupe: true });
  const boutique = await c.newPage();
  await boutique.goto(`${BASE}/offres?o=${idOffre}&m=${magasins[0]}`);
  await boutique.getByRole("button", { name: /^Ajouter un carton/ }).first().click();
  await boutique.getByRole("button", { name: "Continuer" }).click();
  await payer(boutique);
  await boutique.getByRole("button", { name: "Commander", exact: true }).click();
  await boutique.getByRole("heading", { name: "Merci, votre commande est enregistrée" }).waitFor();
  const page = await connecter(c, "/gestion/commandes");
  await page.clock.install();
  await page.locator("main:visible li a").first().click();
  await page.getByRole("button", { name: "Confirmer la commande" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Confirmer la commande" }).click();
  await page.getByRole("button", { name: "Marquer comme livrée" }).waitFor();
  verifier((await page.getByLabel("Mails").getByText("en cours d'envoi").count()) === 2, "mail coupé : « en cours d'envoi »");
  await capture(page, "1440-24-mail-en-cours");
  await page.clock.fastForward(125_000);
  await page.getByRole("button", { name: "Renvoyer : Mail au magasin" }).waitFor();
  verifier((await etat()).Commandes[0].Statut === "Confirmée" && (await etat()).mails.length === 0, "mail coupé : commande confirmée, aucun mail");
  await faux("/__mails", { coupe: false });
  await page.getByRole("button", { name: "Renvoyer : Mail au magasin" }).dblclick();
  await attendre(async () => (await etat()).Commandes[0]["Mail magasin"] === "Envoyé", "mail coupé puis renvoyé");
  await new Promise((r) => setTimeout(r, 1000));
  verifier((await etat()).mails.length === 1, `mail coupé : ${(await etat()).mails.length} mail après deux appuis`);
  verifier(Produits.length === 6, "données de départ");
  await c.close();
}

/** Contenu centré, marges égales, aligné sur l'en-tête, aucun débordement ; et rien ne bouge entre squelette et données. */
async function centre(page, nom, selecteur, largeurMax) {
  const m = await page.evaluate((s) => {
    const e = [...document.querySelectorAll(s)].find((x) => x.checkVisibility());
    const r = e.getBoundingClientRect();
    return { gauche: r.left, droite: document.documentElement.clientWidth - r.right, largeur: r.width, debord: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  }, selecteur);
  verifier(Math.abs(m.gauche - m.droite) <= 1 && m.largeur <= largeurMax + 1 && m.debord <= 0, `centrage, ${nom} : ${JSON.stringify(m)}`);
  return m;
}
async function mesurerApercu(page, largeur) {
  const m = await page.evaluate(() => {
    const cadre = document.querySelector('iframe[title="Aperçu du mail"]').parentElement.getBoundingClientRect();
    const gris = document.querySelector('[aria-label="Contenu du mail"]').getBoundingClientRect();
    const objet = document.querySelector('[aria-label="Contenu du mail"]').previousElementSibling.getBoundingClientRect();
    return { gauche: cadre.left - gris.left, droite: gris.right - cadre.right, filet: [objet.left - gris.left, gris.right - objet.right], hauteur: document.querySelector('section[aria-label="Aperçu"]').getBoundingClientRect().height };
  });
  verifier(Math.abs(m.gauche - m.droite) <= 1 && m.filet.every((x) => Math.abs(x) <= 1), `aperçu du mail centré ${largeur} : ${JSON.stringify(m)}`);
  if (largeur >= 1024) verifier(Math.abs(m.hauteur - Math.max(560, page.viewportSize().height - 105)) <= 1, `hauteur de l'aperçu ${largeur} : ${m.hauteur}`);
}
async function miseEnPage(largeur) {
  await faux("/__raz", {});
  const c = await contexte(largeur);
  const { idOffre, magasins, Produits } = await etat();
  const nue = await c.newPage();
  await nue.goto(`${BASE}/gestion/connexion`, { waitUntil: "networkidle" });
  const col = await nue.locator("main").boundingBox();
  verifier(Math.abs(col.x * 2 + col.width - largeur) <= 1 && Math.abs(col.y * 2 + col.height - nue.viewportSize().height) <= 2, `connexion centrée ${largeur} : ${JSON.stringify(col)}`);
  await capture(nue, `m-${largeur}-connexion`);

  // Écrans des magasins.
  const lien = `${BASE}/offres?o=${idOffre}&m=${magasins[0]}`;
  await nue.goto(`${BASE}/offres?o=inconnue&m=inconnu`, { waitUntil: "networkidle" });
  await centre(nue, `colonne réservée ${largeur}`, "main > div", 640);
  await capture(nue, `m-${largeur}-reservee`);
  await nue.goto(lien, { waitUntil: "networkidle" });
  await centre(nue, `offres ${largeur}`, "main ul", 1200);
  await capture(nue, `m-${largeur}-offres`);
  await nue.getByRole("button", { name: /^Ajouter un carton/ }).first().click();
  await nue.getByRole("button", { name: "Continuer" }).click();
  await nue.getByRole("heading", { name: /^Vérifiez/ }).waitFor();
  await centre(nue, `vérifiez ${largeur}`, 'div[class*="max-w-[1080px]"]', 1080);
  await capture(nue, `m-${largeur}-verifiez`, { fullPage: true });
  await payer(nue);
  await nue.getByRole("button", { name: "Commander", exact: true }).click();
  await nue.getByRole("heading", { name: "Merci, votre commande est enregistrée" }).waitFor();
  await centre(nue, `merci ${largeur}`, 'div[class*="max-w-[640px]"]', 640);
  await capture(nue, `m-${largeur}-merci`, { fullPage: true });
  await nue.close();

  // Gestion : le squelette (données retenues) puis la page, au même endroit.
  const page = await connecter(c);
  const numero = (await etat()).Commandes[0]["N°"];
  const reperes = () => page.evaluate(() => ["header", "main", "h1", "main > div", "main > div.grid > :first-child", "main > div.grid > :last-child", "main > ul", "main > div > ul", "[data-barre] button"].map((s) => { const e = document.querySelector(s); if (!e?.checkVisibility()) return s; const r = e.getBoundingClientRect(); return [s, Math.round(r.left), Math.round(r.top), Math.round(r.width)].join(" "); }));
  for (const [nom, chemin, selecteur, max, pret] of [
    ["liste", "/gestion", "main > div", 800, () => page.getByRole("checkbox").first()],
    ["commandes", "/gestion/commandes", "main > ul", 1120, () => page.locator("main li a").first()],
    ["commande", `/gestion/commandes/${numero}`, "main > div.grid", 1120, () => page.getByRole("heading", { name: "Le magasin" })],
    ["produit", `/gestion/produit/${Produits[0].ID}`, "main > div", 720, () => page.locator("#champ-nom")],
    ["envoi", "/gestion/envoi", "main > div", 1120, () => page.locator("#objet")],
  ]) {
    let ouvrir;
    const feu = new Promise((r) => (ouvrir = r));
    await page.route("**/api/gestion/**", async (r) => (await feu, r.continue()));
    await page.goto(BASE + chemin, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
    const squelette = await reperes();
    await centre(page, `squelette ${nom} ${largeur}`, selecteur, max);
    await capture(page, `m-${largeur}-${nom}-0-squelette`);
    ouvrir();
    await pret().waitFor();
    await page.waitForTimeout(1200);
    const m = await centre(page, `${nom} ${largeur}`, selecteur, max);
    verifier(JSON.stringify(await reperes()) === JSON.stringify(squelette), `rien ne saute, ${nom} ${largeur} : ${JSON.stringify(squelette)} puis ${JSON.stringify(await reperes())}`);
    if (max === 1120 && largeur >= 1024) {
      const bords = await page.evaluate(() => { const d = document.querySelector("header > div"); const r = d.getBoundingClientRect(); const s = getComputedStyle(d); return [r.left + parseFloat(s.paddingLeft), r.right - parseFloat(s.paddingRight)]; });
      verifier(Math.abs(bords[0] - m.gauche) <= 1 && Math.abs(bords[1] - m.gauche - m.largeur) <= 1, `aligné sur l'en-tête, ${nom} ${largeur} : ${bords} / ${m.gauche}`);
    }
    if (nom === "envoi") await mesurerApercu(page, largeur);
    await capture(page, `m-${largeur}-${nom}`);
    await page.unroute("**/api/gestion/**");
  }
  await c.close();
}

/* 4. Données hostiles --------------------------------------------------------------------------------------------------- */
async function hostiles() {
  await faux("/__raz", {});
  const c = await contexte(375);
  const page = await connecter(c);
  let execute = false;
  for (const p of [page]) p.on("dialog", (d) => ((execute = true), d.dismiss()));
  const balise = '"><img src=x onerror=alert(1)><script>alert(1)</script>';
  await page.getByRole("button", { name: "Tout décocher" }).click();
  await enregistreDansLeSheet(page);
  await page.goto(`${BASE}/gestion/produit`, { waitUntil: "networkidle" });
  await page.locator("#photo-principale").setInputFiles(fichier("photo.jpg", PHOTO));
  await page.getByLabel("Nom du produit").fill(balise);
  await page.getByLabel("Prix HT la pièce").fill("999999,99");
  await page.getByLabel("Pièces par carton").fill("10000");
  await page.getByLabel("Minimum (cartons)").fill("999");
  await page.getByLabel("Description courte").fill(`=HYPERLINK("http://x")${balise}`);
  await page.getByLabel("Caractéristiques").fill(`+1+1\n${"Motsansespace".repeat(40)}`);
  await page.getByLabel("Conditionnement").fill(`-1\n@somme\n${balise}\n😀`);
  await attendre(async () => (await page.getByRole("status").allInnerTexts()).every((t) => !/photo/.test(t)), "photo hostile");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.waitForURL(`${BASE}/gestion`);
  await page.getByRole("heading", { name: balise }).waitFor();
  await enregistreDansLeSheet(page);
  const enregistre = (await lireProduits()).at(-1);
  verifier(enregistre.Description.startsWith("'=") && enregistre["Caractéristiques"].startsWith("'+"), "formules neutralisées dans le Sheet");
  await inspecter(page, "liste hostile");
  await capture(page, "375-30-liste-hostile", { fullPage: true });
  await page.getByRole("button", { name: /^Préparer l'envoi/ }).click();
  await page.waitForURL(`${BASE}/gestion/envoi`);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(800);
  verifier((await page.frameLocator('iframe[title="Aperçu du mail"]').locator("script, img[src=x]").count()) === 0, "mail : balises inertes");
  await inspecter(page, "envoi hostile");
  await capture(page, "375-31-envoi-hostile", { fullPage: true });
  const idOffre = (await etat()).Offres.find((o) => o.Statut === "Brouillon").ID;
  const pdf = await c.request.get(`${BASE}/api/offres/pdf/${idOffre}/BSA_Offres_de_la_semaine.pdf`);
  verifier(pdf.status() === 200, "PDF hostile");
  if (CAPTURES) writeFileSync(path.join(CAPTURES, "hostile.pdf"), await pdf.body());

  const { idOffre: ouverte, magasins } = await etat();
  const boutique = await c.newPage();
  boutique.on("dialog", (d) => ((execute = true), d.dismiss()));
  await boutique.goto(`${BASE}/offres?o=${ouverte}&m=${magasins[1]}`, { waitUntil: "networkidle" });
  await boutique.getByRole("button", { name: /^Ajouter un carton/ }).first().click();
  await boutique.getByRole("button", { name: "Continuer" }).click();
  for (const champ of ["Magasin *", "Société *", "Nom du contact *", "Ville *"]) await boutique.getByLabel(champ).fill(`=1+1${balise}`);
  await boutique.getByLabel("SIRET *").fill("01234567890123");
  await boutique.getByLabel("Téléphone portable *").fill("0699001234");
  await boutique.getByLabel("E-mail *").fill("achats@magasin.example");
  await boutique.getByLabel("Code postal *").fill("01000");
  await boutique.getByLabel("Adresse de livraison *").fill("M".repeat(300));
  await boutique.getByLabel("Observations").fill(`${balise}\n${"W".repeat(400)}`);
  await payer(boutique);
  await boutique.getByRole("button", { name: "Commander", exact: true }).click();
  await boutique.getByText("Merci, votre commande est enregistrée").waitFor();
  const lu = await attendre(async () => {
    const e = await etat();
    return e.mails.length === 2 && e;
  }, "mails hostiles");
  verifier(lu?.mails.every((m) => !/<script>|<img src=x/.test(m.htmlBody) && !/\n/.test(m.subject)), "mails : saisies échappées");
  if (CAPTURES && lu) lu.mails.forEach((m, i) => writeFileSync(path.join(CAPTURES, `mail-hostile-${i}.html`), m.htmlBody));
  await page.goto(`${BASE}/gestion/commandes`, { waitUntil: "networkidle" });
  await inspecter(page, "commandes hostiles");
  await page.locator("main:visible li a").first().click();
  await page.waitForURL(/CMD-/);
  await page.waitForLoadState("networkidle");
  await inspecter(page, "détail hostile");
  await capture(page, "375-32-commande-hostile", { fullPage: true });
  const bon = await c.request.get(page.url().replace("/gestion/commandes/", "/api/offres/bon/"));
  verifier(bon.status() === 200, "bon hostile");
  if (CAPTURES) writeFileSync(path.join(CAPTURES, "bon-hostile.pdf"), await bon.body());
  verifier(!execute, "une balise s'est exécutée");
  await c.close();
}

/* 5. Clavier seul : focus toujours visible, case, fenêtre --------------------------------------------------------------- */
async function clavier() {
  await faux("/__raz", {});
  const c = await contexte(1440);
  const page = await c.newPage();
  await page.goto(`${BASE}/gestion`, { waitUntil: "networkidle" });
  const parcourir = async (nom, motif) => {
    for (let i = 0; i < 90; i++) {
      await page.keyboard.press("Tab");
      const actif = await page.evaluate(() => {
        const e = document.activeElement;
        if (e === document.body || e.matches("iframe, nextjs-portal")) return null;
        const marque = (x) => x && (getComputedStyle(x).outlineStyle !== "none" || getComputedStyle(x).boxShadow !== "none");
        return { nom: (e.getAttribute("aria-label") ?? e.labels?.[0]?.textContent ?? e.textContent).trim(), visible: marque(e) || marque(e.nextElementSibling) || marque(e.closest("label")) };
      });
      if (!actif) continue;
      verifier(actif.visible, `clavier, ${nom} : focus invisible sur « ${actif.nom.slice(0, 50)} »`);
      if (motif.test(actif.nom)) return;
    }
    verifier(false, `clavier, ${nom} : ${motif} introuvable`);
  };
  await parcourir("connexion", /^Mot de passe/);
  await page.keyboard.type(MOT_DE_PASSE);
  await page.keyboard.press("Enter");
  await page.waitForURL(`${BASE}/gestion`);
  await page.waitForLoadState("networkidle");
  await parcourir("liste", /^Dans l'offre/);
  await page.keyboard.press("Space");
  await attendre(async () => (await lireProduits())[0]["Sélectionné"] === "NON", "case décochée au clavier");
  await parcourir("liste", /^Préparer l'envoi/);
  await page.keyboard.press("Enter");
  await page.waitForURL(`${BASE}/gestion/envoi`);
  await page.waitForLoadState("networkidle");
  await page.locator("#objet").waitFor();
  await parcourir("envoi", /^Recevoir un mail de test/);
  await page.goto(`${BASE}/gestion/produit`, { waitUntil: "networkidle" });
  await parcourir("produit", /^Nom du produit/);
  await page.keyboard.type("Au clavier");
  await parcourir("produit", /^Enregistrer/);
  await page.keyboard.press("Enter");
  verifier((await page.evaluate(() => document.activeElement.dataset.champ)) === "photo", "clavier : focus sur la première erreur");
  await page.keyboard.press("Shift+Tab");
  await page.getByRole("link", { name: "Commandes" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  verifier((await page.evaluate(() => document.activeElement.textContent)).startsWith("Commandes"), "clavier : focus rendu après la fenêtre");
  await c.close();
}

/* Fiche technique d'un produit : dépôt, erreurs, aperçus, adresse publique, poids de la pièce jointe. ------------------------ */
async function fiche(largeur) {
  await faux("/__raz", {});
  const c = await contexte(largeur);
  const page = await connecter(c);
  const { Produits, idOffre, magasins } = await etat();
  const depot = () => page.locator("#fiche-technique");
  const pdf = (nom, buffer) => ({ name: nom, mimeType: "application/pdf", buffer });
  const ouvrirProduit = (i) => page.goto(`${BASE}/gestion/produit/${Produits[i].ID}`, { waitUntil: "networkidle" });
  const colonne = async (i) => (await etat()).Produits.find((p) => p.ID === Produits[i].ID)["ID fiche technique"];

  await ouvrirProduit(0);
  const bouton = page.getByRole("button", { name: "Ajouter un PDF" });
  verifier((await bouton.boundingBox()).height === 48 && (await page.getByText("Facultatif. 4 Mo maximum.").count()) === 1, `${largeur} : bouton de dépôt`);
  verifier((await bouton.boundingBox()).y > (await page.getByText("Photos supplémentaires").boundingBox()).y, `${largeur} : juste après les photos`);
  await bouton.scrollIntoViewIfNeeded();
  await inspecter(page, `sans fiche ${largeur}`);
  await capture(page, `${largeur}-fiche-1-sans`, { fullPage: true });
  const [choix] = await Promise.all([page.waitForEvent("filechooser"), bouton.click()]);
  await choix.setFiles(pdf("fiche.pdf", Buffer.from("<html>pas un PDF</html>")));
  for (const [message, fichier] of [
    ["Ce fichier n'est pas un PDF.", null],
    ["Ce PDF dépasse 4 Mo.", await ficheExemple({ poids: 4.2 * 1024 * 1024 })],
    ["Ce PDF est protégé ou illisible. Enregistrez-le à nouveau, puis réessayez.", await ficheExemple({ proteger: true })],
  ]) {
    if (fichier) await depot().setInputFiles(pdf("fiche.pdf", fichier));
    await page.getByText(message, { exact: true }).waitFor();
    verifier(await bouton.isVisible(), `${largeur} : ${message}`);
  }
  await inspecter(page, `fiche, erreur ${largeur}`);
  await capture(page, `${largeur}-fiche-2-erreur`, { fullPage: true });
  // Le serveur juge seul, quoi que dise le navigateur ; sans session, rien.
  const poster = (octets, client = c.request) => client.post(`${BASE}/api/gestion/fiche-technique`, { data: octets, headers: { "Content-Type": "application/pdf", Origin: BASE } });
  const faussee = await poster(Buffer.from("faux"));
  verifier(faussee.status() === 400 && (await faussee.json()).erreur === "pas_pdf", `${largeur} : faux PDF refusé par le serveur`);
  verifier((await poster(await ficheExemple({ poids: 4.2 * 1024 * 1024 }))).status() === 413, `${largeur} : trop lourd refusé par le serveur`);
  const inconnu = await navigateur.newContext();
  verifier((await poster(await ficheExemple(), inconnu.request)).status() === 401, `${largeur} : dépôt sans session`);

  // Pendant l'envoi : rien ne s'enregistre.
  let lacher;
  await page.route("**/api/gestion/fiche-technique", async (route) => (await new Promise((r) => (lacher = r)), route.continue()));
  await depot().setInputFiles(pdf("fiche.pdf", await ficheExemple()));
  await page.getByText("Envoi en cours…", { exact: true }).waitFor();
  await capture(page, `${largeur}-fiche-3-envoi`, { fullPage: true });
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.getByText("Attendez la fin de l'envoi de la fiche technique.").waitFor();
  verifier(page.url().includes("/gestion/produit/"), `${largeur} : enregistré pendant l'envoi`);
  lacher();
  await page.getByText("Fiche technique ajoutée").waitFor();
  await page.unroute("**/api/gestion/fiche-technique");
  await inspecter(page, `avec fiche ${largeur}`);
  await capture(page, `${largeur}-fiche-4-avec`, { fullPage: true });
  const adresse = await page.getByRole("link", { name: "Voir la fiche technique" }).getAttribute("href");
  const id = adresse.split("/").at(-1);
  const publique = `${BASE}/api/offres/fiche-technique/${id}`;
  verifier((await fetch(publique)).status === 404 && (await fetch(BASE + adresse)).status === 401 && (await c.request.get(BASE + adresse)).status() === 200, `${largeur} : fiche pas encore citée`);
  verifier((await textePdf(await (await c.request.get(BASE + adresse)).body())).length === 2, `${largeur} : fiche relue`);

  // Retirer, puis remettre ; enregistrer.
  await page.getByRole("button", { name: "Retirer la fiche technique" }).click();
  await bouton.waitFor();
  await depot().setInputFiles(pdf("fiche.pdf", await ficheExemple()));
  await page.getByRole("button", { name: "Remplacer la fiche technique" }).waitFor();
  const gardee = (await page.getByRole("link", { name: "Voir la fiche technique" }).getAttribute("href")).split("/").at(-1);
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await page.waitForURL(`${BASE}/gestion`);
  await enregistreDansLeSheet(page);
  verifier((await colonne(0)) === gardee, `${largeur} : fiche dans le Sheet`);
  const reponse = await fetch(`${BASE}/api/offres/fiche-technique/${gardee}`);
  verifier(reponse.status === 200 && reponse.headers.get("content-type") === "application/pdf" && reponse.headers.get("content-disposition").startsWith("inline") && reponse.headers.get("x-content-type-options") === "nosniff", `${largeur} : adresse publique`);

  // Deux autres fiches, lourdes : la plus lourde sort de la pièce jointe.
  for (const [i, poids] of [[1, 2.6], [2, 1.6]]) {
    await ouvrirProduit(i);
    await depot().setInputFiles(pdf("fiche.pdf", await ficheExemple({ pages: 1, poids: poids * 1024 * 1024 })));
    await page.getByText("Fiche technique ajoutée").waitFor({ timeout: 30_000 });
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await page.waitForURL(`${BASE}/gestion`);
    await enregistreDansLeSheet(page);
  }
  await page.goto(`${BASE}/gestion/envoi`, { waitUntil: "networkidle" });
  const mail = page.frameLocator('iframe[title="Aperçu du mail"]');
  const lienDuMail = mail.getByRole("link", { name: "Voir la fiche technique (PDF)" });
  verifier((await lienDuMail.count()) === 3 && (await lienDuMail.first().getAttribute("href")).endsWith(gardee), `${largeur} : liens dans le mail`);
  await page.getByRole("tab", { name: "PDF" }).click();
  await page.getByText(/^Fiche technique trop lourde/).waitFor({ timeout: 60_000 });
  const averti = net((await page.getByText(/^Fiche technique trop lourde/).allInnerTexts()).join(" | "));
  verifier(averti === `Fiche technique trop lourde pour la pièce jointe : ${net(Produits[1].Nom)}. Le lien reste dans le mail.`, `${largeur} : ${averti}`);
  await inspecter(page, `fiche trop lourde ${largeur}`);
  await page.getByText(/^Fiche technique trop lourde/).first().evaluate((e) => e.scrollIntoView({ block: "center" }));
  await capture(page, `${largeur}-fiche-5-trop-lourde`);
  const brouillon = (await etat()).Offres.find((o) => o.Statut === "Brouillon").ID;
  const joint = await (await c.request.get(`${BASE}/api/offres/pdf/${brouillon}/BSA_Offres_de_la_semaine.pdf`)).body();
  const pages = await textePdf(joint);
  const fiches = pages.flatMap((texte, i) => (texte.includes("DEMO Fiche technique") ? [i] : []));
  verifier(joint.length <= 3.7 * 1024 * 1024 && fiches.length === 3 && pages[fiches[0] - 1].includes(net(Produits[0].Nom)) && pages[fiches[2] - 1].includes(net(Produits[2].Nom)), `${largeur} : pièce jointe de ${joint.length} octets, fiches en ${fiches}`);
  if (CAPTURES) writeFileSync(path.join(CAPTURES, `${largeur}-piece-jointe.pdf`), joint);

  await page.goto(`${BASE}/gestion/apercu`, { waitUntil: "networkidle" });
  const liensApercu = page.getByRole("link", { name: /^Voir la fiche technique/ });
  verifier((await liensApercu.count()) === 3 && (await liensApercu.first().getAttribute("href")) === `/api/gestion/fiche-technique/${gardee}`, `${largeur} : liens de l'aperçu`);

  // Page de commande d'un magasin : l'offre ouverte cite la fiche.
  const place = (await faux("/__etat"))["Produits des offres"].findIndex((p) => p["ID offre"] === idOffre) + 2;
  await faux("/__case", { onglet: "Produits des offres", ligne: place, colonne: 21, valeur: gardee });
  await attendre(async () => (await (await fetch(`${BASE}/api/offres/offre?o=${idOffre}&m=${magasins[0]}`)).text()).includes(gardee), "fiche dans l'offre du magasin", 30_000);
  const boutique = await c.newPage();
  await boutique.goto(`${BASE}/offres?o=${idOffre}&m=${magasins[0]}`, { waitUntil: "networkidle" });
  const lien = boutique.getByRole("link", { name: /^Voir la fiche technique/ });
  verifier((await lien.count()) === 1 && (await lien.getAttribute("href")) === `/api/offres/fiche-technique/${gardee}` && (await lien.getAttribute("target")) === "_blank", `${largeur} : lien du magasin`);
  const [detail, technique] = [await boutique.getByRole("button", { name: /^Voir le détail/ }).first().boundingBox(), await lien.boundingBox()];
  verifier(detail.y === technique.y && technique.x > detail.x + detail.width, `${largeur} : à côté de « Voir le détail » ${JSON.stringify([detail, technique])}`);
  await inspecter(boutique, `offre avec fiche ${largeur}`);
  await capture(boutique, `${largeur}-fiche-6-offre`);
  await inconnu.close();
  await c.close();
}

if (partie("clavier")) await clavier().catch((e) => echecs.push(`clavier : ${e.message.slice(0, 400)}`));
if (partie("acces")) await acces();
if (partie("parcours")) for (const largeur of (process.env.LARGEURS ?? "375,768,1440").split(",").map(Number)) await parcours(largeur).catch((e) => echecs.push(`parcours ${largeur} : ${e.message.slice(0, 600)}\n${e.stack.split("\n").find((l) => l.includes("gestion-parcours")) ?? ""}`));
if (partie("pannes")) await pannes().catch((e) => echecs.push(`pannes : ${e.message.slice(0, 600)}\n${e.stack.split("\n").find((l) => l.includes("gestion-parcours")) ?? ""}`));
const lancer = async (nom, f, ...a) => partie(nom) && f(...a).catch((e) => echecs.push(`${nom} ${a} : ${e.message.slice(0, 600)}\n${e.stack.split("\n").find((l) => l.includes("gestion-parcours")) ?? ""}`));
await lancer("fond", fond);
await lancer("fond", deuxMagasins);
await lancer("coupe", mailCoupe);
for (const largeur of (process.env.LARGEURS ?? "375,768,1024,1440,1920").split(",").map(Number)) await lancer("mise", miseEnPage, largeur);
if (partie("fiche")) for (const largeur of (process.env.LARGEURS ?? "390,1280").split(",").map(Number)) await lancer("fiche", fiche, largeur);
if (partie("hostiles")) await hostiles().catch((e) => echecs.push(`hostiles : ${e.message.slice(0, 600)}\n${e.stack.split("\n").find((l) => l.includes("gestion-parcours")) ?? ""}`));

await navigateur.close();
await faux("/__raz", {});
console.log(`${controles} contrôles, ${echecs.length} écart(s)`);
echecs.forEach((e) => console.log(" - " + e));
process.exit(echecs.length ? 1 : 0);
