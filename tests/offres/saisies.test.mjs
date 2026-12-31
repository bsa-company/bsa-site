// Règles des formulaires (commande d'un magasin, produit de /gestion) : `npm run test:offres`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { COORDONNEES, produit } from "./exemples.mjs";

const { MODES_PAIEMENT, MODES_PROPOSES } = await import("../../lib/offres/calcul.ts");
const { commandeSchema, coordonneesSchema, erreursDe } = await import("../../lib/offres/schema.ts");
const { erreursDeSaisie, produitDe, saisieDe, SAISIE_VIDE } = await import("../../lib/offres/schema-gestion.ts");

describe("commande reçue par le site", () => {
  const donnees = {
    idOffre: "a".repeat(20), codeMagasin: "b".repeat(20), cle: randomUUID(), type: "En ligne", quantites: { ["c".repeat(20)]: 4 }, totalHt: 100,
    coordonnees: { ...COORDONNEES, facturationDifferente: false },
  };
  it("les trois paiements proposés ; 45 ou 60 jours, absent ou inventé : refusé", () => {
    assert.deepEqual(MODES_PROPOSES, ["À la commande", "À la livraison", "À 30 jours"]);
    assert.equal(MODES_PAIEMENT.length, 5);
    for (const paiement of MODES_PROPOSES) assert.equal(commandeSchema.parse({ ...donnees, paiement }).paiement, paiement);
    for (const plus of [{}, { paiement: null }, { paiement: "" }, { paiement: "À 45 jours" }, { paiement: "À 60 jours" }, { paiement: "À 90 jours" }]) assert.equal(commandeSchema.safeParse({ ...donnees, ...plus }).success, false);
  });
});

describe("téléphones", () => {
  const erreurs = (plus) => erreursDe({ ...COORDONNEES, facturationDifferente: false, ...plus });
  const MESSAGE = "Saisissez un numéro de portable valide, par exemple 06 12 34 56 78.";
  it("portable : obligatoire, tous les formats permis, les autres refusés", () => {
    for (const portable of ["0699001234", "07 99 00 12 34", "06.99.00.12.34", "06-99-00-12-34", "+33699001234", "+33 7 99 00 12 34", " +32 470 12 34 56 ", "+41 79 123 45 67", "+12345678", "+123456789012345"]) {
      assert.equal(erreurs({ portable }).portable, undefined, portable);
    }
    for (const portable of ["", "   ", "01 99 00 12 34", "06 99 00 12", "06 99 00 12 345", "+33 1 99 00 12 34", "+33 6 99 00 12", "+33 06 99 00 12 34", "+1234567", "+1234567890123456", "+0 612345678", "0032470123456", "06a9001234", "bonjour"]) {
      assert.equal(erreurs({ portable }).portable, MESSAGE, portable);
    }
    const { portable, ...sans } = COORDONNEES;
    assert.ok(portable && !coordonneesSchema.safeParse({ ...sans, facturationDifferente: false }).success);
  });
  it("téléphone du magasin : vide, aucune erreur ; rempli, contrôlé comme avant", () => {
    for (const telephone of ["", "  ", "01 99 00 12 34", "+33 (0)1 99 00 12 34"]) assert.equal(erreurs({ telephone }).telephone, undefined, telephone);
    for (const telephone of ["12", "abc"]) assert.equal(erreurs({ telephone }).telephone, "Saisissez un numéro de téléphone valide.", telephone);
  });
});

describe("produit saisi", () => {
  it("fiche technique : facultative, gardée telle quelle", () => {
    const envoye = (ficheTechnique) => produitDe("d".repeat(20), saisieDe(produit({ photo: "photo_de_test", ficheTechnique }))).ficheTechnique;
    assert.deepEqual([envoye(null), envoye("fiche_de_test_1"), SAISIE_VIDE.ficheTechnique], [null, "fiche_de_test_1", ""]);
    assert.equal(produitDe("d".repeat(20), { ...saisieDe(produit({ photo: "photo_de_test" })), ficheTechnique: "../x" }), null);
  });
  const saisie = (livraisonMin, livraisonMax) => ({ ...saisieDe(produit({ photo: "photo_de_test" })), livraisonMin, livraisonMax });
  it("délai : 7 et 10 au départ, de 1 à 120, le plus petit d'abord ; aucun paiement envoyé", () => {
    assert.deepEqual([SAISIE_VIDE.livraisonMin, SAISIE_VIDE.livraisonMax], ["7", "10"]);
    const limites = "Indiquez un délai entre 1 et 120 jours.";
    for (const [min, max, erreur] of [
      ["7", "10"], ["1", "1"], [" 120 ", "120"], ["0", "10", limites], ["7", "121", limites], ["", "10", limites], ["7", "", limites], ["2,5", "10", limites],
      ["-1", "10", limites], ["11", "10", "Le premier nombre doit être le plus petit."],
    ]) {
      assert.equal(erreursDeSaisie(saisie(min, max)).livraison, erreur, `${min} / ${max}`);
      assert.equal(produitDe("d".repeat(20), saisie(min, max)) === null, Boolean(erreur), `${min} / ${max}`);
    }
    const pret = produitDe("d".repeat(20), saisie("2", "3"));
    assert.deepEqual([pret.livraisonMin, pret.livraisonMax, "paiement" in pret], [2, 3, false]);
  });
});
