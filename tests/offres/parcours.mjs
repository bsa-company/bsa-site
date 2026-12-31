// Parcours complet de /offres (Playwright), en mémoire (acceptée sur ce poste, refusée sur Vercel) :
//   npm run mock:offres
//   OFFRES_STOCKAGE=memoire OFFRES_MEMOIRE_URL=http://localhost:4020/exec npx next start -p 3100   (après npx next build)
//   PLAYWRIGHT=~/outils-doc/node_modules node tests/offres/parcours.mjs [http://localhost:3100] [dossier de captures]
// Une partie à la fois (à lancer en parallèle, chacune avec son faux script et son serveur) : PARTIE=ecrans|paiement|pannes|etats ; PARTIE=clavier : le clavier seul ;
// Safari : NAVIGATEUR=webkit PARTIE=ecrans.
// Vérifie : 375 / 768 / 1440 px (débordement, console, zones de 44 px, axe), clavier, retour, reprise après panne,
// anti-doublon, prix trafiqué, commandes simultanées, confidentialité de l'adresse. Jamais contre le vrai Google Sheet.
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const moteurs = require("playwright");
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const BASE = process.argv[2] ?? "http://localhost:3100";
const CAPTURES = process.argv[3];
const FAUX = process.env.MOCK_URL ?? "http://localhost:4020";
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true });

const partie = (nom) => !process.env.PARTIE || process.env.PARTIE === nom;

const echecs = [];
let controles = 0;
const verifier = (ok, message) => {
  controles++;
  if (!ok) echecs.push(message);
};
const faux = async (chemin, corps) =>
  (await fetch(FAUX + chemin, corps ? { method: "POST", body: JSON.stringify(corps) } : undefined)).json();
const compter = async () => {
  const etat = await faux("/__etat");
  return { commandes: etat.Commandes.length, lignes: etat.Lignes.length, produits: JSON.stringify(etat.Produits), etat };
};
await faux("/__raz", {});
const { idOffre, magasins } = await faux("/__etat");
const lien = (o = idOffre, m = magasins[0]) => `${BASE}/offres?o=${o}&m=${m}`;

const navigateur = await moteurs[process.env.NAVIGATEUR ?? "chromium"].launch();
async function ouvrir(largeur, url = lien(), options = {}) {
  const contexte = await navigateur.newContext({ viewport: { width: largeur, height: 860 }, hasTouch: largeur < 1000, ...options });
  const page = await contexte.newPage();
  page.on("console", (m) => {
    // Un refus volontaire (409, 502…) est signalé par Chrome lui-même : ce n'est pas une erreur de la page.
    // Conseils propres à `next dev` (cache désactivé après un rechargement, image la plus grande) : absents en production.
    if (["error", "warning"].includes(m.type()) && !/status of (4|5)\d\d|server caches disabled|Largest Contentful Paint/.test(m.text())) echecs.push(`console ${largeur} : ${m.text()}`);
  });
  page.on("pageerror", (e) => echecs.push(`erreur ${largeur} : ${e.message}`));
  await page.goto(url, { waitUntil: "networkidle" });
  return page;
}
const plus = (page, i) => page.getByRole("button", { name: /^Ajouter un carton/ }).nth(i);
const champ = (page, i) => page.getByRole("textbox", { name: /^Nombre de cartons/ }).nth(i);
const barre = (page) => page.locator("[data-barre]").innerText().then((t) => t.replace(/\s+/g, " "));
const radio = (page, mode) => page.getByRole("radio", { name: mode });
/** Les magasins de démonstration n'ont pas encore de portable, comme les vrais avant leur première commande. */
const joindre = (page) => page.getByLabel("Téléphone portable *").fill("06 99 00 12 34");
const h1 = (page) => page.locator("h1:visible").innerText();
async function capture(page, nom, options = {}) {
  if (!CAPTURES) return;
  if (options.fullPage) await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(250); // fin des transitions
  await page.screenshot({ path: path.join(CAPTURES, `${nom}.png`), ...options });
}

