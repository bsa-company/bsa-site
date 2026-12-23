// apps-script/offres/Code.gs exécuté dans Node sur de faux services Google : `npm run test:offres`.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";
import { calculerTotaux } from "../../lib/offres/calcul.ts";
import { creerDemonstration, creerGoogle } from "./faux-google.mjs";

const coordonnees = {
  magasin: "Magasin Exemple",
  societe: "=HYPERLINK(\"x\")",
  siret: "01234567890123",
  contact: "Claude Exemple",
  telephone: "+33 1 99 00 12 34",
  email: "achats@magasin.example",
  adresse: "12 rue de l'Exemple",
  codePostal: "01000",
  ville: "Exempleville",
  facturationAdresse: "",
  facturationCodePostal: "",
  facturationVille: "",
  observations: "-10 % ?",
};

function preparer() {
  const g = creerDemonstration();
  const { offre } = g.appeler("lireOffre", { idOffre: g.idOffre, codeMagasin: g.magasins[0] });
  const commande = (cartons, plus = {}) => {
    const lignes = offre.produits.map((p, i) => ({ ...p, cartons: cartons[i] ?? 0 }));
    return {
      idOffre: g.idOffre,
      codeMagasin: g.magasins[0],
      cle: randomUUID(),
      quantites: Object.fromEntries(lignes.filter((l) => l.cartons).map((l) => [l.id, l.cartons])),
      totalHt: calculerTotaux(lignes).ht,
      coordonnees,
      ...plus,
    };
  };
  const commander = (donnees) => g.appeler("creerCommande", { donnees });
  const compter = () => ["Commandes", "Lignes"].map((nom) => g.classeur.lire(nom).length);
  const stocks = () => g.classeur.lire("Produits").map((p) => p["Stock cartons"]);
  return { ...g, offre, commande, commander, compter, stocks };
}
const annee = new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", year: "numeric" }).format(new Date());

describe("installation", () => {
  it("initialiser : onglets, en-têtes en gras et figés, sans rien effacer si on relance", () => {
    const g = creerGoogle();
    g.contexte.initialiser();
    assert.deepEqual(g.classeur.getSheets().map((f) => f.nom), ["Produits", "Offres", "Produits des offres", "Magasins", "Commandes", "Lignes", "Journal"]);
    assert.ok(g.classeur.getSheets().every((f) => f.gras && f.figees === 1));
    g.contexte.creerDemo();
    const avant = JSON.stringify(g.classeur.getSheets().map((f) => f.cases));
    g.contexte.initialiser();
    assert.equal(JSON.stringify(g.classeur.getSheets().map((f) => f.cases)), avant);
  });
  it("codes de 20 caractères, tous différents ; relancer creerDemo ne crée rien de plus", () => {
    const g = creerDemonstration();
    const codes = Array.from({ length: 2000 }, () => g.contexte.codeAleatoire_());
    assert.equal(new Set(codes).size, 2000);
    assert.ok(codes.every((c) => /^[a-z2-9]{20}$/.test(c)));
    g.contexte.creerDemo();
    assert.equal(g.classeur.lire("Produits").length, 6);
    assert.ok(g.classeur.lire("Produits").every((p) => p.Nom.startsWith("DEMO ")));
  });
  it("supprimerDemo : seulement la démonstration, commandes et photo comprises", () => {
    const g = preparer();
    g.commander(g.commande([4, 8]));
    const reel = { ...Object.fromEntries(g.contexte.ONGLETS.Magasins.map((c) => [c[0], "x"])), code: "abcdefghijkmnpqrstuv", siret: "00012345678901" };
    g.contexte.ajouterLignes_(g.classeur.getSheetByName("Magasins"), "Magasins", [reel]);
    g.contexte.supprimerDemo();
    assert.deepEqual(["Produits", "Offres", "Produits des offres", "Commandes", "Lignes"].map((n) => g.classeur.lire(n).length), [0, 0, 0, 0, 0]);
    assert.deepEqual(g.classeur.lire("Magasins").map((m) => [m.Code, m.SIRET]), [["abcdefghijkmnpqrstuv", "00012345678901"]]);
    assert.equal(g.etat.fichiers.size, 0);
  });
});

