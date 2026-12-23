import type { ModePaiement, TauxTva } from "./calcul";

/** Identifiant d'offre, code magasin, identifiant de produit : 20 caractères aléatoires (apps-script/offres/Code.gs). */
export const CODE_RE = /^[A-Za-z0-9]{20}$/;
/** Identifiant de fichier Google Drive (photo). */
export const PHOTO_RE = /^[A-Za-z0-9_-]{10,100}$/;

/** Produit figé dans une offre, avec le stock du moment. */
export type ProduitOffre = {
  id: string;
  nom: string;
  description: string;
  caracteristiques: string;
  conditionnement: string;
  prixPiece: number;
  piecesParCarton: number;
  minimum: number;
  tva: TauxTva;
  paiement: ModePaiement;
  prixConseille: number | null;
  photo: string | null;
  stock: number;
};

export type Offre = {
  id: string;
  titre: string;
  statut: "Ouverte" | "Fermée";
  /** Vide si l'offre est fermée. */
  produits: ProduitOffre[];
};

export type Magasin = {
  enseigne: string;
  magasin: string;
  societe: string;
  siret: string;
  contact: string;
  telephone: string;
  email: string;
  adresse: string;
  codePostal: string;
  ville: string;
};

export type LigneCommande = {
  id: string;
  nom: string;
  piecesParCarton: number;
  prixPiece: number;
  tva: TauxTva;
  paiement: ModePaiement;
  cartons: number;
  aRecommander: number;
};

/** Ce que le navigateur reçoit d'une commande : jamais le nombre de cartons manquants. */
export type CommandeEnregistree = {
  numero: string;
  lignes: (Omit<LigneCommande, "aRecommander"> & { reapprovisionnement: boolean })[];
};

export type RaisonRefus = "invalide" | "offre_fermee" | "offre_inconnue" | "magasin_inconnu" | "montants" | "serveur";

export type ReponseCommande =
  | { ok: true; commande: CommandeEnregistree }
  | { ok: false; raison: "montants"; produits: ProduitOffre[] }
  | { ok: false; raison: Exclude<RaisonRefus, "montants"> };
