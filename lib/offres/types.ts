import type { Delai, ModePaiement, TauxTva } from "./calcul";

/** Identifiant d'offre, code magasin, identifiant de produit : 20 caractères aléatoires (apps-script/offres/Code.gs). */
export const CODE_RE = /^[A-Za-z0-9]{20}$/;
/** Identifiant de fichier Google Drive (photo, fiche technique). */
export const PHOTO_RE = /^[A-Za-z0-9_-]{10,100}$/;

/** Produit figé dans une offre. */
export type ProduitOffre = Delai & {
  id: string;
  nom: string;
  description: string;
  caracteristiques: string;
  conditionnement: string;
  prixPiece: number;
  piecesParCarton: number;
  minimum: number;
  tva: TauxTva;
  /** Colonne gardée dans le Google Sheet, ni affichée ni modifiable : le magasin choisit le paiement de sa commande. */
  paiement: ModePaiement;
  prixConseille: number | null;
  photo: string | null;
  /** Photos supplémentaires, 2 au plus, avec une légende facultative (fiche PDF). */
  supplements: { photo: string; legende: string }[];
  /** Fiche technique (PDF déposé par BSA), facultative. */
  ficheTechnique: string | null;
};

/** Produit de la liste de /gestion. */
export type ProduitGestion = ProduitOffre & { selectionne: boolean; archive: boolean };

export type StatutOffre = "Brouillon" | "Ouverte" | "Fermée";
/** Offre lue depuis /gestion. `objet` et `introduction` vides : textes proposés par le site. */
export type OffreGestion = { id: string; titre: string; statut: StatutOffre; objet: string; introduction: string; produits: ProduitOffre[] };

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
  portable: string;
  /** Téléphone du magasin. */
  telephone: string;
  email: string;
  adresse: string;
  codePostal: string;
  ville: string;
};

export type LigneCommande = Delai & {
  id: string;
  nom: string;
  piecesParCarton: number;
  prixPiece: number;
  tva: TauxTva;
  /** Choisi par le magasin, le même sur toutes les lignes ; celui de chaque produit dans les commandes plus anciennes. */
  paiement: ModePaiement;
  cartons: number;
};

export const TYPES_COMMANDE = ["En ligne", "Bon à signer"] as const;
export type TypeCommande = (typeof TYPES_COMMANDE)[number];
/** Vide : pas encore envoyé. */
export type EtatMail = "" | "Envoyé" | "Échec";

export type CommandeEnregistree = {
  numero: string;
  type: TypeCommande;
  lignes: LigneCommande[];
  /** Jeton du lien vers le bon de commande : le numéro seul n'ouvre rien. */
  jeton: string;
};

export const STATUTS_COMMANDE = ["En attente de signature", "À confirmer", "Confirmée", "Livrée", "Annulée"] as const;
export type StatutCommande = (typeof STATUTS_COMMANDE)[number];
export const estATraiter = (statut: StatutCommande) => statut === "À confirmer" || statut === "En attente de signature";

export type ResumeCommande = {
  numero: string;
  /** Date ISO, ou null si la case du Sheet est illisible. */
  date: string | null;
  magasin: string;
  ville: string;
  cartons: number;
  totalHt: number;
  statut: StatutCommande;
  type: TypeCommande;
};

export type CommandeComplete = ResumeCommande & {
  confirmeeLe: string | null;
  demo: boolean;
  mailMagasin: EtatMail;
  mailBsa: EtatMail;
  coordonnees: Record<
    | "magasin" | "societe" | "siret" | "contact" | "portable" | "telephone" | "email" | "adresse" | "codePostal" | "ville"
    | "facturationAdresse" | "facturationCodePostal" | "facturationVille" | "observations",
    string
  >;
  lignes: LigneCommande[];
};

export type RaisonRefus = "invalide" | "offre_fermee" | "offre_inconnue" | "magasin_inconnu" | "montants" | "serveur";

export type ReponseCommande =
  | { ok: true; commande: CommandeEnregistree }
  | { ok: false; raison: "montants"; produits: ProduitOffre[] }
  | { ok: false; raison: Exclude<RaisonRefus, "montants"> };