describe("lecture", () => {
  it("secret faux ou absent : rien ne sort", () => {
    const g = preparer();
    assert.deepEqual(g.poster({ secret: "x".repeat(36), action: "lireOffre", idOffre: g.idOffre }), { ok: false, erreur: "secret" });
    assert.deepEqual(g.poster("pas du json"), { ok: false, erreur: "invalide" });
  });
  it("offre ouverte : 6 produits dans l'ordre, stock lu dans Produits, magasin reconnu", () => {
    const g = preparer();
    assert.equal(g.offre.produits.length, 6);
    assert.deepEqual(g.offre.produits.map((p) => p.stock), [100, 90, 5, 140, -12, 60]);
    assert.deepEqual(g.offre.produits.map((p) => p.tva), [55, 200, 55, 200, 55, 100]);
    assert.equal(g.offre.produits[2].prixConseille, null);
    const { magasin } = g.appeler("lireOffre", { idOffre: "", codeMagasin: g.magasins[0] });
    assert.equal(magasin.codePostal, "01000");
    assert.equal("code" in magasin, false);
  });
  it("offre fermée : aucun produit ; brouillon ou inconnue : null", () => {
    const g = preparer();
    const statut = g.classeur.getSheetByName("Offres").getRange(2, 3);
    statut.setValue("Fermée");
    assert.deepEqual(g.appeler("lireOffre", { idOffre: g.idOffre, codeMagasin: "" }).offre.produits, []);
    statut.setValue("Brouillon");
    assert.equal(g.appeler("lireOffre", { idOffre: g.idOffre, codeMagasin: "" }).offre, null);
    assert.equal(g.appeler("lireOffre", { idOffre: "a".repeat(20), codeMagasin: "b".repeat(20) }).magasin, null);
  });
  it("21 000 magasins : l'onglet n'est jamais chargé en entier", () => {
    const g = preparer();
    const feuille = g.classeur.getSheetByName("Magasins");
    feuille.max = 30_000;
    for (let i = 0; i < 21_000; i++) feuille.cases.push([String(i).padStart(20, "a"), "", `Magasin ${i}`]);
    feuille.casesLues = 0;
    assert.equal(g.appeler("lireOffre", { idOffre: "", codeMagasin: "20999".padStart(20, "a") }).magasin.magasin, "Magasin 20999");
    assert.ok(feuille.casesLues < 50, `${feuille.casesLues} cases lues`);
  });
  it("produit au prix illisible : retiré de l'offre, jamais deviné", () => {
    const g = preparer();
    g.classeur.getSheetByName("Produits des offres").getRange(2, 8).setValue("0,85");
    assert.equal(g.appeler("lireOffre", { idOffre: g.idOffre, codeMagasin: "" }).offre.produits.length, 5);
  });
  it("colonne déplacée : le script s'arrête", () => {
    const g = preparer();
    g.classeur.getSheetByName("Produits des offres").getRange(1, 8).setValue("Prix");
    assert.equal(g.appeler("lireOffre", { idOffre: g.idOffre, codeMagasin: "" }).erreur, "serveur");
  });
  it("photo : seulement si son ID figure dans Produits ou Produits des offres", () => {
    const g = preparer();
    const photo = g.appeler("lirePhoto", { idPhoto: g.offre.produits[0].photo });
    assert.equal(photo.type, "image/png");
    assert.ok(Buffer.from(photo.base64, "base64").subarray(1, 4).equals(Buffer.from("PNG")));
    g.ajouterPhoto("fichier_prive_du_drive", Buffer.from("secret"), "image/png");
    assert.deepEqual(g.appeler("lirePhoto", { idPhoto: "fichier_prive_du_drive" }), { ok: false, erreur: "photo" });
  });
});