async function inspecter(page, nom) {
  await page.waitForTimeout(300); // fin des transitions (bouton survolé)
  const mesure = await page.evaluate(() => {
    const visibles = [...document.querySelectorAll("a, button, input:not([tabindex='-1']), textarea")].filter((e) => e.checkVisibility());
    return {
      debord: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      petites: visibles
        .map((e) => {
          const cible = e.matches("input") ? (e.closest("label") ?? e) : e;
          const r = cible.getBoundingClientRect();
          return { nom: (e.getAttribute("aria-label") ?? e.textContent ?? e.name).slice(0, 40), l: r.width, h: r.height, texte: getComputedStyle(cible).display === "inline" };
        })
        // Lien dans une phrase : exception prévue par les règles d'accessibilité.
        .filter((c) => !c.texte && (c.h < 43.5 || c.l < 43.5)),
    };
  });
  verifier(mesure.debord <= 0, `${nom} : débordement de ${mesure.debord} px`);
  verifier(mesure.petites.length === 0, `${nom} : zones trop petites ${JSON.stringify(mesure.petites)}`);
  await page.evaluate(AXE);
  const axe = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] }));
  verifier(axe.violations.length === 0, `${nom} : axe ${axe.violations.map((v) => `${v.id} (${v.nodes[0].html.slice(0, 120)})`).join(" | ")}`);
}

