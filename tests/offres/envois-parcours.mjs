// Pages Magasins, Préparer l'envoi (destinataires, confirmation) et Envois (Playwright), avec le faux Google et le faux Brevo.
// Mêmes serveurs que gestion-parcours.mjs, plus : OFFRES_BREVO=memoire BREVO_LISTE_MAGASINS=7 CRON_SECRET=…
//   OFFRES_BREVO_TEST=essai@demo-magasins.example OFFRES_TEST_SITE=http://localhost:3100
// PARTIE=essai : verrou fermé (réglage normal). PARTIE=reel : le même serveur, avec VERCEL_ENV=production OFFRES_ENVOI_REEL=oui
//   OFFRES_ENVOI_DEPUIS=2026-01-01 : tout reste faux, et la barrière sans-reseau.mjs est obligatoire.
//   PLAYWRIGHT=~/outils-doc/node_modules CRON_SECRET=… node tests/offres/envois-parcours.mjs [adresse] [dossier de captures]
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import path from "node:path";

const require = createRequire(path.join(process.env.PLAYWRIGHT ?? path.resolve("node_modules"), "noop.js"));
const { chromium } = require("playwright");
const AXE = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const BASE = process.argv[2] ?? "http://localhost:3100";
const CAPTURES = process.argv[3];
const FAUX = process.env.MOCK_URL ?? "http://localhost:4020";
const PARTIE = process.env.PARTIE ?? "essai";
// Une ouverture lointaine (OFFRES_ENVOI_DEPUIS=2027-01-04, partie essai) : les dates annoncées commencent ce jour-là.
const LARGEURS = [375, 390, 768, 1024, 1440];
if (CAPTURES) mkdirSync(CAPTURES, { recursive: true });
let controles = 0;
const echecs = [];
const verifier = (ok, message) => (controles++, ok || echecs.push(message));
const faux = async (chemin, corps) => (await fetch(FAUX + chemin, corps ? { method: "POST", body: JSON.stringify(corps) } : undefined)).json();
const attendre = async (condition, message, delai = 20_000) => {
  for (const debut = Date.now(); Date.now() - debut < delai; await new Promise((r) => setTimeout(r, 200))) if (await condition()) return verifier(true);
  verifier(false, `attente : ${message}`);
};

await faux("/__raz", {});
if (PARTIE === "reel") {
  // Le faux catalogue devient un vrai : plus aucun nom ni identifiant DEMO.
  const etat = await faux("/__etat");
  for (let i = 0; i < etat.Produits.length; i++) {
    await faux("/__case", { onglet: "Produits", ligne: i + 2, colonne: 1, valeur: `essaiproduit${"0".repeat(7)}${i + 1}` });
    await faux("/__case", { onglet: "Produits", ligne: i + 2, colonne: 2, valeur: `Produit d'essai ${i + 1}` });
  }
}
const navigateur = await chromium.launch();
const c = await navigateur.newContext({ viewport: { width: 1440, height: 900 } });
const page = await c.newPage();
page.on("console", (m) => ["error", "warning"].includes(m.type()) && !/status of (4|5)\d\d/.test(m.text()) && echecs.push(`console ${page.url()} : ${m.text().slice(0, 300)}`));
page.on("pageerror", (e) => echecs.push(`erreur ${page.url()} : ${e.message}`));

/** Les quatre largeurs : débordement, zones tactiles, axe, capture. */
async function regarder(nom, { pleine = true } = {}) {
  for (const width of LARGEURS) {
    await page.setViewportSize({ width, height: width < 700 ? 812 : 900 });
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(250);
    const { trop, petits } = await page.evaluate(() => {
      const visible = (e) => e.checkVisibility() && e.getBoundingClientRect().width > 0;
      return {
        trop: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        petits: [...document.querySelectorAll("main button, main select, header a, header button")].filter(visible).filter((e) => e.getBoundingClientRect().height < 43.5).map((e) => e.textContent.trim()),
      };
    });
    verifier(trop <= 0, `${nom} ${width} : déborde de ${trop} px`);
    verifier(!petits.length, `${nom} ${width} : zones trop petites ${petits}`);
    if (CAPTURES) await page.screenshot({ path: path.join(CAPTURES, `${nom}-${width}.png`), fullPage: pleine });
  }
  await page.evaluate(AXE);
  const { violations } = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa"] }));
  verifier(!violations.length, `${nom} axe : ${violations.map((v) => `${v.id} ${v.nodes[0].target}`)}`);
}

