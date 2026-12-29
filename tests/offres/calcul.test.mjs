// Règles de calcul de la machine à offres : `npm run test:offres`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ajouterCarton,
  calculerTotaux,
  margeParPiece,
  montantLigne,
  montantTva,
  MODES_PAIEMENT,
  normaliserQuantite,
  prixCarton,
  retirerCarton,
  TAUX_TVA,
} from "../../lib/offres/calcul.ts";
import { delai, delaiCommun, euros, libellePaiement, phraseLivraison, pluriel, pourcentage, siretLisible } from "../../lib/offres/format.ts";

const ligne = (prixPiece, piecesParCarton, cartons, tva = 200, paiement = "À 30 jours") => ({
  prixPiece,
  piecesParCarton,
  cartons,
  tva,
  paiement,
});
const somme = (liste) => liste.reduce((a, b) => a + b, 0);

describe("montants", () => {
  it("3,49 € × 48 = 167,52 € le carton ; 4 cartons = 670,08 € HT", () => {
    const l = ligne(349, 48, 4);
    assert.equal(prixCarton(l), 16752);
    assert.equal(montantLigne(l), 67008);
    const t = calculerTotaux([l]);
    assert.deepEqual([t.cartons, t.ht, t.totalTva, t.ttc], [4, 67008, 13402, 80410]);
  });

  it("TVA mélangée : par taux, sur la somme HT du taux, arrondie au centime", () => {
    const t = calculerTotaux([ligne(101, 1, 1, 55), ligne(108, 1, 1, 55), ligne(333, 1, 1, 100), ligne(1000, 1, 1, 200)]);
    // 5,5 % de 2,09 € = 11,495 → 11 centimes (et non 6 + 6 = 12 ligne par ligne).
    assert.deepEqual(t.tva, [
      { taux: 200, base: 1000, montant: 200 },
      { taux: 100, base: 333, montant: 33 },
      { taux: 55, base: 209, montant: 11 },
    ]);
    assert.equal(t.ttc, 1542 + 244);
  });

  it("demi-centime arrondi vers le haut, sans erreur de virgule flottante", () => {
    assert.equal(montantTva(100, 55), 6); // 5,5
    assert.equal(montantTva(300, 55), 17); // 16,5
    assert.equal(montantTva(5, 100), 1); // 0,5
  });

  it("les lignes à zéro sont ignorées ; une commande vide vaut zéro", () => {
    assert.equal(calculerTotaux([ligne(500, 2, 0)]).ttc, 0);
    assert.deepEqual(calculerTotaux([]).paiements, []);
  });
});

describe("paiements mélangés", () => {
  it("l'écart d'arrondi va sur le sous-total le plus élevé", () => {
    // 5,5 % de 1,00 € = 5,5 → 6 pour chaque mode, mais 5,5 % de 2,00 € = 11 au total.
    const t = calculerTotaux([ligne(100, 1, 1, 55, "À la livraison"), ligne(100, 1, 1, 55), ligne(900, 1, 1, 100, "À 60 jours")]);
    assert.equal(t.ttc, 200 + 11 + 990);
    assert.deepEqual(t.paiements, [
      { mode: "À la livraison", ht: 100, ttc: 106 },
      { mode: "À 30 jours", ht: 100, ttc: 106 },
      { mode: "À 60 jours", ht: 900, ttc: 989 },
    ]);
  });

  it("20 000 commandes tirées au hasard : sous-totaux exacts, montants entiers", () => {
    let graine = 42;
    const hasard = (max) => (graine = (graine * 1103515245 + 12345) % 2147483648) % max;
    for (let i = 0; i < 20_000; i++) {
      const lignes = Array.from({ length: 1 + hasard(8) }, () =>
        ligne(1 + hasard(3000), 1 + hasard(60), 1 + hasard(999), TAUX_TVA[hasard(3)], MODES_PAIEMENT[hasard(5)]),
      );
      const t = calculerTotaux(lignes);
      assert.equal(somme(t.paiements.map((p) => p.ttc)), t.ttc);
      assert.equal(somme(t.paiements.map((p) => p.ht)), t.ht);
      assert.equal(t.ht + t.totalTva, t.ttc);
      assert.ok([t.ht, t.totalTva, t.ttc].every(Number.isSafeInteger));
    }
  });
});

describe("quantités", () => {
  it("premier « + » = minimum, « – » au minimum = 0", () => {
    assert.equal(ajouterCarton(0, 4), 4);
    assert.equal(ajouterCarton(4, 4), 5);
    assert.equal(ajouterCarton(999, 4), 999);
    assert.equal(retirerCarton(5, 4), 4);
    assert.equal(retirerCarton(4, 4), 0);
    assert.equal(retirerCarton(0, 4), 0);
  });
  it("saisie au clavier : 0, minimum, 999", () => {
    assert.deepEqual([0, -3, NaN, 1, 3, 4, 7, 5000].map((n) => normaliserQuantite(n, 4)), [0, 0, 0, 4, 4, 4, 7, 999]);
  });
});

describe("prix conseillé et textes", () => {
  it("marge = prix conseillé HT – prix HT pièce, seulement si elle est positive", () => {
    assert.equal(margeParPiece({ prixPiece: 349, tva: 200, prixConseille: 699 }), 234);
    assert.equal(margeParPiece({ prixPiece: 349, tva: 200, prixConseille: null }), null);
    assert.equal(margeParPiece({ prixPiece: 349, tva: 200, prixConseille: 400 }), null);
  });
  it("délai de livraison : une seule écriture, commun ou non, absent = 7 à 10", () => {
    const d = (livraisonMin, livraisonMax) => ({ livraisonMin, livraisonMax });
    assert.equal(delai(d(7, 10)), "7 à 10\u00a0jours");
    assert.equal(delai(d(2, 2)), "2\u00a0jours");
    assert.equal(delai(d(1, 1)), "1\u00a0jour");
    assert.equal(delai({}), "7 à 10\u00a0jours");
    assert.equal(delaiCommun([d(7, 10), {}]), "7 à 10\u00a0jours");
    assert.equal(delaiCommun([d(7, 10), d(2, 2)]), null);
    assert.equal(phraseLivraison([d(1, 1)]), "Livraison franco sous 1\u00a0jour.");
    assert.equal(phraseLivraison([d(1, 1), d(2, 2)]), "Livraison franco, délai indiqué pour chaque produit.");
  });
  it("formats français", () => {
    assert.equal(euros(109056), "1\u00a0090,56\u00a0€");
    assert.equal(euros(123456789), "1\u00a0234\u00a0567,89\u00a0€");
    assert.equal(euros(5), "0,05\u00a0€");
    assert.equal(pluriel(1, "carton"), "1\u00a0carton");
    assert.equal(pluriel(8, "carton"), "8\u00a0cartons");
    assert.equal(pourcentage(55), "5,5\u00a0%");
    assert.equal(libellePaiement("À 30 jours"), "Paiement à 30\u00a0jours");
    assert.equal(siretLisible("12345678900012"), "123 456 789 00012");
  });
});