/* 1. Parcours complet à 3 largeurs ------------------------------------------------------------------------------- */
let dejaCommande = false;
async function parcours(largeur) {
  const page = await ouvrir(largeur);
  const cartes = page.locator("main li");
  verifier((await cartes.count()) === 6, `${largeur} : 6 produits`);
  const colonnes = new Set(await cartes.evaluateAll((l) => l.map((e) => Math.round(e.getBoundingClientRect().left)))).size;
  verifier(colonnes === { 375: 1, 768: 2, 1440: 3 }[largeur], `${largeur} : ${colonnes} colonne(s)`);
  verifier(await page.getByRole("button", { name: "Continuer" }).isDisabled(), `${largeur} : Continuer désactivé à zéro`);
  await inspecter(page, `offres ${largeur}`);
  await capture(page, `${largeur}-1-offres-vide`);

  const avant = await champ(page, 0).evaluate((e) => e.getBoundingClientRect().top + scrollY);
  await plus(page, 0).click();
  verifier((await champ(page, 0).inputValue()) === "4", `${largeur} : premier + = minimum`);
  verifier(Math.abs((await champ(page, 0).evaluate((e) => e.getBoundingClientRect().top + scrollY)) - avant) < 0.5, `${largeur} : la sélection décale la page`);
  verifier((await barre(page)).startsWith("4 cartons 81,60 € HT"), `${largeur} : barre « ${await barre(page)} »`);
  await champ(page, 1).fill("3");
  await champ(page, 1).blur();
  verifier((await champ(page, 1).inputValue()) === "8", `${largeur} : saisie ramenée au minimum`);
  verifier((await cartes.nth(1).getByRole("status").innerText()).replace(/\s/g, " ") === "Minimum 8 cartons", `${largeur} : rappel du minimum`);
  await page.waitForTimeout(250);
  const ombre = await champ(page, 0).evaluate((e) => getComputedStyle(e.closest("label").parentElement).boxShadow);
  verifier(/rgb\(10, 10, 10\).*2px inset/.test(ombre), `${largeur} : bordure noire de 2 px (${ombre})`);
  await champ(page, 2).fill("7");
  await capture(page, `${largeur}-2-offres`, { fullPage: true });
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const [bas, haut] = await page.evaluate(() => [
    document.querySelector("[role=contentinfo]").getBoundingClientRect().bottom,
    document.querySelector("[data-barre]").getBoundingClientRect().top,
  ]);
  verifier(bas <= haut + 1, `${largeur} : la barre couvre le bas de page`);

  await page.getByRole("button", { name: /^Voir le détail/ }).first().click();
  await page.waitForTimeout(250);
  await inspecter(page, `détail ${largeur}`);
  await capture(page, `${largeur}-3-detail`);
  await page.keyboard.press("Escape");
  verifier(/^Voir le détail : DEMO Biscuits/.test(await page.evaluate(() => document.activeElement.getAttribute("aria-label") ?? "")), `${largeur} : focus rendu au lien`);

  await page.getByRole("button", { name: "Continuer" }).click();
  verifier((await h1(page)) === "Vérifiez et commandez", `${largeur} : écran 2`);
  // La commande de la largeur précédente a enregistré les coordonnées saisies : elles reviennent d'elles-mêmes.
  verifier((await page.getByLabel("SIRET *").inputValue()) === (dejaCommande ? "012 345 678 90123" : "000 000 000 00000"), `${largeur} : préremplissage`);
  if (dejaCommande) verifier((await page.getByLabel("E-mail *").inputValue()) === "achats@magasin.example", `${largeur} : e-mail de commande retrouvé`);
  dejaCommande = true;
  await inspecter(page, `commande ${largeur}`);
  await capture(page, `${largeur}-4-commande`, { fullPage: true });

  verifier((await page.getByRole("radio").count()) === 3 && (await page.locator("[name=paiement]:checked").count()) === 0, `${largeur} : trois paiements, aucun coché`);
  await page.getByLabel("SIRET *").fill("123");
  await page.getByLabel("E-mail *").fill("");
  await page.getByLabel("Téléphone portable *").fill("");
  await page.getByLabel("Téléphone du magasin").fill("");
  // Contact, puis les deux téléphones côte à côte dès 640 px, puis l'e-mail sur toute la largeur.
  const [contact, portable, telephone, email] = await Promise.all(["contact", "portable", "telephone", "email"].map((nom) => page.locator(`[name=${nom}]`).boundingBox()));
  verifier(contact.y < portable.y && telephone.y < email.y && (largeur < 640 ? telephone.y > portable.y : telephone.y === portable.y && telephone.x > portable.x), `${largeur} : place des téléphones`);
  verifier(email.width === contact.width && (largeur < 640 || portable.width < email.width / 1.9), `${largeur} : largeur de l'e-mail`);
  await page.getByLabel("Adresse de facturation différente").check();
  await page.getByRole("button", { name: "Commander", exact: true }).click();
  verifier((await page.evaluate(() => document.activeElement.name)) === "siret", `${largeur} : focus sur la première erreur`);
  verifier((await page.locator("[aria-invalid=true]").count()) === 7, `${largeur} : 7 erreurs attendues, dont aucune pour le téléphone du magasin`);
  await inspecter(page, `erreurs ${largeur}`);
  await capture(page, `${largeur}-5-erreurs`, { fullPage: true });

  for (const [libelle, valeur, message] of [
    ["Téléphone portable *", "01 99 00 12 34", "Saisissez un numéro de portable valide, par exemple 06 12 34 56 78."],
    ["Téléphone du magasin", "12", "Saisissez un numéro de téléphone valide."],
  ]) {
    await page.getByLabel(libelle).fill(valeur);
    await page.getByLabel(libelle).blur();
    verifier((await page.getByText(message).count()) === 1, `${largeur} : ${message}`);
    if (CAPTURES && libelle.includes("portable")) await capture(page, `${largeur}-5b-portable-invalide`, { fullPage: true });
  }
  await joindre(page);
  await page.getByLabel("Téléphone du magasin").fill("");
  await page.getByLabel("SIRET *").fill("012 345 678 90123");
  await page.getByLabel("E-mail *").fill("achats@magasin.example");
  await page.getByLabel("Adresse de facturation différente").uncheck();
  await radio(page, "À la livraison").check();
  await page.getByLabel("Observations").fill("Livraison le matin");
  await page.goBack();
  verifier((await h1(page)) === "Les offres de la semaine" && (await champ(page, 1).inputValue()) === "8", `${largeur} : Retour garde les quantités`);
  await page.getByRole("button", { name: "Continuer" }).click();
  verifier((await page.getByLabel("Observations").inputValue()) === "Livraison le matin", `${largeur} : Retour garde la saisie`);
  verifier(await radio(page, "À la livraison").isChecked(), `${largeur} : Retour garde le paiement`);

  const depart = await compter();
  const bouton = page.getByRole("button", { name: "Commander", exact: true });
  const taille = await bouton.boundingBox();
  await page.route("**/api/offres/commande", async (route) => (await new Promise((r) => setTimeout(r, 500)), route.continue()));
  await bouton.dblclick();
  const enCours = page.getByRole("button", { name: "Envoi en cours…" });
  verifier(await enCours.isDisabled(), `${largeur} : bouton désactivé pendant l'envoi`);
  const pendant = await enCours.boundingBox();
  verifier(pendant.width === taille.width && pendant.height === taille.height, `${largeur} : le bouton change de taille`);
  await page.getByText("Merci, votre commande est enregistrée").waitFor();
  const numero = (await page.getByText(/^Commande CMD-/).innerText()).slice(9);
  let arrivee = await compter();
  verifier(arrivee.commandes === depart.commandes + 1 && arrivee.lignes === depart.lignes + 3, `${largeur} : double clic = une seule commande`);
  const enregistree = arrivee.etat.Commandes.at(-1);
  verifier(enregistree["N°"] === numero && enregistree.SIRET === "01234567890123" && enregistree.Observations === "Livraison le matin" && enregistree["Téléphone portable"] === "06 99 00 12 34" && enregistree["Téléphone"] === "", `${largeur} : commande dans le Sheet`);
  verifier(arrivee.etat.Lignes.slice(-3).every((l) => l.Paiement === "À la livraison"), `${largeur} : paiement sur toutes les lignes`);
  verifier(/Paiement\s: à la livraison/.test(await page.locator("main").innerText()), `${largeur} : paiement rappelé après la commande`);
  await inspecter(page, `merci ${largeur}`);
  await capture(page, `${largeur}-6-merci`, { fullPage: true });
  await page.reload({ waitUntil: "networkidle" });
  verifier((await page.getByText(numero).count()) === 1, `${largeur} : merci après rechargement`);
  await page.goBack();
  await page.getByRole("heading", { level: 1, name: "Les offres de la semaine" }).waitFor();
  arrivee = await compter();
  verifier(arrivee.commandes === depart.commandes + 1, `${largeur} : recharger ou revenir ne renvoie rien`);
  verifier((await barre(page)).startsWith("0 carton 0,00 €"), `${largeur} : panier vidé`);
  await page.context().close();
}
/* 1 bis. Paiement et délai ------------------------------------------------------------------------------------------ */
async function paiement(largeur) {
  await faux("/__raz", {});
  const page = await ouvrir(largeur);
  const texte = async (cible = "main") => (await page.locator(cible).first().innerText()).replace(/\s+/g, " ");
  const recap = () => texte("section[aria-labelledby=titre-recapitulatif]");
  verifier((await texte()).includes("Livraison franco sous 7 à 10 jours. Paiement au choix."), `${largeur} : en-tête, délais identiques`);
  verifier((await texte()).includes("Minimum 4 cartons · Livraison franco sous 7 à 10 jours") && !/Paiement à/.test(await texte()), `${largeur} : délai dans la liste`);
  await plus(page, 0).click();
  await plus(page, 1).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await joindre(page);
  verifier((await recap()).includes("Paiement : à choisir") && (await recap()).split("Livraison franco sous 7 à 10 jours").length === 3, `${largeur} : récapitulatif « ${await recap()} »`);
  await capture(page, `paiement-${largeur}-1-rien`, { fullPage: true });

  const depart = await compter();
  for (const bouton of ["Commander", "Je préfère un bon de commande à signer"]) {
    await page.getByLabel("Observations").focus();
    await page.getByRole("button", { name: bouton, exact: true }).click();
    verifier((await page.getByText("Choisissez un mode de paiement.").count()) === 1, `${largeur} : ${bouton} sans paiement`);
    verifier((await page.evaluate(() => document.activeElement.name)) === "paiement" && (await page.locator("[name=paiement]:checked").count()) === 0, `${largeur} : focus au groupe, sans rien cocher`);
  }
  verifier((await compter()).commandes === depart.commandes, `${largeur} : rien n'est parti`);
  await inspecter(page, `paiement, erreur ${largeur}`);
  await capture(page, `paiement-${largeur}-2-erreur`, { fullPage: true });

  const mesurer = () =>
    page.locator("label:has([name=paiement])").evaluateAll((l) =>
      l.map((e) => {
        const [r, t, s] = [e.getBoundingClientRect(), e.querySelector("input").getBoundingClientRect(), getComputedStyle(e)];
        return { x: Math.round(r.x), y: r.y + scrollY, l: r.width, h: r.height, radio: [t.x, t.width, t.height], bord: s.borderTopColor, trait: s.boxShadow };
      }),
    );
  const places = (m) => JSON.stringify(m.map(({ x, y, l, h, radio }) => [x, y, l, h, radio]));
  const avant = await mesurer();
  verifier(new Set(avant.map((c) => c.x)).size === (largeur < 640 ? 1 : 3) && new Set(avant.map((c) => c.y)).size === (largeur < 640 ? 3 : 1) && avant.every((c) => c.h >= 48 && c.radio[1] === 20 && c.radio[2] === 20), `${largeur} : cartes ${places(avant)}`);
  const ecart = largeur < 640 ? avant[1].y - avant[0].y - avant[0].h : avant[1].x - avant[0].x - avant[0].l;
  verifier(Math.abs(ecart - 8) < 1.1, `${largeur} : ${ecart} px entre les cartes`);
  verifier(avant.every((c) => c.bord === "rgb(163, 163, 163)"), `${largeur} : bordure ${avant[0].bord}`);
  for (const [i, mode] of ["À la commande", "À la livraison", "À 30 jours"].entries()) {
    // Au bord droit de la carte : elle est cliquable en entier.
    await page.locator("label:has([name=paiement])").nth(i).click({ position: { x: avant[i].l - 6, y: 6 } });
    verifier(await radio(page, mode).isChecked(), `${largeur} : ${mode}`);
    verifier((await recap()).includes(`Paiement : ${mode.replace("À", "à")}`), `${largeur} : récapitulatif à jour, ${mode}`);
    const apres = await mesurer();
    verifier(places(apres) === places(avant), `${largeur} : choisir décale le contenu`);
    verifier(apres[i].bord === "rgb(10, 10, 10)" && /rgb\(10, 10, 10\).* 1px inset/.test(apres[i].trait), `${largeur} : carte choisie ${apres[i].bord} ${apres[i].trait}`);
  }
  verifier((await page.getByText("Choisissez un mode de paiement.").count()) === 0, `${largeur} : l'erreur disparaît`);
  await inspecter(page, `paiement choisi ${largeur}`);
  await capture(page, `paiement-${largeur}-3-choisi`, { fullPage: true });

  // Le premier envoi aboutit mais sa réponse se perd ; le magasin change de paiement, puis recommence.
  await radio(page, "À la livraison").check();
  await faux("/__mode", { mode: "perdu" });
  await page.getByRole("button", { name: "Je préfère un bon de commande à signer" }).click();
  await page.getByRole("button", { name: "Réessayer" }).waitFor();
  await faux("/__mode", { mode: "succes" });
  await radio(page, "À la commande").check();
  await page.getByRole("button", { name: "Je préfère un bon de commande à signer" }).click();
  await page.getByRole("heading", { name: "Votre bon de commande est prêt" }).waitFor();
  verifier(/Paiement : à la commande/.test(await texte()), `${largeur} : bon à signer, paiement choisi en dernier`);
  await capture(page, `paiement-${largeur}-4-confirmation`, { fullPage: true });
  let { etat } = await compter();
  verifier(etat.Commandes.length === 1 && etat.Lignes.length === 2 && etat.Lignes.every((l) => l.Paiement === "À la commande"), `${largeur} : une commande, au dernier choix`);

  // Pas gardé pour la suivante ; délais différents, dont un d'un jour.
  await faux("/__case", { onglet: "Produits des offres", ligne: 2, colonne: 19, valeur: 1 });
  await faux("/__case", { onglet: "Produits des offres", ligne: 2, colonne: 20, valeur: 1 });
  for (let i = 0; i < 20 && !/livraisonMin.{1,6}1,/.test(await (await fetch(`${BASE}/api/offres/offre?o=${idOffre}&m=${magasins[0]}`)).text()); i++) await new Promise((r) => setTimeout(r, 1500));
  await page.goto(lien(), { waitUntil: "networkidle" });
  if (await page.getByRole("button", { name: "Revenir aux offres" }).count()) await page.getByRole("button", { name: "Revenir aux offres" }).click();
  verifier((await texte()).includes("Livraison franco, délai indiqué pour chaque produit. Paiement au choix.") && (await texte()).includes("Livraison franco sous 1 jour "), `${largeur} : délais différents`);
  await inspecter(page, `délais différents ${largeur}`);
  await capture(page, `paiement-${largeur}-5-delais`);
  await plus(page, 0).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  verifier((await page.locator("[name=paiement]:checked").count()) === 0 && (await recap()).includes("Livraison franco sous 1 jour "), `${largeur} : aucun paiement gardé, délai d'un jour`);
  // Onglet ouvert avant la mise à jour, avec 45 jours en mémoire : plus rien n'est coché, il faut choisir à nouveau.
  await page.evaluate(() => {
    const cle = Object.keys(sessionStorage).find((k) => k.startsWith("bsa:offres:"));
    sessionStorage.setItem(cle, JSON.stringify({ ...JSON.parse(sessionStorage.getItem(cle)), paiement: "À 45 jours" }));
  });
  await page.goto(lien(), { waitUntil: "networkidle" });
  if (await page.getByRole("button", { name: "Continuer" }).count()) await page.getByRole("button", { name: "Continuer" }).click();
  verifier((await page.locator("[name=paiement]").count()) === 3 && (await page.locator("[name=paiement]:checked").count()) === 0, `${largeur} : 45 jours gardé par un vieil onglet`);
  await page.context().close();
}
if (partie("paiement")) for (const largeur of (process.env.LARGEURS ?? "390,1280").split(",").map(Number)) await paiement(largeur);
if (partie("ecrans")) for (const largeur of [375, 768, 1440]) await parcours(largeur);

