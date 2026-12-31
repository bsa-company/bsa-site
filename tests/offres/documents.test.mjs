// Accès, PDF et mails, sans navigateur. Lecture du texte des PDF : DOC_TOOLS=~/outils-doc/node_modules (pdfjs-dist), sinon ce contrôle est passé.
import assert from "node:assert/strict";
import { randomBytes, scryptSync } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, it } from "node:test";
import sharp from "sharp";
import { COMPLET, DEMESURE, DOUZE, HOSTILE, commande, lirePhoto, produit, produitsDOffre } from "./exemples.mjs";

const empreinte = (motDePasse) => {
  const sel = randomBytes(16);
  return `scrypt.16384.8.1.${sel.toString("base64url")}.${scryptSync(motDePasse, sel, 32).toString("base64url")}`;
};
process.env.OFFRES_GESTION_HASH = empreinte("mot de passe d'été");
process.env.OFFRES_SESSION_SECRET = randomBytes(32).toString("base64url");
process.env.OFFRES_STOCKAGE = "memoire";
const { cleDEssai, motDePasseJuste, sessionValide, valeurDeSession } = await import("../../lib/offres/acces.ts");
const { jetonDuBon, jetonValide } = await import("../../lib/offres/jetons.ts");
const { cleDesLiens } = await import("../../lib/offres/stockage.ts");
const { pdfFiches } = await import("../../lib/offres/pdf/fiche.ts");
const { pdfBon } = await import("../../lib/offres/pdf/bon.ts");
const { mailOffre, objetPropose } = await import("../../lib/offres/mails/offre.ts");
const { mailCommande } = await import("../../lib/offres/mails/commande.ts");
const { euros } = await import("../../lib/offres/format.ts");
const net = (texte) => texte.replace(/\s+/g, " ");

