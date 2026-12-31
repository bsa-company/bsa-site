import { z } from "zod";
import { CARTONS_MAX, DELAI_PAR_DEFAUT, ecrirePrix, lirePrix, LIVRAISON_LIMITE, TAUX_TVA, type TauxTva } from "./calcul";
import { CODE_RE, PHOTO_RE, type ProduitOffre } from "./types";

/** Produit saisi dans /gestion : mêmes règles dans le navigateur et sur les routes. */
export const LIMITES = { nom: 80, description: 160, liste: 600, legende: 60, objet: 200, introduction: 2000 };
const PIECES_MAX = 10_000;

const uneLigne = (max: number) =>
  z.string().transform((texte) => texte.replace(/\s+/g, " ").trim()).pipe(z.string().max(max));
const plusieursLignes = (max: number) =>
  z.string().transform((texte) => texte.replace(/\r\n?/g, "\n").trim()).pipe(z.string().max(max));
const photo = z.string().regex(PHOTO_RE);

const jours = z.number().int().min(1).max(LIVRAISON_LIMITE);
/** Sans paiement : le script garde celui du Google Sheet. */
export const produitSaisiSchema = z.object({
  id: z.string().regex(CODE_RE),
  nom: uneLigne(LIMITES.nom).pipe(z.string().min(1)),
  description: uneLigne(LIMITES.description),
  caracteristiques: plusieursLignes(LIMITES.liste),
  conditionnement: plusieursLignes(LIMITES.liste),
  prixPiece: z.number().int().min(1).max(99_999_999),
  piecesParCarton: z.number().int().min(1).max(PIECES_MAX),
  minimum: z.number().int().min(1).max(CARTONS_MAX),
  tva: z.union(TAUX_TVA.map((taux) => z.literal(taux))),
  livraisonMin: jours,
  livraisonMax: jours,
  prixConseille: z.number().int().min(1).max(99_999_999).nullable(),
  photo,
  supplements: z.array(z.object({ photo, legende: uneLigne(LIMITES.legende) })).max(2),
  ficheTechnique: z.string().regex(PHOTO_RE).nullable(),
}).refine((produit) => produit.livraisonMin <= produit.livraisonMax);
export type ProduitSaisi = z.output<typeof produitSaisiSchema>;

/** Ce que contiennent les champs du formulaire (tout en texte). */
export type Saisie = {
  photo: string;
  nom: string;
  prixPiece: string;
  piecesParCarton: string;
  minimum: string;
  tva: TauxTva;
  livraisonMin: string;
  livraisonMax: string;
  prixConseille: string;
  description: string;
  caracteristiques: string;
  conditionnement: string;
  supplements: { photo: string; legende: string }[];
  /** Vide : pas de fiche technique. */
  ficheTechnique: string;
};
export type ErreursSaisie = Partial<Record<Exclude<keyof Saisie, "livraisonMin" | "livraisonMax"> | "livraison", string>>;

export const SAISIE_VIDE: Saisie = {
  photo: "", nom: "", prixPiece: "", piecesParCarton: "", minimum: "", tva: 200, livraisonMin: String(DELAI_PAR_DEFAUT.livraisonMin),
  livraisonMax: String(DELAI_PAR_DEFAUT.livraisonMax), prixConseille: "",
  description: "", caracteristiques: "", conditionnement: "", supplements: [], ficheTechnique: "",
};

export const saisieDe = (produit: ProduitOffre): Saisie => ({
  photo: produit.photo ?? "",
  nom: produit.nom,
  prixPiece: ecrirePrix(produit.prixPiece),
  piecesParCarton: String(produit.piecesParCarton),
  minimum: String(produit.minimum),
  tva: produit.tva,
  livraisonMin: String(produit.livraisonMin),
  livraisonMax: String(produit.livraisonMax),
  prixConseille: produit.prixConseille ? ecrirePrix(produit.prixConseille) : "",
  description: produit.description,
  caracteristiques: produit.caracteristiques,
  conditionnement: produit.conditionnement,
  supplements: produit.supplements,
  ficheTechnique: produit.ficheTechnique ?? "",
});

const lireEntier = (saisie: string) => {
  const chiffres = saisie.replace(/[\s\u00a0\u202f]/g, "");
  return /^\d{1,6}$/.test(chiffres) ? Number(chiffres) : null;
};

const lireJours = (saisie: string) => {
  const lu = lireEntier(saisie);
  return lu && lu <= LIVRAISON_LIMITE ? lu : null;
};

/** Nombres lus dans le formulaire, null pour une case vide ou illisible (calcul affiché en direct). */
export const nombresDe = (saisie: Saisie) => ({
  prixPiece: lirePrix(saisie.prixPiece) || null,
  piecesParCarton: lireEntier(saisie.piecesParCarton) || null,
  minimum: lireEntier(saisie.minimum) || null,
  livraisonMin: lireJours(saisie.livraisonMin),
  livraisonMax: lireJours(saisie.livraisonMax),
  prixConseille: lirePrix(saisie.prixConseille) || null,
});

export function erreursDeSaisie(saisie: Saisie): ErreursSaisie {
  const lus = nombresDe(saisie);
  const erreurs: ErreursSaisie = {};
  if (!saisie.photo) erreurs.photo = "Ajoutez une photo.";
  if (!saisie.nom.trim()) erreurs.nom = "Indiquez le nom du produit.";
  if (!lus.prixPiece) erreurs.prixPiece = "Indiquez un prix, par exemple 3,49.";
  if (!lus.piecesParCarton || lus.piecesParCarton > PIECES_MAX) erreurs.piecesParCarton = "Indiquez un nombre entier de pièces.";
  if (!lus.minimum || lus.minimum > CARTONS_MAX) erreurs.minimum = `Indiquez un nombre de cartons, de 1 à ${CARTONS_MAX}.`;
  if (!lus.livraisonMin || !lus.livraisonMax) erreurs.livraison = `Indiquez un délai entre 1 et ${LIVRAISON_LIMITE} jours.`;
  else if (lus.livraisonMin > lus.livraisonMax) erreurs.livraison = "Le premier nombre doit être le plus petit.";
  if (saisie.prixConseille.trim() && !lus.prixConseille) erreurs.prixConseille = "Indiquez un prix, par exemple 6,99, ou laissez vide.";
  return erreurs;
}

/** Produit prêt à envoyer, ou null s'il reste une erreur. */
export function produitDe(id: string, saisie: Saisie): ProduitSaisi | null {
  const lu = produitSaisiSchema.safeParse({ ...saisie, ...nombresDe(saisie), ficheTechnique: saisie.ficheTechnique || null, id });
  return lu.success && !Object.keys(erreursDeSaisie(saisie)).length ? lu.data : null;
}
