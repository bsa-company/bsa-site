// Faux Apps Script de la machine à offres (aucun compte Google) : exécute le vrai apps-script/offres/Code.gs en mémoire.
//   npm run mock:offres        puis, dans un autre terminal :
//   OFFRES_STOCKAGE=memoire OFFRES_MEMOIRE_URL=http://localhost:4020/exec npm run dev
// Le faux Brevo (OFFRES_BREVO=memoire) répond sous /brevo/v3 ; GET /__brevo rend ce qu'il a reçu.
// Pilotage : GET /__etat (liens, onglets, mails) · POST /__mode {"mode":"succes"|"panne"|"html"|"perdu"|"muet"} · POST
// /__case {"onglet","ligne","colonne","valeur"} · POST /__lignes {"onglet","lignes"} · POST /__mails {"panne":true} (Google refuse) ou {"coupe":true} (la demande n'arrive jamais) · POST /__cache (vide les essais de
// connexion) · POST /__raz · GET /__appels (actions reçues) et POST /__appels (remise à zéro). « perdu » : la commande est enregistrée mais la réponse se perd.
import http from "node:http";
import "./sans-reseau.mjs";
import { creerBrevo, LISTE_MAGASINS } from "./faux-brevo.mjs";
import { creerMemoire } from "./faux-google.mjs";

const PORT = Number(process.env.MOCK_PORT ?? 4020);
const secret = "secret-de-test-assez-long-0123456789";
const ONGLETS = ["Produits", "Offres", "Produits des offres", "Magasins", "Commandes", "Lignes", "Journal", "Réglages", "Envois", "Lots", "Destinataires"];
let google = creerMemoire({ secret });
/** Faux Brevo, servi sous /brevo/v3 : 1 200 contacts fictifs. */
let brevo = creerBrevo({ demonstration: true });
/** Change à chaque remise à zéro : le site oublie alors son cache. */
let generation = `${Date.now()}:`;
let mode = "succes";
let mailsCoupes = false;
/** Attente avant chaque réponse, en ms (le vrai script met 1 à 3 s). */
const DELAI = Number(process.env.MOCK_DELAI ?? 0);
const reponses = new Map();
/** Actions reçues, dans l'ordre : [action, heure]. */
let appels = [];
let compteur = 0;

const json = (res, corps, statut = 200) => res.writeHead(statut, { "Content-Type": "application/json" }).end(JSON.stringify(corps));

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    let corps = "";
    for await (const morceau of req) corps += morceau;
    if (url.pathname === "/__etat") {
      const { idOffre, magasins } = google;
      return json(res, { idOffre, magasins, mails: google.etat.mails, ...Object.fromEntries(ONGLETS.map((nom) => [nom, google.classeur.lire(nom)])) });
    }
    if (url.pathname === "/__brevo") {
      const { violations, recus, appels, listes } = brevo.etat;
      return json(res, { violations, recus, appels, campagnes: brevo.miennes(), magasins: listes.get(LISTE_MAGASINS).membres.size });
    }
    if (url.pathname.startsWith("/brevo/v3/")) {
      const reponse = await brevo.appeler(req.method, url.pathname.slice("/brevo/v3".length) + url.search, corps ? JSON.parse(corps) : undefined);
      if (reponse.statut === 204) return res.writeHead(204).end();
      return json(res, reponse.corps, reponse.statut);
    }
    if (url.pathname === "/__generation") return res.end(generation);
    if (url.pathname === "/__mode") return json(res, { mode: (mode = JSON.parse(corps).mode) });
    if (url.pathname === "/__mails") {
      const { panne = false, coupe = false } = JSON.parse(corps);
      mailsCoupes = coupe;
      return json(res, { panne: (google.etat.panneMail = panne), coupe });
    }
    if (url.pathname === "/__cache") return json(res, { ok: true, vide: google.etat.cache.clear() });
    if (url.pathname === "/__appels") {
      if (req.method === "POST") appels = [];
      return json(res, appels);
    }
    if (url.pathname === "/__case") {
      const { onglet, ligne, colonne, valeur } = JSON.parse(corps);
      google.classeur.getSheetByName(onglet).getRange(ligne, colonne).setValue(valeur);
      return json(res, { ok: true });
    }
    if (url.pathname === "/__lignes") {
      const { onglet, lignes } = JSON.parse(corps);
      google.contexte.ajouterLignes_(google.classeur.getSheetByName(onglet), onglet, lignes);
      return json(res, { ok: true });
    }
    if (url.pathname === "/__raz") {
      google = creerMemoire({ secret });
      brevo = creerBrevo({ demonstration: true });
      generation = `${Date.now()}:`;
      mode = "succes";
      mailsCoupes = false;
      return json(res, { ok: true });
    }
    if (url.pathname === "/exec" && req.method === "POST") {
      if (DELAI) await new Promise((suite) => setTimeout(suite, DELAI));
      const { action } = JSON.parse(corps);
      appels.push([action, Date.now()]);
      const commande = action === "creerCommande";
      if (commande && mode === "muet") return; // ne répond jamais
      if (action === "envoyerMailsCommande" && mailsCoupes) return;
      const reponse = commande && mode === "panne" ? { ok: false, erreur: "serveur" } : google.poster(corps);
      const cle = String(++compteur);
      reponses.set(cle, commande && (mode === "html" || mode === "perdu") ? null : reponse);
      return res.writeHead(302, { Location: `http://localhost:${PORT}/echo?cle=${cle}` }).end();
    }
    if (url.pathname === "/echo") {
      const reponse = reponses.get(url.searchParams.get("cle"));
      return reponse ? json(res, reponse) : res.writeHead(200, { "Content-Type": "text/html" }).end("<html>Erreur Google</html>");
    }
    json(res, { ok: false }, 404);
  })
  .listen(PORT, () => console.log(`Faux Apps Script des offres : http://localhost:${PORT}/exec`));
