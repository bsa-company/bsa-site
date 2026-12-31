/**
 * Machine à offres : règles de calcul (fonctions pures, testées par `npm run test:offres`).
 * Tous les montants sont des ENTIERS en centimes ; les taux de TVA sont en millièmes (5,5 % = 55) pour ne jamais
 * calculer en décimaux. Les mêmes règles existent dans apps-script/offres/Code.gs, qui a le dernier mot :
 * tests/offres/script.test.mjs vérifie que les deux donnent les mêmes totaux.
 */

/** Taux de TVA possibles, en millièmes : 20 %, 10 %, 5,5 %. */
export const TAUX_TVA = [200, 100, 55] as const;
export type TauxTva = (typeof TAUX_TVA)[number];

/** Modes CONNUS : tout ce qu'on sait relire (commandes et produits enregistrés avant). */
export const MODES_PAIEMENT = ["À la commande", "À la livraison", "À 30 jours", "À 45 jours", "À 60 jours"] as const;
export type ModePaiement = (typeof MODES_PAIEMENT)[number];
/** Modes PROPOSÉS : les seuls qu'un magasin peut choisir, et que l'offre annonce. */
export const MODES_PROPOSES = ["À la commande", "À la livraison", "À 30 jours"] as const satisfies readonly ModePaiement[];
export type ModePropose = (typeof MODES_PROPOSES)[number];
export const PAIEMENT_PAR_DEFAUT: ModePaiement = "À 30 jours";

/** Délai de livraison d'un produit, en jours : de 1 à 120. Case vide du Google Sheet : 7 à 10. */
export type Delai = { livraisonMin: number; livraisonMax: number };
export const DELAI_PAR_DEFAUT: Delai = { livraisonMin: 7, livraisonMax: 10 };
export const LIVRAISON_LIMITE = 120;

/** Maximum technique de cartons par produit. */
export const CARTONS_MAX = 999;

export type LigneACalculer = {
  prixPiece: number;
  piecesParCarton: number;
  tva: TauxTva;
  paiement: ModePaiement;
  cartons: number;
};

export type Totaux = {
  cartons: number;
  ht: number;
  /** Un élément par taux présent, du plus élevé au plus bas. */
  tva: { taux: TauxTva; base: number; montant: number }[];
  totalTva: number;
  ttc: number;
  /** Un élément par mode de paiement présent, dans l'ordre de MODES_PAIEMENT. */
  paiements: { mode: ModePaiement; ht: number; ttc: number }[];
};

const somme = (valeurs: number[]) => valeurs.reduce((total, valeur) => total + valeur, 0);

export const prixCarton = (produit: { prixPiece: number; piecesParCarton: number }) =>
  produit.prixPiece * produit.piecesParCarton;

export const montantLigne = (ligne: { prixPiece: number; piecesParCarton: number; cartons: number }) =>
  prixCarton(ligne) * ligne.cartons;

/** TVA d'une base HT, arrondie au centime (demi-centime vers le haut). */
export const montantTva = (base: number, taux: TauxTva) => Math.floor((base * taux + 500) / 1000);

/** TVA calculée par taux, sur la somme HT de ce taux. */
function tvaParTaux(lignes: LigneACalculer[]) {
  return TAUX_TVA.map((taux) => {
    const base = somme(lignes.filter((ligne) => ligne.tva === taux).map(montantLigne));
    return { taux, base, montant: montantTva(base, taux) };
  }).filter((part) => part.base > 0);
}

export function calculerTotaux(toutes: LigneACalculer[]): Totaux {
  const lignes = toutes.filter((ligne) => ligne.cartons > 0);
  const ht = somme(lignes.map(montantLigne));
  const tva = tvaParTaux(lignes);
  const totalTva = somme(tva.map((part) => part.montant));
  const ttc = ht + totalTva;

  const paiements = MODES_PAIEMENT.map((mode) => {
    const duMode = lignes.filter((ligne) => ligne.paiement === mode);
    const htMode = somme(duMode.map(montantLigne));
    return { mode, ht: htMode, ttc: htMode + somme(tvaParTaux(duMode).map((part) => part.montant)) };
  }).filter((part) => part.ht > 0);

  // La somme des sous-totaux doit faire exactement le total TTC : l'écart d'arrondi va sur le plus élevé.
  const ecart = ttc - somme(paiements.map((part) => part.ttc));
  if (ecart !== 0 && paiements.length > 0) {
    paiements.reduce((plusEleve, part) => (part.ttc > plusEleve.ttc ? part : plusEleve)).ttc += ecart;
  }

  return { cartons: somme(lignes.map((ligne) => ligne.cartons)), ht, tva, totalTva, ttc, paiements };
}

/** Quantité permise : 0, ou entre le minimum du produit et 999. */
export function normaliserQuantite(saisie: number, minimum: number): number {
  if (!Number.isFinite(saisie) || saisie <= 0) return 0;
  return Math.min(CARTONS_MAX, Math.max(minimum, Math.floor(saisie)));
}

/** Appui sur « + » : le premier donne le minimum. */
export const ajouterCarton = (quantite: number, minimum: number) => normaliserQuantite(quantite + 1, minimum);

/** Appui sur « – » : au minimum, on revient à 0. */
export const retirerCarton = (quantite: number, minimum: number) => (quantite <= minimum ? 0 : quantite - 1);

/** Prix conseillé TTC ramené en HT, moins le prix HT de la pièce. Peut être négatif (avertissement de /gestion). */
export function ecartConseille(produit: { prixPiece: number; tva: TauxTva; prixConseille: number | null }): number | null {
  if (!produit.prixConseille) return null;
  const diviseur = 1000 + produit.tva;
  return Math.floor((produit.prixConseille * 2000 + diviseur) / (2 * diviseur)) - produit.prixPiece;
}

/** Marge du magasin par pièce (HT), si le prix conseillé TTC existe et si elle est positive. */
export function margeParPiece(produit: { prixPiece: number; tva: TauxTva; prixConseille: number | null }): number | null {
  const ecart = ecartConseille(produit);
  return ecart !== null && ecart > 0 ? ecart : null;
}

/** « 3,49 », « 3.5 », « 1 200 € » → centimes entiers, sans passer par un nombre décimal. null si ce n'est pas un prix. */
export function lirePrix(saisie: string): number | null {
  const lu = saisie.replace(/[\s\u00a0\u202f€]/g, "").match(/^(\d{1,6})(?:[.,](\d{1,2}))?$/);
  return lu ? Number(lu[1]) * 100 + Number((lu[2] ?? "").padEnd(2, "0")) : null;
}

/** 349 → « 3,49 », pour un champ de saisie. */
export const ecrirePrix = (centimes: number) => `${Math.trunc(centimes / 100)},${String(centimes % 100).padStart(2, "0")}`;
