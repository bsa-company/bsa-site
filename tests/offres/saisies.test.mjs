// Règles des formulaires (commande d'un magasin, produit de /gestion) : `npm run test:offres`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { COORDONNEES, produit } from "./exemples.mjs";

const { MODES_PAIEMENT } = await import("../../lib/offres/calcul.ts");
const { commandeSchema } = await import("../../lib/offres/schema.ts");
const { erreursDeSaisie, produitDe, saisieDe, SAISIE_VIDE } = await import("../../lib/offres/schema-gestion.ts");

describe("commande reçue par le site", () => {
  const donnees = {
    idOffre: "a".repeat(20), codeMagasin: "b".repeat(20), cle: randomUUID(), type: "En ligne", quantites: { ["c".repeat(20)]: 4 }, totalHt: 100,
    coordonnees: { ...COORDONNEES, facturationDifferente: false },
  };
  it("les cinq paiements ; absent ou inventé : refusé", () => {
    for (const paiement of MODES_PAIEMENT) assert.equal(commandeSchema.parse({ ...donnees, paiement }).paiement, paiement);
    for (const plus of [{}, { paiement: null }, { paiement: "" }, { paiement: "À 90 jours" }]) assert.equal(commandeSchema.safeParse({ ...donnees, ...plus }).success, false);
  });
});

describe("produit saisi", () => {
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