describe("commande", () => {
  it("enregistre commande, lignes, stock et journal, avec les mêmes totaux que le site", () => {
    const g = preparer();
    const donnees = g.commande([4, 8, 7, 6, 10, 1]);
    const { ok, commande } = g.commander(donnees);
    assert.ok(ok);
    assert.equal(commande.numero, `CMD-${annee}-0001`);
    const [ligne] = g.classeur.lire("Commandes");
    const t = calculerTotaux(commande.lignes);
    assert.deepEqual(
      [ligne["Total cartons"], ligne["Total HT (centimes)"], ligne["Total TVA (centimes)"], ligne["Total TTC (centimes)"]],
      [t.cartons, t.ht, t.totalTva, t.ttc],
    );
    assert.equal(ligne["Statut"], "À confirmer");
    assert.equal(ligne["À recommander"], "OUI");
    assert.deepEqual([ligne["SIRET"], ligne["Code postal"]], ["01234567890123", "01000"]);
    assert.deepEqual([ligne["Société"], ligne["Téléphone"], ligne["Observations"]], ["'=HYPERLINK(\"x\")", "'+33 1 99 00 12 34", "'-10 % ?"]);
    assert.deepEqual(g.classeur.lire("Lignes").map((l) => l["Cartons à recommander"]), [0, 0, 2, 0, 10, 0]);
    assert.deepEqual(g.stocks(), [96, 82, -2, 134, -22, 59]);
    assert.equal(g.classeur.lire("Journal").at(-1).Action, "Commande enregistrée");
    assert.equal(g.etat.verrous, 0);
  });
  it("mêmes totaux que lib/offres/calcul.ts sur 5 000 paniers au hasard", () => {
    const g = preparer();
    let graine = 7;
    const hasard = (max) => (graine = (graine * 1103515245 + 12345) % 2147483648) % max;
    for (let i = 0; i < 5000; i++) {
      const lignes = Array.from({ length: 1 + hasard(8) }, () => ({
        prixPiece: 1 + hasard(3000), piecesParCarton: 1 + hasard(60), cartons: 1 + hasard(999), tva: [200, 100, 55][hasard(3)], paiement: "À 30 jours",
      }));
      const site = calculerTotaux(lignes);
      const script = g.contexte.calculerTotaux_(lignes);
      assert.deepEqual([script.cartons, script.ht, script.tva, script.ttc], [site.cartons, site.ht, site.totalTva, site.ttc]);
    }
  });
  it("même clé deux fois : une seule commande, stock baissé une fois, même réponse, même offre fermée entre-temps", () => {
    const g = preparer();
    const donnees = g.commande([4]);
    const premiere = g.commander(donnees);
    g.classeur.getSheetByName("Offres").getRange(2, 3).setValue("Fermée");
    const seconde = g.commander(donnees);
    assert.equal(seconde.doublon, true);
    assert.deepEqual(seconde.commande, premiere.commande);
    assert.deepEqual(g.compter(), [1, 1]);
    assert.equal(g.stocks()[0], 96);
    assert.equal(g.commander({ ...donnees, codeMagasin: g.magasins[1] }).erreur, "invalide");
  });
  it("numéros continus par année", () => {
    const g = preparer();
    const numeros = [1, 2, 3].map(() => g.commander(g.commande([4])).commande.numero);
    assert.deepEqual(numeros, ["0001", "0002", "0003"].map((n) => `CMD-${annee}-${n}`));
    const feuille = g.classeur.getSheetByName("Commandes");
    feuille.getRange(4, 1).setValue(`CMD-${annee}-9999`);
    assert.equal(g.commander(g.commande([4])).commande.numero, `CMD-${annee}-10000`);
    feuille.cases.slice(1).forEach((_, i) => feuille.getRange(i + 2, 1).setValue(`CMD-${annee - 1}-0400`));
    assert.equal(g.commander(g.commande([4])).commande.numero, `CMD-${annee}-0001`);
  });
  it("total trafiqué, quantité sous le minimum, produit étranger : refusé, rien d'écrit, bons montants renvoyés", () => {
    const g = preparer();
    const bonne = g.commande([4]);
    for (const donnees of [
      { ...bonne, totalHt: 1 },
      g.commande([3]),
      { ...bonne, quantites: { ...bonne.quantites, ["z".repeat(20)]: 5 } },
    ]) {
      const reponse = g.commander(donnees);
      assert.equal(reponse.erreur, "montants");
      assert.equal(reponse.produits[0].prixPiece, 85);
    }
    assert.deepEqual(g.compter(), [0, 0]);
    assert.equal(g.stocks()[0], 100);
  });
  it("offre fermée ou inconnue, magasin inconnu, données invalides : refus, rien d'écrit", () => {
    const g = preparer();
    const bonne = g.commande([4]);
    const erreur = (plus) => g.commander({ ...bonne, ...plus }).erreur;
    assert.equal(erreur({ idOffre: "a".repeat(20) }), "offre_inconnue");
    assert.equal(erreur({ codeMagasin: "a".repeat(20) }), "magasin_inconnu");
    assert.equal(erreur({ quantites: { [g.offre.produits[0].id]: 4.5 } }), "invalide");
    assert.equal(erreur({ quantites: { [g.offre.produits[0].id]: 1000 } }), "invalide");
    assert.equal(erreur({ quantites: {} }), "invalide");
    assert.equal(erreur({ cle: "" }), "invalide");
    assert.equal(erreur({ coordonnees: { ...coordonnees, email: "" } }), "invalide");
    g.classeur.getSheetByName("Offres").getRange(2, 3).setValue("Fermée");
    assert.equal(erreur({}), "offre_fermee");
    assert.deepEqual(g.compter(), [0, 0]);
    assert.equal(g.etat.verrous, 0);
  });
  it("coupure entre Lignes et Commandes : pas de commande, et la nouvelle tentative ne laisse aucune ligne orpheline", () => {
    const g = preparer();
    const donnees = g.commande([4, 8]);
    g.classeur.avantEcriture = (nom) => {
      if (nom === "Commandes") throw new Error("coupure");
    };
    assert.equal(g.commander(donnees).erreur, "serveur");
    assert.deepEqual(g.compter(), [0, 2]);
    assert.equal(g.etat.verrous, 0);
    g.classeur.avantEcriture = null;
    assert.equal(g.commander(donnees).commande.numero, `CMD-${annee}-0001`);
    assert.deepEqual(g.compter(), [1, 2]);
    assert.equal(g.stocks()[0], 96);
  });
  it("prix changé dans Produits après l'envoi de l'offre : c'est le prix figé qui compte", () => {
    const g = preparer();
    g.classeur.getSheetByName("Produits").getRange(2, 6).setValue(999);
    assert.equal(g.commander(g.commande([4])).commande.lignes[0].prixPiece, 85);
  });
});