describe("accès", () => {
  const maintenant = Date.UTC(2026, 11, 23);
  it("mot de passe : seul le bon passe, quelle que soit la forme des accents", async () => {
    assert.equal(await motDePasseJuste("mot de passe d'été"), true);
    assert.equal(await motDePasseJuste("mot de passe d'été".normalize("NFD")), true);
    for (const faux of ["", "mot de passe", "mot de passe d'été "]) assert.equal(await motDePasseJuste(faux), false);
  });
  it("session : 90 jours, puis expirée ; falsifiée ou vide, refusée", () => {
    const valeur = valeurDeSession(maintenant);
    const jours = (n) => maintenant + n * 86_400_000;
    assert.equal(sessionValide(valeur, jours(89)), true);
    assert.equal(sessionValide(valeur, jours(91)), false);
    const [fin, signature] = valeur.split(".");
    for (const faux of [undefined, "", "oui", `${Number(fin) + 1}.${signature}`, `${fin}.${"A".repeat(43)}`, `${fin}.`, `${valeur}x`]) assert.equal(sessionValide(faux, maintenant), false);
  });
  it("changer le mot de passe ou retirer une variable ferme les sessions", async () => {
    const valeur = valeurDeSession();
    const avant = process.env.OFFRES_GESTION_HASH;
    process.env.OFFRES_GESTION_HASH = empreinte("un autre");
    assert.equal(sessionValide(valeur), false);
    delete process.env.OFFRES_GESTION_HASH;
    assert.equal(sessionValide(valeurDeSession()), false);
    assert.equal(await motDePasseJuste(""), false);
    process.env.OFFRES_GESTION_HASH = avant;
    assert.equal(sessionValide(valeur), true);
  });
  it("le compteur d'essais ne contient pas l'adresse du visiteur", () => {
    const cle = cleDEssai(new Request("http://x", { headers: { "x-forwarded-for": "203.0.113.7" } }));
    assert.match(cle, /^[\w-]{43}$/);
  });
  it("bon de commande : le jeton d'un numéro n'ouvre pas les autres", () => {
    const jeton = jetonDuBon("CMD-2026-0001");
    assert.equal(jetonValide("CMD-2026-0001", jeton), true);
    for (const faux of [null, "", "x", jetonDuBon("CMD-2026-0002")]) assert.equal(jetonValide("CMD-2026-0001", faux), false);
  });
  it("OFFRES_STOCKAGE=memoire est refusé en production, sans repli sur le script", () => {
    const { NODE_ENV } = process.env;
    Object.assign(process.env, { NODE_ENV: "production", OFFRES_SCRIPT_URL: "http://localhost:9/exec", OFFRES_SCRIPT_SECRET: "x" });
    assert.throws(cleDesLiens, /OFFRES_STOCKAGE/);
    if (NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = NODE_ENV;
    delete process.env.OFFRES_SCRIPT_URL;
    delete process.env.OFFRES_SCRIPT_SECRET;
    assert.ok(cleDesLiens());
  });
});

describe("PDF", async () => {
  const pdfjs = process.env.DOC_TOOLS && (await import(createRequire(path.join(process.env.DOC_TOOLS, "noop.js")).resolve("pdfjs-dist/legacy/build/pdf.mjs")));
  const lire = async (octets) => {
    const doc = await pdfjs.getDocument({ data: new Uint8Array(octets), verbosity: 0 }).promise;
    return Promise.all(Array.from({ length: doc.numPages }, async (_, i) => net((await (await doc.getPage(i + 1)).getTextContent()).items.map((t) => t.str).join(" "))));
  };
  const nombreDePages = (octets) => octets.toString("latin1").match(/\/Type \/Page\b/g).length;
  it("fiche : montants exacts, une page par produit, après le bon vierge", async (t) => {
    const octets = await pdfFiches([COMPLET, produit({ nom: "DEMO Minimal", tva: 55 })], lirePhoto);
    assert.equal(nombreDePages(octets), 3);
    if (!pdfjs) return t.diagnostic("texte non lu : DOC_TOOLS absent");
    const [bon, complet, minimal] = await lire(octets);
    assert.ok(bon.includes("BON DE COMMANDE") && !complet.includes("BON DE COMMANDE"));
    assert.ok(complet.includes('Cliquez sur "Voir les offres et commander" dans le mail, remplissez le bon de commande joint, ou appelez le'), complet);
    for (const attendu of ["3,49 € HT", "167,52 € HT", "670,08 € HT", "TVA 20 % en sus", "2,34 € HT", "franco, 7 à 10 jours", "au choix"]) assert.ok(complet.includes(attendu), `${attendu} : ${complet}`);
    assert.ok(minimal.includes("TVA 5,5 % en sus") && !/undefined|null|NaN/.test(minimal));
  });
  it("12 produits, 36 photos différentes : moins de 3,7 Mo ; textes démesurés ou hostiles : une page, aucune erreur", async () => {
    const douze = await pdfFiches(produitsDOffre(12), lirePhoto);
    assert.equal(nombreDePages(douze), 2 + 12);
    assert.ok(douze.length < 3.7 * 1024 * 1024, `${douze.length} octets`);
    assert.equal(nombreDePages(await pdfFiches([DEMESURE, HOSTILE], lirePhoto)), 1 + 2);
  });
  /** Photo minuscule, différente pour chaque identifiant : ces tests regardent la mise en page, pas le poids. */
  const photoLegere = (id) => sharp({ create: { width: 40 + (id.length % 7), height: 30, channels: 3, background: "#1769aa" } }).jpeg().toBuffer();
  it("photo : une seule image dans le fichier pour le bon et la fiche", async () => {
    const images = async (p) => (await pdfFiches([p], photoLegere)).toString("latin1").match(/\/Subtype \/Image\b/g)?.length ?? 0;
    assert.equal(await images(COMPLET), 3);
    assert.equal(await images({ ...COMPLET, supplements: [] }), 1);
    assert.equal(await images(produit()), 0);
  });
  for (const [nombre, pagesDuBon] of [[1, 1], [3, 1], [4, 2], [12, 2]]) {
    it(`bon vierge, ${nombre} produit(s) : ${pagesDuBon} page(s), puis les fiches`, async (t) => {
      const produits = produitsDOffre(nombre);
      const octets = await pdfFiches(produits, photoLegere);
      assert.equal(nombreDePages(octets), pagesDuBon + nombre);
      if (!pdfjs) return t.diagnostic("texte non lu : DOC_TOOLS absent");
      const pages = await lire(octets);
      const bon = pages.slice(0, pagesDuBon);
      for (const attendu of [
        "OFFRES DE LA SEMAINE • MAGASINS", "BON DE COMMANDE", "N° de commande (facultatif)", "COORDONNÉES DU MAGASIN", "Société (raison sociale)", "SIRET",
        "Adresse de livraison (si différente)", "Code postal et ville (facturation)", "Téléphone portable", "Tél. magasin (facultatif)", "E-mail",
      ]) assert.ok(bon[0].includes(attendu), attendu);
      for (const page of bon) for (const titre of ["VISUEL", "PRODUIT", "MINIMUM", "PRIX HT CARTON", "NB CARTONS", "MONTANT HT"]) assert.ok(page.includes(titre), titre);
      // La dernière page du bon : un produit au moins, le total et la signature, ensemble.
      for (const attendu of [
        "Carton de", "TOTAL COMMANDE HT", "Prix hors taxes, TVA en sus. Livraison franco de port. Visuels non contractuels.", "CONDITIONS ET VALIDATION",
        "Mode de paiement (cochez une case)", "À la commande", "À la livraison", "À 30 jours",
        "Observations", "BON POUR ACCORD", "Cachet et signature", "À renvoyer rempli et signé à raphael@bsa-company.com",
      ]) assert.ok(bon.at(-1).includes(attendu), attendu);
      assert.ok(!/45 jours|60 jours/.test(pages.join(" ")));
      bon.forEach((page, i) => {
        assert.equal(page.includes(`Page ${i + 1} / ${pagesDuBon}`), pagesDuBon > 1);
        assert.equal(page.includes("Bon de commande (suite)"), i > 0);
      });
      const tout = bon.join(" ");
      let place = -1;
      for (const p of produits) {
        const ici = tout.indexOf(p.nom, place + 1);
        assert.ok(ici > place, `ordre : ${p.nom}`);
        place = ici;
        assert.ok(tout.includes(net(`${euros(p.prixPiece * p.piecesParCarton)} ${euros(p.prixPiece)} la pièce`)), p.nom);
      }
      assert.equal(tout.match(/4 cartons 192 pièces/g).length, nombre);
      for (const attendu of ["TVA 20 %, livraison 7 à 10 jours", ...(nombre >= 3 ? ["TVA 5,5 %, livraison 2 jours", "TVA 10 %, livraison 1 jour"] : [])]) assert.ok(tout.includes(attendu), attendu);
      assert.ok(!pages.slice(pagesDuBon).join(" ").includes("BON DE COMMANDE"));
    });
  }
  it("bon vierge : aucun texte hors de la page ni collé au bord, même démesuré, sans photo ou illisible", async (t) => {
    const octets = await pdfFiches([DEMESURE, HOSTILE, produit({ nom: "M".repeat(80) })], lirePhoto);
    assert.equal(nombreDePages(octets), 1 + 3);
    if (!pdfjs) return t.diagnostic("texte non lu : DOC_TOOLS absent");
    const page = await (await pdfjs.getDocument({ data: new Uint8Array(octets), verbosity: 0 }).promise).getPage(1);
    for (const { str, transform, width } of (await page.getTextContent()).items) {
      if (str.trim()) assert.ok(transform[4] >= 44.9 && transform[4] + width <= 550.8 && transform[5] > 25, `${str} : ${transform[4]} + ${width}`);
    }
  });
  it("bon : montants, mention selon le type, 12 lignes", async (t) => {
    const enLigne = await pdfBon(commande([{}]));
    const aSigner = await pdfBon(commande(DOUZE, { type: "Bon à signer", statut: "En attente de signature" }));
    assert.ok(nombreDePages(aSigner) >= 2);
    if (!pdfjs) return t.diagnostic("texte non lu : DOC_TOOLS absent");
    const [a, b] = [(await lire(enLigne)).join(" "), (await lire(aSigner)).join(" ")];
    assert.ok(a.includes("167,52 €") && a.includes("670,08 €") && a.includes("804,10 €") && /Validé en ligne/.test(a) && !/Cachet/.test(a), a);
    assert.ok(/Cachet et signature/.test(b) && !/Validé en ligne/.test(b));
    for (let i = 1; i <= 12; i++) assert.ok(b.includes(String(i)));
    assert.ok(a.includes("Paiement choisi À 30 jours") && a.includes("Livraison franco sous 7 à 10 jours") && a.includes("Franco de port, sous 7 à 10 jours"), a);
    // Ancienne commande : un sous-total par mode.
    assert.ok(!b.includes("Paiement choisi") && b.includes("À la livraison") && b.includes("À 60 jours"));
    // Numéros dans la même rangée ; un numéro vide n'est pas montré.
    assert.ok(a.includes("Téléphone portable 06 99 00 12 34 Tél. du magasin 01 99 00 12 34"), a);
    const base = commande([{}]);
    const avec = async (plus) => (await lire(await pdfBon({ ...base, coordonnees: { ...base.coordonnees, ...plus } }))).join(" ");
    assert.ok(!(await avec({ telephone: "" })).includes("Tél. du magasin") && !(await avec({ portable: "" })).includes("Téléphone portable"));
    const [delais] = await lire(await pdfBon(commande([{}, { livraisonMin: 1, livraisonMax: 1 }])));
    assert.ok(delais.includes("Livraison franco sous 1 jour") && delais.includes("Franco de port, délai indiqué par produit"), delais);
  });
});

describe("mails", () => {
  const offre = (produits, plus = {}) => mailOffre({ produits, objet: "", introduction: "", lien: "https://x.example/offres?o=a&m=b", photo: () => "cid:photo", fiche: (id) => `https://x.example/fiche/${id}`, logo: "cid:logo", ...plus });
  it("offre : montants, texte brut, moins de 90 Ko pour 12 produits", () => {
    const { html, texte, objet } = offre([COMPLET]);
    for (const corps of [html, texte]) for (const attendu of ["167,52", "670,08", "3,49"]) assert.ok(corps.includes(attendu), attendu);
    assert.equal(objet, objetPropose([COMPLET]));
    for (const corps of [html, texte]) {
      assert.ok(net(corps).includes("Vous préférez le papier ? Le bon de commande à remplir et la présentation de chaque produit sont en pièce jointe."));
      assert.ok(!corps.includes("Vous trouverez la présentation"));
    }
    assert.ok(html.includes("o=a&#38;m=b") && texte.includes("o=a&m=b"));
    assert.ok(Buffer.byteLength(offre(Array(12).fill(DEMESURE)).html) < 90 * 1024);
  });
  it("saisies hostiles : échappées partout, objet sur une ligne", () => {
    const { html, objet } = offre([HOSTILE], { objet: "Objet\r\nBcc: x@x.example <b>", introduction: '<script>x</script>\n"><img src=x>' });
    assert.ok(!/<script|<img src=x|<b>gras/.test(html));
    assert.ok(!/[\r\n]/.test(objet));
    const coordonnees = { ...commande([{}]).coordonnees, magasin: "<script>x</script>\r\nBcc: x", observations: "<img src=x onerror=1>\n=1+1" };
    for (const nature of ["reception", "alerte", "confirmation"]) {
      const mail = mailCommande(commande([{ nom: HOSTILE.nom }], { coordonnees, magasin: coordonnees.magasin }), nature);
      assert.ok(!/<script|<img src=x/.test(mail.html) && !/[\r\n]/.test(mail.objet), nature);
    }
  });
  it("offre : délai de chaque produit, paiement au choix, objet selon les délais", () => {
    const deux = [produit(), produit({ livraisonMin: 1, livraisonMax: 1 })];
    for (const corps of [offre(deux).html, offre(deux).texte].map(net)) {
      for (const attendu of ["Livraison franco sous 7 à 10 jours", "Livraison franco sous 1 jour", "Paiement au choix : à la commande, à la livraison ou à 30 jours."]) {
        assert.ok(corps.includes(attendu), attendu);
      }
      assert.ok(!corps.includes("Paiement à") && !/45|60.jours/.test(corps.replace(/<[^>]*>/g, "")));
    }
    assert.equal(net(objetPropose([produit(), produit()])), "2 produits en stock cette semaine, livraison franco en 7 à 10 jours");
    assert.equal(net(objetPropose(deux)), "2 produits en stock cette semaine, livraison franco");
  });
  it("commande : paiement choisi et délais, au magasin comme à BSA ; ancienne commande : un montant par mode", () => {
    const choisie = commande([{ paiement: "À 45 jours" }, { paiement: "À 45 jours", livraisonMin: 2, livraisonMax: 2 }]);
    for (const nature of ["reception", "alerte", "confirmation"]) {
      const { html, texte } = mailCommande(choisie, nature);
      for (const corps of [html, texte].map(net)) {
        for (const attendu of ["Paiement choisi : à 45 jours", "Livraison franco sous 7 à 10 jours", "Livraison franco sous 2 jours"]) assert.ok(corps.includes(attendu), `${nature} : ${attendu}`);
      }
    }
    const ancienne = net(mailCommande(commande([{}, { paiement: "À la livraison" }]), "alerte").texte);
    assert.ok(!ancienne.includes("Paiement choisi") && /Paiement à la livraison : .* TTC/.test(ancienne) && /Paiement à 30 jours : .* TTC/.test(ancienne));
  });
  it("fiche technique : lien sous les détails de son produit seulement, en HTML et en texte", () => {
    const sans = offre([produit()]);
    for (const corps of [sans.html, sans.texte]) assert.ok(!/fiche technique/i.test(corps));
    const { html, texte } = offre([produit({ nom: "DEMO Un" }), produit({ nom: "DEMO Deux", ficheTechnique: "fiche_de_test_1" })]);
    assert.equal(html.match(/Voir la fiche technique \(PDF\)/g).length, 1);
    assert.ok(html.indexOf("DEMO Deux") < html.indexOf('href="https://x.example/fiche/fiche_de_test_1"'));
    assert.ok(texte.includes("Voir la fiche technique (PDF) : https://x.example/fiche/fiche_de_test_1"));
  });
  it("signature : la même partout, deux colonnes, liens cliquables, site en gras et souligné, rien d'autre qu'une police du système", () => {
    const mails = [offre([produit()]), mailCommande(commande([{}]), "reception"), mailCommande(commande([{}]), "confirmation")];
    for (const { html, texte } of mails) {
      for (const attendu of ["Raphael Ayache", "BSA Company", "07 44 79 32 41", "raphael@bsa-company.com", "94000 Créteil", "www.bsa-company.com"]) {
        assert.ok(net(html).includes(attendu) && net(texte).includes(attendu), attendu);
      }
      assert.match(html, /<a href="https:\/\/www\.bsa-company\.com" style="color:#241A5E;font-weight:700;text-decoration:underline;">/);
      assert.match(html, /href="tel:\+33744793241"/);
      assert.match(html, /width="96" height="56" alt="BSA Company"/);
      assert.ok(!/IBM Plex|@font-face|fonts\.g|linkedin|<svg|slogan/i.test(html));
    }
  });
  it("alerte à BSA : les deux numéros cliquables ; un numéro vide n'est pas montré", () => {
    const deux = mailCommande(commande([{}]), "alerte");
    assert.ok(deux.html.includes('href="tel:0699001234"') && deux.html.includes('href="tel:0199001234"') && deux.texte.includes("Téléphone du magasin : 01 99 00 12 34"));
    const base = commande([{}]);
    const seul = mailCommande({ ...base, coordonnees: { ...base.coordonnees, telephone: "" } }, "alerte");
    for (const corps of [seul.html, seul.texte]) assert.ok(corps.includes("Téléphone portable") && !corps.includes("Téléphone du magasin"));
    const ancien = mailCommande({ ...base, coordonnees: { ...base.coordonnees, portable: "" } }, "alerte");
    for (const corps of [ancien.html, ancien.texte]) assert.ok(!corps.includes("Téléphone portable") && corps.includes("Téléphone du magasin"));
  });
  it("commande : mêmes montants que la page, jamais « ferme » pour un bon à signer", () => {
    const ferme = mailCommande(commande([{}]), "reception");
    assert.ok(ferme.html.includes("670,08") && ferme.texte.includes("804,10"));
    const bon = mailCommande(commande([{}], { type: "Bon à signer", statut: "En attente de signature" }), "reception");
    assert.ok(/sign/i.test(bon.texte) && !/commande est enregistrée/.test(bon.texte));
  });
});