/* ---------- Accès ---------- */
for (const chemin of ["/gestion/magasins", "/gestion/envois", "/gestion/envois/abcdefghijkmnpqrstuv"]) {
  const r = await fetch(BASE + chemin, { redirect: "manual" });
  verifier(r.status === 307 && r.headers.get("location").includes("/gestion/connexion"), `${chemin} sans session : ${r.status}`);
}
for (const [chemin, options] of [
  ["/api/gestion/magasins"], ["/api/gestion/magasins?q=demo"], ["/api/gestion/destinataires"], ["/api/gestion/envois"],
  ["/api/gestion/magasins", { method: "POST", headers: { origin: BASE }, body: JSON.stringify({ action: "synchroniser", nouvelle: true }) }],
  ["/api/gestion/envois", { method: "POST", headers: { origin: BASE }, body: JSON.stringify({ action: "arreter", idOffre: "abcdefghijkmnpqrstuv" }) }],
]) {
  const r = await fetch(BASE + chemin, options);
  verifier(r.status === 401 && !/magasin\d/.test(await r.text()), `${options?.method ?? "GET"} ${chemin} sans session : ${r.status}`);
}
for (const authorization of [undefined, "", "Bearer ", "Bearer undefined", "Bearer mauvais-secret-de-la-meme-taille"]) {
  const r = await fetch(`${BASE}/api/taches/offres`, { headers: authorization === undefined ? {} : { authorization } });
  verifier(r.status === 401, `tâche planifiée avec « ${authorization} » : ${r.status}`);
}
const tache = async () => (await fetch(`${BASE}/api/taches/offres`, { headers: { authorization: `Bearer ${process.env.CRON_SECRET}` } })).json();
verifier((await tache()).ok, "tâche planifiée avec son secret");

await page.goto(`${BASE}/gestion/magasins`);
await page.getByLabel("Mot de passe").fill(process.env.MOT_DE_PASSE ?? "mot-de-passe-de-test");
await page.getByRole("button", { name: "Se connecter" }).click();
await page.getByRole("heading", { name: "Magasins", exact: true }).waitFor();
// Une session, mais une autre origine : écriture refusée.
verifier((await c.request.post(`${BASE}/api/gestion/envois`, { headers: { origin: "https://autre.example" }, data: { action: "arreter", idOffre: "abcdefghijkmnpqrstuv" } })).status() === 403, "autre origine refusée");