/* 2. Pannes, doublons, prix ---------------------------------------------------------------------------------------- */
async function pannes() {
  const page = await ouvrir(1440);
  await plus(page, 0).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  await joindre(page);
  await page.getByLabel("Observations").fill("À garder");
  await radio(page, "À 30 jours").check();
  const cles = [];
  page.on("request", (r) => r.url().endsWith("/api/offres/commande") && cles.push(r.postDataJSON().cle));
  const depart = await compter();
  const commander = page.getByRole("button", { name: "Commander", exact: true });
  const echec = page.getByText("La commande n'a pas pu être confirmée. Réessayez, ou appelez le 07 44 79 32 41".replaceAll(/(?<=\d) (?=\d)/g, "\u00a0"));

  await faux("/__mode", { mode: "panne" });
  await commander.click();
  await echec.waitFor();
  verifier((await page.getByText("enregistrée", { exact: false }).count()) === 0, "panne : aucune annonce de commande");
  verifier((await page.getByLabel("Observations").inputValue()) === "À garder", "panne : saisie gardée");
  await inspecter(page, "échec 1440");
  await capture(page, "1440-7-echec", { fullPage: true });

  // La commande est enregistrée mais la réponse se perd ; la page est rechargée ; le magasin change les quantités.
  await faux("/__mode", { mode: "perdu" });
  await page.getByRole("button", { name: "Réessayer" }).click();
  await page.waitForTimeout(300);
  await echec.waitFor();
  verifier((await compter()).commandes === depart.commandes + 1, "réponse perdue : la commande est bien dans le Sheet");
  await faux("/__mode", { mode: "succes" });
  await page.reload({ waitUntil: "networkidle" });
  await plus(page, 0).click();
  await page.getByRole("button", { name: "Continuer" }).click();
  verifier(await radio(page, "À 30 jours").isChecked(), "paiement gardé après rechargement");
  await joindre(page);
  await commander.click();
  await page.getByText("Votre premier envoi avait bien été reçu").waitFor();
  const fin = await compter();
  verifier(fin.commandes === depart.commandes + 1, "réponse perdue : aucune seconde commande");
  verifier(new Set(cles).size === 1 && cles.length === 3, `même clé à chaque essai (${cles.length} envois)`);
  await page.context().close();

  // Prix changé dans l'offre pendant que le magasin remplit sa commande.
  const autre = await ouvrir(1440);
  await plus(autre, 1).click();
  await autre.getByRole("button", { name: "Continuer" }).click();
  await joindre(autre);
  await radio(autre, "À la commande").check();
  await faux("/__case", { onglet: "Produits des offres", ligne: 3, colonne: 8, valeur: 330 });
  await autre.getByRole("button", { name: "Commander", exact: true }).click();
  await autre.getByText("Les montants ont été mis à jour, vérifiez avant de commander").waitFor();
  verifier(/158,40/.test(await autre.locator("dl").first().innerText()), "nouveaux montants affichés");
  verifier((await compter()).commandes === fin.commandes, "montants changés : rien d'écrit");
  await autre.getByRole("button", { name: "Commander", exact: true }).click();
  await autre.getByText("Merci, votre commande est enregistrée").waitFor();
  await autre.context().close();
}
if (partie("pannes")) await pannes();

