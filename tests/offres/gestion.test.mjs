// Espace /gestion et mails : apps-script/offres/Code.gs exécuté dans Node sur de faux services Google.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { calculerTotaux } from "../../lib/offres/calcul.ts";
import { creerDemonstration, creerGoogle } from "./faux-google.mjs";

/** Colonnes de chaque onglet dans les versions déjà installées chez BSA. */
const JOUR_3 = { Produits: 20, Offres: 8, "Produits des offres": 18, Magasins: 20, Commandes: 28, Lignes: 9, Journal: 3 };
const JOUR_2 = { Produits: 20, Offres: 6, "Produits des offres": 18, Magasins: 11, Commandes: 27, Lignes: 9, Journal: 3 };
const JOUR_1 = { Produits: 16, Offres: 4, "Produits des offres": 14, Magasins: 11, Commandes: 23, Lignes: 9, Journal: 3 };
const id = (lettre, n = 1) => lettre.repeat(19) + n;
const produit = (n, plus = {}) => ({
  id: id("p", n), nouveau: true, nom: `Produit ${n}`, description: "", caracteristiques: "", conditionnement: "", prixPiece: 349,
  piecesParCarton: 48, minimum: 4, tva: 200, paiement: "À 30 jours", prixConseille: null, photo: "photo_de_test", supplements: [], ...plus,
});
const coordonnees = {
  magasin: "<b>Magasin</b>", societe: "Société", siret: "01234567890123", contact: "Claude", telephone: "0199001234", email: "achats@magasin.example",
  adresse: "12 rue", codePostal: "01000", ville: "Ville", facturationAdresse: "", facturationCodePostal: "", facturationVille: "", observations: "",
};
/** Un Sheet réel (aucune donnée DEMO) avec un magasin. */
function preparer() {
  const g = creerGoogle();
  g.contexte.initialiser();
  g.contexte.ajouterLignes_(g.classeur.getSheetByName("Magasins"), "Magasins", [{ code: id("m"), magasin: "Magasin" }]);
  const produits = () => g.appeler("lireGestion").produits;
  const enregistrer = (...liste) => liste.forEach((donnees) => assert.deepEqual(g.appeler("enregistrerProduit", { donnees }), { ok: true }));
  const commander = (idOffre, plus = {}) => {
    const { offre } = g.appeler("lireOffre", { idOffre, codeMagasin: "" });
    const lignes = offre.produits.map((p) => ({ ...p, cartons: p.minimum }));
    return g.appeler("creerCommande", {
      donnees: {
        idOffre, codeMagasin: id("m"), cle: randomUUID(), quantites: Object.fromEntries(lignes.map((l) => [l.id, l.cartons])),
        totalHt: calculerTotaux(lignes).ht, coordonnees, ...plus,
      },
    });
  };
  const ouvrir = () => {
    const { id: idOffre } = g.appeler("creerOffre");
    assert.ok(g.appeler("changerStatutOffre", { idOffre, de: "Brouillon", vers: "Ouverte" }).ok);
    return idOffre;
  };
  return { ...g, produits, enregistrer, commander, ouvrir };
}
const mail = (cible, nature) => ({ cible, nature, objet: `Objet\n${cible}`, html: "<p>Texte</p>", texte: "Texte" });
const pdf = { nom: "bon.pdf", base64: Buffer.from("%PDF").toString("base64") };