/* ---------- Magasins ---------- */
// Phase « messageries » figée, telle que la page la reçoit : la barre et son texte.
let suite = false;
await page.route("**/api/gestion/magasins", async (route) => {
  if (route.request().method() !== "POST") return route.continue();
  while (!suite) await new Promise((r) => setTimeout(r, 100));
  suite = false;
  await route.fulfill({ json: { ok: true, etat: { numero: "1", phase: "messageries", lus: 1200, total: 1200, ecrits: 1200, aEcrire: 1200, domaines: 1240, domainesTotal: 4310, avis: "", nouveaux: 0, sansAdresse: 0, absents: 0, debut: new Date().toISOString(), fin: "" } } });
});
await page.getByRole("button", { name: "Synchroniser", exact: true }).click();
suite = true;
await page.getByText(/^Messageries vérifiées : 1\s240 domaines sur 4\s310$/).waitFor();
verifier((await page.locator("progress").evaluate((p) => p.value / p.max)).toFixed(3) === "0.288", "barre des messageries");
await regarder("messageries");
await page.unrouteAll({ behavior: "ignoreErrors" });
await page.reload();
await page.getByRole("button", { name: "Synchroniser", exact: true }).click();
await page.getByText(/Dernière synchronisation le/).waitFor({ timeout: 60_000 });
verifier(/Magasins prêts\s*1\s170/.test(await page.locator("dl").innerText()), `magasins prêts : ${await page.locator("dl").innerText()}`);
verifier((await page.locator("fieldset input:checked").evaluateAll((l) => l.map((i) => i.parentElement.textContent))).every((t) => t === "Pause"), "groupes en pause au départ");
const recherche = page.getByLabel("Enseigne, nom, ville, code postal ou adresse mail");
verifier((await recherche.getAttribute("placeholder")) === "Enseigne, nom ou adresse mail", "texte gris de la recherche");
await recherche.fill("demo magasin 1200");
await page.getByText("magasin1200@demo-magasins.example").waitFor();
const sousNom = await page.locator("li").filter({ hasText: "magasin1200@" }).locator("p").first().locator("span").nth(1).textContent();
verifier(sousNom === "DEMO Bio", `ligne sans ville ni code postal : « ${sousNom} »`);
const reponses = await Promise.all(["/api/gestion/magasins", "/api/gestion/magasins?q=demo", "/api/gestion/destinataires", "/api/gestion/envois"].map(async (u) => (await c.request.get(BASE + u)).text()));
const codes = (await faux("/__etat")).Magasins.map((m) => m.Code).filter((code) => !code.startsWith("DEMO"));
verifier(codes.length === 1200 && !codes.some((code) => reponses.some((r) => r.includes(code))), "aucun code de magasin dans les réponses");
await regarder("magasins");
await page.setViewportSize({ width: 375, height: 812 });
const lignes = await page.locator("section[aria-labelledby=titre-groupes] li").evaluateAll((l) =>
  l.map((li) => ({
    nom: li.querySelector("legend").textContent,
    coupe: [...li.querySelectorAll("p, p span, label > span")].some((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== "inline") || li.scrollWidth > li.clientWidth,
    dehors: [...li.querySelectorAll("p, label > span")].some((e) => e.getBoundingClientRect().right > innerWidth - 16),
  })),
);
verifier(lignes.map((l) => l.nom).join(" ; ") === "Carrefour franchisés ; Carrefour, autres adresses ; Proxi ; Franprix ; Leclerc, accueils des magasins ; Leclerc, noms de personnes et autres ; Système U (Super U, Hyper U, U Express, Utile) ; Adresses Gmail et messageries Google ; Adresses d'annuaire", `ordre des groupes : ${lignes.map((l) => l.nom)}`);
verifier(lignes.every((l) => !l.coupe && !l.dehors), `375 : libellés coupés ${JSON.stringify(lignes)}`);
verifier(await page.getByText("En pause : aucun mail. Petite dose : 16 % des mails du jour, 80 au plus, tous groupes confondus. Un magasin présent dans deux groupes suit le plus strict.").isVisible(), "texte d'explication");
await page.locator("fieldset").filter({ hasText: "Proxi" }).getByText("Petite dose").click();
await page.getByText("Enregistré", { exact: true }).waitFor();
const groupe = (nom) => page.locator("section[aria-labelledby=titre-groupes] li").filter({ hasText: nom });
const nombreDe = async (nom) => Number((await groupe(nom).innerText()).match(/(\d+)\smagasins?/)?.[1]);
const [accueils, noms] = [await nombreDe("Leclerc, accueils"), await nombreDe("Leclerc, noms")];
verifier(accueils > 0 && noms > 0 && accueils + noms <= 120, `deux groupes Leclerc : ${accueils} et ${noms}`);
await groupe("Leclerc, accueils").getByText("Petite dose").click();
await page.waitForFunction(() => document.querySelectorAll("section[aria-labelledby=titre-groupes] fieldset:disabled").length === 0);
await page.reload();
await groupe("Leclerc, accueils").getByText(/\d+\smagasins/).waitFor();
const choisis = await page.locator("section[aria-labelledby=titre-groupes] input:checked").evaluateAll((l) => l.map((i) => i.parentElement.textContent));
verifier(choisis.join() === "Pause,Pause,Petite dose,Pause,Petite dose,Pause,Pause,Pause,Pause", `réglages gardés : ${choisis}`);
await regarder("magasins-regles");

/* ---------- Offre ---------- */
await page.setViewportSize({ width: 1440, height: 900 });
await page.goto(`${BASE}/gestion`);
await page.getByRole("button", { name: /Préparer l'envoi/ }).click();
await page.getByRole("heading", { name: "Destinataires" }).waitFor();
const reel = PARTIE === "reel";
await page.getByText(reel ? "Envoi réel possible : les magasins recevront les mails." : "Mode essai : aucun magasin ne peut recevoir de mail.").waitFor();
await page.getByText("Cochez au moins une enseigne.").waitFor();
await page.getByLabel("Chercher une enseigne").fill("demo");
const enseigne = (nom) => page.getByRole("list", { name: "Enseignes" }).locator("li").filter({ hasText: nom });
const compteDe = (nom) => enseigne(nom).locator("span").last();
for (const nom of ["DEMO Franprix", "DEMO Super U"]) verifier((await compteDe(nom).textContent()) === "En pause", `${nom} : « ${await compteDe(nom).textContent()} »`);
const joignables = await compteDe("DEMO Leclerc").textContent();
verifier(Number(joignables) > 0 && Number(joignables) <= accueils, `Leclerc : ${joignables} joignables`);
const style = (nom) => compteDe(nom).evaluate((e) => [getComputedStyle(e).color, getComputedStyle(e).fontSize].join());
verifier((await style("DEMO Franprix")) === "rgb(82, 82, 82),14px" && (await style("DEMO Leclerc")) === (await style("DEMO Franprix")), "« En pause » : gris-600, même taille");
// Toujours cochable ; l'encadré garde sa phrase et son lien.
await enseigne("DEMO Franprix").locator("label").click();
await page.getByText("Aucun magasin à contacter avec ces réglages.").waitFor();
verifier(await page.locator("li").filter({ hasText: /écartés : groupe sensible en pause/ }).getByRole("link", { name: "Régler" }).isVisible(), "enseigne en pause : phrase et lien « Régler »");
await regarder("enseignes");
await page.setViewportSize({ width: 1440, height: 900 });
await enseigne("DEMO Franprix").locator("label").click();
await page.getByRole("button", { name: "Tout cocher" }).click();
await page.getByText(/magasins, \d jours d'envoi, du/).waitFor();
if (!reel) verifier(await page.getByText(/du lundi 4.*janvier/).isVisible(), "les dates annoncées respectent la date d'ouverture");
verifier(await page.getByText(/groupe sensible en pause/).isVisible(), "écartés par les groupes signalés");
await page.getByLabel("Mails par jour").fill("5000");
verifier((await page.getByLabel("Mails par jour").getAttribute("aria-invalid")) === "true", "plus de 1 000 par jour refusé");
await page.getByLabel("Mails par jour").fill("100");
await page.getByLabel("Mails par jour").blur();
await regarder("preparer");
await page.setViewportSize({ width: 1440, height: 900 });
const envoyer = page.getByRole("button", { name: reel ? "Envoyer aux magasins" : "Envoyer un essai par Brevo" });
const final = page.locator("dialog").getByRole("button", { name: reel ? "Envoyer aux magasins" : "Envoyer l'essai" });
const verifie = page.getByLabel("J'ai vérifié les prix et reçu le mail de test");
await envoyer.click();
await verifie.check();
verifier(await final.isDisabled(), "sans mail de test : bouton final désactivé");
await page.keyboard.press("Escape");
await page.getByRole("button", { name: "Recevoir un mail de test" }).click();
await page.getByText("Le mail de test est parti").waitFor({ timeout: 30_000 });
// Un texte changé après le test : il faut un nouveau test.
await page.getByLabel("Objet", { exact: true }).fill("Un autre objet");
await envoyer.click();
await page.locator("dialog").waitFor();
await verifie.check();
verifier(await final.isDisabled(), "texte changé après le test : bouton final désactivé");
await page.keyboard.press("Escape");
await page.getByRole("button", { name: "Recevoir un mail de test" }).click();
await page.getByText("Le mail de test est parti").waitFor({ timeout: 30_000 });
await envoyer.click();
verifier(await final.isDisabled(), "case non cochée : bouton final désactivé");
await verifie.check();
verifier(await final.isEnabled(), "testé et vérifié : bouton final actif");
await attendre(() => page.frameLocator('iframe[title="Miniature du mail"]').locator("img").evaluateAll((l) => l.length > 0 && l.every((i) => i.complete && i.naturalWidth > 0)), "photos dans la miniature du mail", 8000);
await regarder("confirmation", { pleine: false });
await page.setViewportSize({ width: 1440, height: 900 });
await final.dblclick();
await page.waitForURL(/\/gestion\/envois\/\w+/, { timeout: 60_000 });
const idOffre = page.url().split("/").pop();
let etat = await faux("/__etat");
verifier(etat.Envois.length === 1, `un seul envoi : ${etat.Envois.length}`);

if (!reel) {
  await attendre(async () => (await faux("/__brevo")).campagnes.length === 1, "campagne d'essai");
  await attendre(async () => (await faux("/__brevo")).campagnes[0].status === "queued", "campagne d'essai programmée");
  const { campagnes: [campagne], violations } = await faux("/__brevo");
  verifier(etat.Destinataires.length === 1, "essai : un seul destinataire");
  verifier(!violations.length, `faux Brevo : ${violations}`);
  verifier((await tache()).envois[0] === "programme", "tâche relancée : rien de plus");
  verifier((await faux("/__brevo")).campagnes.length === 1, "toujours une seule campagne");
  // Le PDF joint et le lien du magasin, tels que Brevo les enverrait.
  const pdf = await fetch(BASE + new URL(campagne.attachmentUrl).pathname);
  verifier(pdf.status === 200 && pdf.headers.get("content-type").startsWith("application/pdf"), "pièce jointe publique");
  const [code] = etat.Destinataires.map((d) => d["Code magasin"]);
  const visite = await c.newPage();
  const ouvrir = async (suite) => (await visite.goto(`${BASE}/offres?${suite}`, { waitUntil: "networkidle" }), (await visite.locator("h1:visible").first().innerText()).replace(/\s+/g, " "));
  for (const suite of [`o=${idOffre}&m=${code}`, `o=${idOffre}&m=${code}&utm_source=brevo&utm_campaign=x`, `o=${idOffre}&amp;m=${code}`, `o=${idOffre}&m=${code}%20`, `m=${code}&o=${idOffre}&m=`]) {
    verifier((await ouvrir(suite)) === "Les offres de la semaine", `lien suivi ${suite.replace(code, "CODE")}`);
  }
  for (const suite of [`o=${idOffre}&m=`, `o=${idOffre}`, `o=${idOffre}&m=${encodeURIComponent("{{ contact.CODE_OFFRES }}")}`, ""]) verifier(/^Cette page est réservée/.test(await ouvrir(suite)), `code vide « ${suite} »`);
  await visite.close();
} else {
  await page.getByText(/Premier départ prévu|en préparation|programmé/).first().waitFor();
}
await page.reload();
await page.getByRole("button", { name: "Arrêter l'envoi" }).waitFor();
await regarder("envoi-debut");
await page.setViewportSize({ width: 1440, height: 900 });
await page.getByRole("button", { name: "Arrêter l'envoi" }).click();
await page.locator("dialog").getByRole("button", { name: "Arrêter l'envoi" }).click();
await page.getByText(/^L'envoi est arrêté\./).waitFor();
const apres = await faux("/__brevo");
verifier(apres.campagnes.every((x) => x.status === "draft" || x.status === "suspended") && !apres.recus.length, "rien n'est parti");
await page.getByRole("button", { name: "Reprendre l'envoi" }).click();
await page.locator("dialog").getByRole("button", { name: "Reprendre l'envoi" }).click();
await page.getByText(/a repris/).waitFor();
if (reel) {
  // Suivi d'un envoi avancé, posé directement dans le faux Sheet.
  const id = "suiviessaisuiviessai";
  const lot = (n, jour, plus) => ({ idOffre: id, lot: n, jour, etape: "Programmé", prevus: 500, liste: "1", campagne: String(9000 + n), heure: `${jour}T09:00:00.000Z`, enseignes: JSON.stringify({ "DEMO Marché": 320, "DEMO Enseigne au nom vraiment très long": 180 }), controle: "OK", envoyes: 500, arrives: 491, rejets: 6, plaintes: 0, desinscrits: 3, clics: 61, ...plus });
  await faux("/__lignes", { onglet: "Offres", lignes: [{ id, titre: "Essai", statut: "Ouverte" }] });
  await faux("/__lignes", { onglet: "Envois", lignes: [{ idOffre: id, mode: "Réel", statut: "Arrêté", premierJour: "2026-12-21", parJour: 500, total: 2140, objet: "Lessive liquide concentrée 3 litres – 3,49 € HT, livraison franco en 7 à 10 jours", reglages: "{}", raison: "Trop de rejets définitifs sur le dernier lot : 16 sur 500, soit 3,2 %." }] });
  await faux("/__lignes", { onglet: "Lots", lignes: [lot(1, "2026-12-21", {}), lot(2, "2026-12-22", { rejets: 16, arrives: 480, controle: "" })] });
  await faux("/__lignes", { onglet: "Commandes", lignes: [["DEMO Marché", "Confirmée", 1090560], ["DEMO Marché", "À confirmer", 45600], ["", "Annulée", 99900]].map(([enseigne, statut, totalHt], i) => ({ numero: `BSA-T-${i}`, idOffre: id, enseigne, statut, totalHt })) });
  await page.waitForTimeout(11_000); // la copie du site est jugée fraîche 10 s, puis relue en arrière-plan
  await page.goto(`${BASE}/gestion/envois`);
  await page.waitForTimeout(2000);
  await page.reload();
  await page.getByText("Lessive liquide concentrée").first().waitFor({ timeout: 30_000 });
  await regarder("envois");
  // Depuis la liste, le bouton rouge ouvre directement la confirmation.
  await page.getByRole("link", { name: "Arrêter l'envoi" }).click();
  await page.locator("dialog").getByRole("button", { name: "Continuer l'envoi" }).click();
  await page.goto(`${BASE}/gestion/envois`);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByText("Lessive liquide concentrée").first().click();
  await page.getByRole("heading", { name: "Par enseigne" }).waitFor();
  const texte = (await page.locator("main:visible").innerText()).replace(/\s+/g, " ");
  verifier(/11 361,60 €/.test(texte) && /dont 10 905,60 € confirmés/.test(texte) && !/ouverture/i.test(texte), "montants, sans les annulées, et aucun taux d'ouverture");
  await regarder("envoi-suivi");
}
const { violations } = await faux("/__brevo");
verifier(!violations.length, `faux Brevo : ${violations}`);
await navigateur.close();
console.log(`${controles} contrôles, ${echecs.length} écart(s)`);
for (const e of echecs) console.log(`- ${e}`);
process.exit(echecs.length ? 1 : 0);