async function serveur() {
  const depart = await compter();
  const [biscuits, lessive] = depart.etat.Produits;
  await faux("/__case", { onglet: "Produits des offres", ligne: 3, colonne: 8, valeur: 330 });
  const corps = (plusieurs) => ({
    idOffre, codeMagasin: magasins[1], cle: crypto.randomUUID(), quantites: { [biscuits.ID]: 5 }, totalHt: 85 * 24 * 5, type: "En ligne", paiement: "À 30 jours", elapsed: 5000, website: "",
    coordonnees: {
      magasin: "Test", societe: "Test", siret: "01234567890123", contact: "Test", portable: "+33 6 99 00 12 34", telephone: "", email: "test@magasin.example",
      adresse: "1 rue", codePostal: "01000", ville: "Ville", facturationDifferente: false, facturationAdresse: "", facturationCodePostal: "", facturationVille: "", observations: "=1+1",
    },
    ...plusieurs,
  });
  const envoyer = async (c) => {
    const r = await fetch(`${BASE}/api/offres/commande`, { method: "POST", body: JSON.stringify(c) });
    return { statut: r.status, cache: r.headers.get("cache-control"), ...(await r.json()) };
  };
  for (const [nom, c, raison] of [
    ["prix trafiqué", corps({ totalHt: 100 }), "montants"],
    ["sans paiement", corps({ paiement: undefined }), "invalide"],
    ["45 jours", corps({ paiement: "À 45 jours" }), "invalide"],
    ["60 jours", corps({ paiement: "À 60 jours" }), "invalide"],
    ["sans portable", corps({ coordonnees: { ...corps().coordonnees, portable: undefined } }), "invalide"],
    ["portable fixe", corps({ coordonnees: { ...corps().coordonnees, portable: "0199001234" } }), "invalide"],
    ["paiement inventé", corps({ paiement: "À 90 jours" }), "invalide"],
    ["champ piège", corps({ website: "x" }), "invalide"],
    ["envoi en moins de 3 s", corps({ elapsed: 100 }), "invalide"],
    ["quantité décimale", corps({ quantites: { [biscuits.ID]: 4.5 } }), "invalide"],
    ["offre inconnue", corps({ idOffre: "a".repeat(20) }), "offre_inconnue"],
    ["magasin inconnu", corps({ codeMagasin: "a".repeat(20) }), "magasin_inconnu"],
  ]) {
    const r = await envoyer(c);
    verifier(!r.ok && r.raison === raison, `${nom} : ${JSON.stringify(r).slice(0, 120)}`);
  }
  verifier((await compter()).commandes === depart.commandes, "refus : rien d'écrit");

  const memes = corps();
  const reponses = await Promise.all([memes, memes, corps(), corps({ quantites: { [lessive.ID]: 8 }, totalHt: 330 * 6 * 8 })].map(envoyer));
  verifier(reponses.every((r) => r.ok && r.cache === "private, no-store"), "commandes simultanées acceptées");
  const numeros = reponses.map((r) => r.commande?.numero);
  verifier(numeros[0] === numeros[1] && new Set(numeros).size === 3, `numéros ${numeros}`);
  const fin = await compter();
  verifier(fin.commandes === depart.commandes + 3, "4 envois simultanés dont 2 identiques = 3 commandes");
  verifier(fin.produits === depart.produits, "une commande ne modifie pas l'onglet Produits");
  verifier(fin.etat.Commandes.at(-1).Observations === "'=1+1", "formule neutralisée");
}
if (partie("pannes")) await serveur();