describe("mise à jour d'un Sheet déjà installé", () => {
  for (const [version, ANCIEN] of [["jour 1", JOUR_1], ["jour 2", JOUR_2], ["jour 3", JOUR_3]]) it(`${version} : initialiser ajoute les colonnes à la fin, sans rien perdre ni déplacer, et les nouveaux onglets, et peut être relancé`, () => {
    const g = creerGoogle();
    const entiers = Object.fromEntries(Object.entries(g.contexte.ONGLETS).map(([nom, colonnes]) => [nom, [...colonnes]]));
    for (const [nom, n] of Object.entries(ANCIEN)) g.contexte.ONGLETS[nom].splice(n);
    for (const nom of Object.keys(entiers)) if (!ANCIEN[nom]) delete g.contexte.ONGLETS[nom];
    g.contexte.initialiser();
    g.contexte.creerDemo();
    assert.equal(g.classeur.getSheets().length, 7);
    const { idOffre, m } = Object.fromEntries([["idOffre", g.classeur.lire("Offres")[0].ID], ["m", g.classeur.lire("Magasins")[0].Code]]);
    const { offre } = g.appeler("lireOffre", { idOffre, codeMagasin: "" });
    const p = offre.produits[0];
    const donnees = { idOffre, codeMagasin: m, cle: randomUUID(), quantites: { [p.id]: 4 }, totalHt: p.prixPiece * p.piecesParCarton * 4, coordonnees };
    assert.ok(g.appeler("creerCommande", { donnees }).ok);
    const avant = Object.fromEntries(Object.keys(JOUR_1).map((nom) => [nom, g.classeur.getSheetByName(nom).cases.map((l) => [...l])]));
    assert.equal(avant.Commandes[0].length, ANCIEN.Commandes);

    for (const [nom, colonnes] of Object.entries(entiers)) (g.contexte.ONGLETS[nom] ??= []).splice(0, Infinity, ...colonnes);
    for (let fois = 0; fois < 2; fois++) {
      g.contexte.initialiser();
      for (const [nom, n] of Object.entries(ANCIEN)) {
        const { cases } = g.classeur.getSheetByName(nom);
        assert.deepEqual(cases.map((l) => l.slice(0, n)), avant[nom], nom);
        assert.deepEqual(cases[0], entiers[nom].map((c) => c[1]), nom);
        assert.ok(g.classeur.getSheetByName(nom).gras);
      }
    }
    assert.deepEqual(g.classeur.getSheets().map((f) => f.nom), Object.keys(entiers));
    for (const [nom, colonnes] of Object.entries(entiers)) {
      assert.deepEqual(g.classeur.getSheetByName(nom).cases[0], colonnes.map((c) => c[1]), nom);
      assert.ok(g.classeur.getSheetByName(nom).maxColonnes >= colonnes.length, nom);
    }
    // Les anciennes données restent lisibles : commande sans « Type » = « En ligne ».
    const { commandes } = g.appeler("lireCommandes");
    assert.deepEqual([commandes[0].type, commandes[0].statut, commandes[0].totalHt], ["En ligne", "À confirmer", 8160]);
    assert.equal(g.appeler("lireGestion").produits.length, 6);
    assert.equal(g.appeler("creerCommande", { donnees }).doublon, true);
  });
  it("jour 3 : le nouveau script marche avant et après initialiser, avec l'ancien site, sans rien perdre", () => {
    const g = creerGoogle();
    const RECENTS = ["Produits", "Produits des offres", "Lignes"];
    const retires = Object.fromEntries(RECENTS.map((nom) => [nom, g.contexte.ONGLETS[nom].splice(-2)]));
    assert.deepEqual(Object.values(retires).flat().map((c) => c[0]), Array(3).fill(["livraisonMin", "livraisonMax"]).flat());
    g.contexte.initialiser();
    g.contexte.creerDemo();
    const cases = () => Object.fromEntries(RECENTS.map((nom) => [nom, g.classeur.getSheetByName(nom).cases.map((l) => [...l])]));
    const avant = cases();
    for (const nom of RECENTS) g.contexte.ONGLETS[nom].push(...retires[nom]);

    const idOffre = g.classeur.lire("Offres")[0].ID;
    const codeMagasin = g.classeur.lire("Magasins")[0].Code;
    const commander = () => {
      const { offre } = g.appeler("lireOffre", { idOffre, codeMagasin: "" });
      assert.equal(offre.produits.length, 6);
      assert.ok(offre.produits.every((p) => p.livraisonMin === 7 && p.livraisonMax === 10));
      const lignes = offre.produits.map((p) => ({ ...p, cartons: p.minimum }));
      const donnees = { idOffre, codeMagasin, cle: randomUUID(), quantites: Object.fromEntries(lignes.map((l) => [l.id, l.cartons])), totalHt: calculerTotaux(lignes).ht, coordonnees };
      const reponse = g.appeler("creerCommande", { donnees });
      assert.deepEqual(reponse.commande.lignes.map((l) => l.paiement), offre.produits.map((p) => p.paiement));
      assert.ok(reponse.commande.lignes.every((l) => l.livraisonMin === 7 && l.livraisonMax === 10));
    };
    commander();
    assert.equal(g.appeler("lireGestion").produits.length, 6);
    const lignes = cases().Lignes;
    for (let fois = 0; fois < 2; fois++) g.contexte.initialiser();
    for (const nom of RECENTS) {
      const apres = g.classeur.getSheetByName(nom).cases;
      const n = JOUR_3[nom];
      assert.deepEqual(apres.map((l) => l.slice(0, n)), (nom === "Lignes" ? lignes : avant[nom]).map((l) => l.slice(0, n)), nom);
      assert.deepEqual(apres[0].slice(n), ["Livraison min (jours)", "Livraison max (jours)"], nom);
    }
    commander();
  });
  it("colonne étrangère à la place d'une nouvelle : le script s'arrête sans rien écrire", () => {
    const g = creerGoogle();
    g.contexte.ONGLETS.Offres.splice(4);
    g.contexte.initialiser();
    g.classeur.getSheetByName("Offres").getRange(1, 5).setValue("Ma note");
    g.contexte.ONGLETS.Offres.push(["objet", "Objet du mail", "t"], ["introduction", "Introduction", "t"]);
    const avant = JSON.stringify(g.classeur.getSheets().map((f) => f.cases));
    assert.throws(() => g.contexte.initialiser(), /Rien n'a été modifié/);
    assert.equal(JSON.stringify(g.classeur.getSheets().map((f) => f.cases)), avant);
  });
});

describe("produits", () => {
  it("ajout rejoué : un seul produit ; modification, archivage, restauration", () => {
    const g = preparer();
    g.enregistrer(produit(1), produit(1), produit(2, { nom: "=1+1", supplements: [{ photo: "photo_deux", legende: "-10 %" }] }));
    assert.deepEqual(g.produits().map((p) => [p.nom, p.selectionne, p.archive]), [["Produit 1", true, false], ["=1+1", true, false]]);
    assert.deepEqual(g.produits()[1].supplements, [{ photo: "photo_deux", legende: "-10 %" }]);
    assert.equal(g.classeur.lire("Produits")[1].Nom, "'=1+1");
    const cree = g.classeur.lire("Produits")[0]["Créé le"];
    g.enregistrer(produit(1, { nouveau: false, prixPiece: 500 }));
    assert.equal(g.produits()[0].prixPiece, 500);
    assert.equal(g.classeur.lire("Produits")[0]["Créé le"], cree);
    assert.equal(g.appeler("enregistrerProduit", { donnees: produit(9, { nouveau: false }) }).erreur, "produit_inconnu");
    assert.equal(g.appeler("enregistrerProduit", { donnees: produit(9, { prixPiece: 3.49 }) }).erreur, "invalide");
    g.appeler("archiverProduit", { id: id("p"), archive: true });
    assert.equal(g.produits()[0].archive, true);
    g.appeler("archiverProduit", { id: id("p"), archive: false });
    assert.deepEqual([g.produits()[0].archive, g.produits()[0].selectionne, g.produits().length], [false, true, 2]);
    assert.equal(g.etat.verrous, 0);
  });
  it("ancien site (sans délai) et nouveau site (sans paiement) : la valeur du Sheet est gardée", () => {
    const g = preparer();
    const sans = (donnees, ...cles) => Object.fromEntries(Object.entries(donnees).filter(([cle]) => !cles.includes(cle)));
    const lu = () => g.produits().map((p) => [p.paiement, p.livraisonMin, p.livraisonMax]);
    g.enregistrer(produit(1, { paiement: "À 60 jours" }), sans(produit(2, { livraisonMin: 2, livraisonMax: 3 }), "paiement"));
    assert.deepEqual(lu(), [["À 60 jours", 7, 10], ["À 30 jours", 2, 3]]);
    g.enregistrer(sans(produit(1, { nouveau: false, livraisonMin: 1, livraisonMax: 1 }), "paiement"), produit(2, { nouveau: false, paiement: "À la livraison" }));
    assert.deepEqual(lu(), [["À 60 jours", 1, 1], ["À la livraison", 2, 3]]);
    // Case vidée à la main : 7 à 10. Délai illisible ou impossible : produit écarté, jamais deviné.
    const feuille = g.classeur.getSheetByName("Produits");
    feuille.getRange(2, 21).setValue("");
    feuille.getRange(2, 22).setValue("");
    assert.deepEqual(lu()[0], ["À 60 jours", 7, 10]);
    for (const [min, max] of [["bientôt", 10], [0, 10], [11, 10], [7, 121], [1.5, 10]]) {
      feuille.getRange(2, 21).setValue(min);
      feuille.getRange(2, 22).setValue(max);
      assert.equal(g.produits().length, 1, `${min} / ${max}`);
      assert.equal(g.appeler("enregistrerProduit", { donnees: produit(3, { livraisonMin: min, livraisonMax: max }) }).erreur, "invalide", `${min} / ${max}`);
    }
  });
  it("cocher un produit ou tous, sans toucher aux autres colonnes", () => {
    const g = preparer();
    g.enregistrer(produit(1), produit(2), produit(3));
    g.appeler("cocherProduits", { ids: [id("p", 2)], selectionne: false });
    assert.deepEqual(g.produits().map((p) => p.selectionne), [true, false, true]);
    g.appeler("cocherProduits", { ids: [1, 2, 3].map((n) => id("p", n)), selectionne: false });
    assert.deepEqual(g.produits().map((p) => p.selectionne), [false, false, false]);
    assert.equal(g.appeler("cocherProduits", { ids: ["inconnu"], selectionne: true }).erreur, "invalide");
    assert.equal(g.appeler("cocherProduits", { ids: [id("z")], selectionne: true }).erreur, "produit_inconnu");
  });
  it("photo : JPEG seulement, lisible depuis /gestion avant l'enregistrement du produit, par tous après", () => {
    const g = preparer();
    assert.equal(g.appeler("enregistrerPhoto", { type: "text/html", base64: "AAAA" }).erreur, "photo");
    const { id: photo } = g.appeler("enregistrerPhoto", { type: "image/jpeg", base64: "/9j/" });
    assert.equal(g.appeler("lirePhoto", { idPhoto: photo }).erreur, "photo");
    assert.equal(g.appeler("lirePhoto", { idPhoto: photo, gestion: true }).ok, true);
    g.enregistrer(produit(1, { supplements: [{ photo, legende: "" }] }));
    assert.equal(g.appeler("lirePhoto", { idPhoto: photo }).ok, true);
    g.ajouterPhoto("fichier_prive_du_drive", Buffer.from("x"), "image/jpeg");
    assert.equal(g.appeler("lirePhoto", { idPhoto: "fichier_prive_du_drive", gestion: true }).erreur, "photo");
    // Un nom de produit égal à un ID de fichier n'ouvre pas ce fichier.
    g.enregistrer(produit(2, { nom: "fichier_prive_du_drive" }));
    assert.equal(g.appeler("lirePhoto", { idPhoto: "fichier_prive_du_drive" }).erreur, "photo");
  });
});

describe("offres", () => {
  it("un seul brouillon, mis à jour ; les décochés et les archivés n'y sont pas ; invisible pour un magasin", () => {
    const g = preparer();
    assert.equal(g.appeler("creerOffre").erreur, "vide");
    g.enregistrer(...[1, 2, 3, 4].map((n) => produit(n)));
    g.appeler("cocherProduits", { ids: [id("p", 2)], selectionne: false });
    g.appeler("archiverProduit", { id: id("p", 3), archive: true });
    const { id: brouillon } = g.appeler("creerOffre");
    assert.match(brouillon, /^[a-z2-9]{20}$/);
    assert.deepEqual(g.appeler("lireOffreGestion", { idOffre: brouillon }).offre.produits.map((p) => p.nom), ["Produit 1", "Produit 4"]);
    assert.equal(g.appeler("lireOffre", { idOffre: brouillon, codeMagasin: id("m") }).offre, null);
    g.appeler("enregistrerTextes", { idOffre: brouillon, objet: "=Mon objet", introduction: "Bonjour" });
    g.appeler("cocherProduits", { ids: [id("p", 2)], selectionne: true });
    assert.equal(g.appeler("creerOffre").id, brouillon);
    const { offre } = g.appeler("lireOffreGestion", { idOffre: brouillon });
    assert.deepEqual([offre.objet, offre.introduction, offre.produits.length], ["=Mon objet", "Bonjour", 3]);
    assert.deepEqual([g.classeur.lire("Offres").length, g.classeur.lire("Produits des offres").length], [1, 3]);
  });
  it("délai : figé dans l'offre et dans la commande ; changé, il refait le brouillon et arrête un envoi préparé avec l'ancien", () => {
    const g = preparer();
    g.enregistrer(produit(1, { livraisonMin: 2, livraisonMax: 2 }), produit(2));
    const { id: brouillon, offre: preparee } = g.appeler("creerOffre");
    const vue = ({ objet, introduction, produits }) => ({ id: brouillon, objet, introduction, produits });
    const meme = (v) => g.contexte.memeOffre_(g.classeur, g.contexte.toutLire_(g.classeur, "Offres").find((o) => o.id === brouillon), v);
    assert.equal(meme(vue(preparee)), true);
    g.enregistrer(produit(2, { nouveau: false, livraisonMin: 5, livraisonMax: 9 }));
    const refaite = g.appeler("creerOffre");
    assert.equal(refaite.id, brouillon);
    assert.equal(meme(vue(preparee)), false);
    const idOffre = g.ouvrir();
    g.enregistrer(produit(1, { nouveau: false, livraisonMin: 30, livraisonMax: 40 }));
    const delais = (liste) => liste.map((l) => [l.livraisonMin, l.livraisonMax]);
    assert.deepEqual(delais(g.appeler("lireOffre", { idOffre, codeMagasin: "" }).offre.produits), [[2, 2], [5, 9]]);
    const { numero, lignes } = g.commander(idOffre).commande;
    assert.deepEqual(delais(lignes), [[2, 2], [5, 9]]);
    assert.deepEqual(delais(g.appeler("lireCommande", { numero }).commande.lignes), [[2, 2], [5, 9]]);
  });
  it("offre ouverte : copie figée, textes figés, nouveau brouillon à côté", () => {
    const g = preparer();
    g.enregistrer(produit(1));
    const ouverte = g.ouvrir();
    g.enregistrer(produit(1, { nouveau: false, prixPiece: 999, nom: "Autre" }));
    const { offre } = g.appeler("lireOffre", { idOffre: ouverte, codeMagasin: id("m") });
    assert.deepEqual([offre.produits[0].prixPiece, offre.produits[0].nom], [349, "Produit 1"]);
    assert.equal(g.appeler("enregistrerTextes", { idOffre: ouverte, objet: "x", introduction: "" }).erreur, "statut_change");
    assert.equal(g.appeler("changerStatutOffre", { idOffre: ouverte, de: "Brouillon", vers: "Ouverte" }).erreur, "statut_change");
    assert.notEqual(g.appeler("creerOffre").id, ouverte);
    assert.equal(g.appeler("lireOffre", { idOffre: ouverte, codeMagasin: "" }).offre.produits[0].prixPiece, 349);
    assert.ok(g.appeler("changerStatutOffre", { idOffre: ouverte, de: "Ouverte", vers: "Fermée" }).ok);
    assert.deepEqual(g.appeler("lireOffre", { idOffre: ouverte, codeMagasin: "" }).offre.produits, []);
  });
});

describe("commandes", () => {
  it("« Bon à signer » : même enregistrement, autre statut ; la même clé ne change pas le type", () => {
    const g = preparer();
    g.enregistrer(produit(1));
    const offre = g.ouvrir();
    const cle = randomUUID();
    const { commande } = g.commander(offre, { cle, type: "Bon à signer" });
    assert.deepEqual([commande.type, commande.lignes[0].cartons], ["Bon à signer", 4]);
    assert.equal(g.commander(offre, { cle, type: "En ligne" }).commande.type, "Bon à signer");
    assert.equal(g.commander(offre, { type: "Autre" }).erreur, "invalide");
    const { commandes, aTraiter } = g.appeler("lireCommandes");
    assert.deepEqual([commandes.length, commandes[0].statut, commandes[0].totalHt, aTraiter], [1, "En attente de signature", 67008, 1]);
  });
  it("statuts : la deuxième personne est refusée, les sauts interdits aussi", () => {
    const g = preparer();
    g.enregistrer(produit(1));
    const { numero } = g.commander(g.ouvrir()).commande;
    const changer = (de, vers) => g.appeler("changerStatutCommande", { numero, de, vers });
    assert.equal(changer("À confirmer", "Livrée").erreur, "invalide");
    assert.ok(changer("À confirmer", "Confirmée").ok);
    assert.deepEqual(changer("À confirmer", "Annulée"), { ok: false, erreur: "statut_change", statut: "Confirmée" });
    assert.ok(g.appeler("lireCommande", { numero }).commande.confirmeeLe);
    assert.ok(changer("Confirmée", "Livrée").ok);
    assert.equal(changer("Livrée", "Annulée").erreur, "invalide");
    assert.equal(g.appeler("lireCommandes").aTraiter, 0);
    assert.equal(g.appeler("lireCommande", { numero: "CMD-2026-9999" }).erreur, "commande_inconnue");
  });
});

describe("mails", () => {
  it("chaque mail part une fois, au bon destinataire, même si la demande est rejouée", () => {
    const g = preparer();
    g.enregistrer(produit(1));
    const { numero } = g.commander(g.ouvrir()).commande;
    const donnees = { numero, mails: [mail("magasin", "reception"), mail("bsa", "alerte")], pdf };
    for (let i = 0; i < 3; i++) {
      assert.deepEqual(g.appeler("envoyerMailsCommande", { donnees: { ...donnees, forcer: i === 2 } }), { ok: true, mailMagasin: "Envoyé", mailBsa: "Envoyé" });
    }
    assert.deepEqual(g.etat.mails.map((m) => [m.to, m.replyTo, m.subject, m.name]), [
      ["achats@magasin.example", "raphael@bsa-company.com", "Objet magasin", "Raphael Ayache - BSA Company"],
      ["commandes@bsa.example", "achats@magasin.example", "Objet bsa", "Raphael Ayache - BSA Company"],
    ]);
    assert.equal(g.etat.mails[0].attachments[0].nom, "bon.pdf");
    // Confirmation : le mail de réception en retard ne part plus, la confirmation part une fois.
    g.appeler("changerStatutCommande", { numero, de: "À confirmer", vers: "Confirmée" });
    assert.equal(g.appeler("envoyerMailsCommande", { donnees }).mailMagasin, "");
    for (let i = 0; i < 2; i++) g.appeler("envoyerMailsCommande", { donnees: { numero, mails: [mail("magasin", "confirmation")] } });
    assert.equal(g.etat.mails.length, 3);
  });
  it("paiement changé après un premier envoi : les mails repartent avec le nouveau, ceux de l'ancien, en retard, sont écartés", () => {
    const g = preparer();
    g.enregistrer(produit(1));
    const idOffre = g.ouvrir();
    const cle = randomUUID();
    const { numero } = g.commander(idOffre, { cle, paiement: "À 30 jours" }).commande;
    const mails = [mail("magasin", "reception"), mail("bsa", "alerte")];
    const envoyer = (paiements) => g.appeler("envoyerMailsCommande", { donnees: { numero, paiements, mails, pdf } });
    assert.equal(envoyer("À 30 jours").mailMagasin, "Envoyé");
    const { commande } = g.commander(idOffre, { cle, paiement: "À 60 jours" });
    assert.deepEqual([commande.numero, commande.lignes[0].paiement, commande.mailMagasin, commande.mailBsa], [numero, "À 60 jours", "", ""]);
    assert.equal(envoyer("À 30 jours").mailMagasin, "");
    assert.equal(g.etat.mails.length, 2);
    assert.equal(envoyer("À 60 jours").mailMagasin, "Envoyé");
    assert.equal(g.etat.mails.length, 4);
    // Même choix rejoué : rien ne repart.
    assert.equal(g.commander(idOffre, { cle, paiement: "À 60 jours" }).commande.mailMagasin, "Envoyé");
    // Commande déjà traitée par BSA : plus rien ne change.
    g.appeler("changerStatutCommande", { numero, de: "À confirmer", vers: "Confirmée" });
    assert.equal(g.commander(idOffre, { cle, paiement: "À la livraison" }).commande.lignes[0].paiement, "À 60 jours");
    assert.equal(g.classeur.lire("Commandes").length, 1);
  });
  it("échec : la commande reste, l'état passe à « Échec », seul « Renvoyer » réessaie", () => {
    const g = preparer();
    g.enregistrer(produit(1));
    const { numero } = g.commander(g.ouvrir()).commande;
    const donnees = { numero, mails: [mail("magasin", "reception")], pdf };
    g.etat.panneMail = true;
    assert.equal(g.appeler("envoyerMailsCommande", { donnees }).mailMagasin, "Échec");
    g.etat.panneMail = false;
    assert.equal(g.appeler("envoyerMailsCommande", { donnees }).mailMagasin, "Échec");
    assert.equal(g.etat.mails.length, 0);
    assert.equal(g.appeler("envoyerMailsCommande", { donnees: { ...donnees, forcer: true } }).mailMagasin, "Envoyé");
    assert.equal(g.etat.mails.length, 1);
    // PDF non fabriqué : marqué en échec, rien ne part.
    assert.equal(g.appeler("envoyerMailsCommande", { donnees: { numero, mails: [{ cible: "bsa", nature: "alerte" }] } }).mailBsa, "Échec");
    assert.equal(g.classeur.lire("Commandes").length, 1);
    assert.equal(g.etat.verrous, 0);
  });
  it("données DEMO : tout part vers DESTINATAIRE_TEST avec [TEST] ; sans cette adresse, rien ne part", () => {
    const g = creerDemonstration();
    const { offre } = g.appeler("lireOffre", { idOffre: g.idOffre, codeMagasin: "" });
    const p = offre.produits[0];
    const donnees = { idOffre: g.idOffre, codeMagasin: g.magasins[0], cle: randomUUID(), quantites: { [p.id]: 4 }, totalHt: 8160, coordonnees };
    const { numero } = g.appeler("creerCommande", { donnees }).commande;
    g.appeler("envoyerMailsCommande", { donnees: { numero, mails: [mail("magasin", "reception"), mail("bsa", "alerte")], pdf } });
    assert.deepEqual(g.etat.mails.map((m) => [m.to, m.replyTo, m.subject]), [
      ["test@bsa.example", "test@bsa.example", "[TEST] Objet magasin"],
      ["test@bsa.example", "test@bsa.example", "[TEST] Objet bsa"],
    ]);
    g.appeler("changerStatutCommande", { numero, de: "À confirmer", vers: "Confirmée" });
    delete g.etat.proprietes.DESTINATAIRE_TEST;
    assert.equal(g.appeler("envoyerMailsCommande", { donnees: { numero, mails: [mail("magasin", "confirmation")] } }).mailMagasin, "Échec");
    assert.equal(g.etat.mails.length, 2);
  });
  it("produit DEMO dans une offre préparée depuis /gestion : traité comme une démonstration, puis supprimé avec elle", () => {
    const g = creerDemonstration();
    g.contexte.ajouterLignes_(g.classeur.getSheetByName("Magasins"), "Magasins", [{ code: id("m"), magasin: "Magasin" }]);
    const { id: idOffre } = g.appeler("creerOffre");
    g.appeler("changerStatutOffre", { idOffre, de: "Brouillon", vers: "Ouverte" });
    const p = g.appeler("lireOffre", { idOffre, codeMagasin: "" }).offre.produits[0];
    const donnees = { idOffre, codeMagasin: id("m"), cle: randomUUID(), quantites: { [p.id]: 4 }, totalHt: 8160, coordonnees };
    const { numero } = g.appeler("creerCommande", { donnees }).commande;
    assert.equal(g.appeler("lireCommande", { numero }).commande.demo, true);
    g.contexte.supprimerDemo();
    assert.deepEqual(["Produits", "Offres", "Produits des offres"].map((n) => g.classeur.lire(n).length), [0, 0, 0]);
  });
  it("mail de test : seulement vers DESTINATAIRE_TEST ; adresse de magasin trafiquée refusée", () => {
    const g = preparer();
    assert.ok(g.appeler("envoyerMailTest", { donnees: { ...mail(), objet: "Offre", pdf, images: [{ cid: "photo1", type: "image/jpeg", base64: "/9j/" }] } }).ok);
    assert.deepEqual([g.etat.mails[0].to, g.etat.mails[0].subject, g.etat.mails[0].inlineImages], ["test@bsa.example", "[TEST] Offre", ["photo1"]]);
    g.enregistrer(produit(1));
    const { numero } = g.commander(g.ouvrir(), { coordonnees: { ...coordonnees, email: "a@b.example,autre@c.example" } }).commande;
    assert.equal(g.appeler("envoyerMailsCommande", { donnees: { numero, mails: [mail("magasin", "reception")] } }).mailMagasin, "Échec");
    assert.equal(g.etat.mails.length, 1);
  });
});

describe("connexion", () => {
  it("8 essais par adresse en 15 minutes ; une réussite remet à zéro ; les autres adresses ne sont pas gênées", () => {
    const g = preparer();
    const essai = (cle) => g.appeler("compterEssai", { cle: cle.repeat(32) }).bloque;
    assert.deepEqual(Array.from({ length: 9 }, () => essai("a")), [...Array(8).fill(false), true]);
    assert.equal(essai("b"), false);
    g.appeler("effacerEssais", { cle: "a".repeat(32) });
    assert.equal(essai("a"), false);
  });
  it("aucune action sans le secret, ni par un nom hérité", () => {
    const g = preparer();
    for (const action of Object.keys(g.contexte.ACTIONS)) assert.equal(g.poster({ secret: "x".repeat(36), action }).erreur, "secret", action);
    assert.equal(g.appeler("constructor").erreur, "invalide");
    assert.equal(g.appeler("initialiser").erreur, "invalide");
  });
});