/* 3. Clavier seul ---------------------------------------------------------------------------------------------------- */
async function clavier() {
  const page = await ouvrir(1440);
  const aller = async (motif) => {
    for (let i = 0; i < 80; i++) {
      await page.keyboard.press("Tab");
      const actif = await page.evaluate(() => {
        const e = document.activeElement;
        const s = getComputedStyle(e);
        const etiquette = e.closest("label") ? getComputedStyle(e.closest("label")) : s;
        return {
          nom: e.getAttribute("aria-label") ?? e.labels?.[0]?.textContent ?? e.textContent,
          visible: s.outlineStyle !== "none" || etiquette.outlineStyle !== "none" || s.boxShadow !== "none",
        };
      });
      verifier(actif.visible, `clavier : focus invisible sur « ${actif.nom} »`);
      if (motif.test(actif.nom)) return true;
    }
    verifier(false, `clavier : ${motif} introuvable`);
    return false;
  };
  await aller(/^Voir le détail/);
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await aller(/^Nombre de cartons/);
  await page.keyboard.type("6");
  await aller(/^Ajouter un carton/);
  await page.keyboard.press("Space");
  await aller(/^Continuer/);
  // Le navigateur annonce la fermeture du détail un peu après : le focus déplacé entre-temps ne doit pas revenir en arrière.
  const [rendu, garde] = await page.evaluate(async () => {
    const bouton = document.querySelector("[aria-haspopup=dialog]");
    const fenetre = document.querySelector("dialog");
    bouton.focus();
    bouton.click();
    while (!fenetre.open) await new Promise(requestAnimationFrame);
    const ferme = new Promise((suite) => fenetre.addEventListener("close", suite, { once: true }));
    fenetre.close();
    const rendu = document.activeElement === bouton;
    const champ = document.querySelector('input[aria-label^="Nombre de cartons"]');
    champ.focus();
    await ferme;
    while (fenetre.querySelector("h2")) await new Promise(requestAnimationFrame);
    return [rendu, document.activeElement === champ];
  });
  verifier(rendu, "clavier : détail fermé, focus rendu au bouton");
  verifier(garde, "clavier : la fermeture du détail reprend le focus");
  await aller(/^Continuer/);
  await page.keyboard.press("Enter");
  verifier((await page.evaluate(() => document.activeElement.textContent)) === "Vérifiez et commandez", "clavier : focus sur le titre de l'écran 2");
  await joindre(page);
  await aller(/^À la commande/);
  await page.keyboard.press("ArrowDown");
  verifier(await radio(page, "À la livraison").isChecked(), "clavier : flèche dans les paiements");
  await aller(/^Observations/);
  await aller(/^Commander/);
  await page.keyboard.press("Enter");
  await page.getByText("Merci, votre commande est enregistrée").waitFor();
  verifier((await page.evaluate(() => document.activeElement.textContent)).startsWith("Merci"), "clavier : focus sur le titre Merci");
  verifier((await compter()).etat.Commandes.at(-1)["Total cartons"] === 7, "clavier : 7 cartons");
  await page.context().close();
}

/* 4. Autres états, confidentialité ------------------------------------------------------------------------------------ */
async function etats() {
  for (const [nom, url] of [["sans code", `${BASE}/offres`], ["magasin inconnu", lien(idOffre, "a".repeat(20))], ["offre inconnue", lien("a".repeat(20))]]) {
    const html = await (await fetch(url)).text();
    verifier(!/DEMO [A-Z]|prixPiece/.test(html), `${nom} : un produit part vers le navigateur`);
    const page = await ouvrir(375, url);
    verifier((await h1(page)) === "Cette page est réservée aux magasins qui ont reçu notre offre.", `${nom} : message`);
    if (nom === "sans code") {
      await inspecter(page, nom);
      await capture(page, "375-8-reservee");
    }
    await page.context().close();
  }
  const reponse = await fetch(lien());
  const attendus = { "x-robots-tag": "noindex, nofollow", "referrer-policy": "no-referrer" };
  for (const [cle, valeur] of Object.entries(attendus)) verifier(reponse.headers.get(cle) === valeur, `en-tête ${cle}`);
  verifier(/no-store|no-cache/.test(reponse.headers.get("cache-control")), "page jamais mise en cache");
  const html = await reponse.text();
  verifier(/<meta name="robots" content="noindex, nofollow"/.test(html) && /<meta name="referrer" content="no-referrer"/.test(html), "balises robots et referrer");
  verifier(!/script\.google|secret/i.test(html), "aucune trace du script dans la page");

  const long = await ouvrir(375, lien(idOffre, magasins[1]));
  await inspecter(long, "nom de magasin très long");
  await capture(long, "375-9-nom-long");
  await long.context().close();

  // Sans sessionStorage, tout marche encore dans la page.
  const contexte = await navigateur.newContext({ viewport: { width: 1440, height: 860 } });
  await contexte.addInitScript(() => Object.defineProperty(window, "sessionStorage", { get: () => { throw new Error("refusé"); } }));
  const sans = await contexte.newPage();
  await sans.goto(lien(), { waitUntil: "networkidle" });
  await plus(sans, 0).click();
  verifier((await barre(sans)).startsWith("4 cartons"), "sans sessionStorage");
  await contexte.close();
}
if (partie("etats")) await Promise.all([clavier(), etats()]);
else if (partie("clavier")) await clavier();

/* 5. Offre fermée : le cache de 60 s au plus --------------------------------------------------------------------------- */
async function fermeture() {
  await faux("/__case", { onglet: "Offres", ligne: 2, colonne: 3, valeur: "Fermée" });
  const attente = Date.now();
  let fermee = "";
  while (Date.now() - attente < 65_000 && !/Cette offre est terminée/.test(fermee)) {
    fermee = await (await fetch(lien())).text();
    await new Promise((r) => setTimeout(r, 1000));
  }
  verifier(/Cette offre est terminée/.test(fermee) && !/prixPiece/.test(fermee), "offre fermée : message, aucun prix, en 60 s au plus");
  console.log(`offre fermée visible après ${Math.round((Date.now() - attente) / 1000)} s`);
}
if (partie("etats")) await fermeture();

await navigateur.close();
await faux("/__raz", {});
console.log(`${controles} contrôles, ${echecs.length} écart(s)`);
echecs.forEach((e) => console.log(" - " + e));
process.exit(echecs.length ? 1 : 0);
