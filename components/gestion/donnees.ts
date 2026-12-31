import { useEffect, useSyncExternalStore } from "react";
import type { ResumeMagasins } from "@/lib/offres/envoi/magasins";
import type { Case, ReglageGroupes } from "@/lib/offres/envoi/regles";
import type { Envoi } from "@/lib/offres/stockage";
import { PAIEMENT_PAR_DEFAUT } from "@/lib/offres/calcul";
import type { ProduitSaisi } from "@/lib/offres/schema-gestion";
import { estATraiter, type CommandeComplete, type OffreGestion, type ProduitGestion, type ProduitOffre, type ResumeCommande } from "@/lib/offres/types";
import { aTraiterConnu, ecrire, lire, noterATraiter, useActualisation, type Reponse } from "./client";
import { garderBrouillon } from "./brouillons";
import { depart } from "./lien";

/**
 * Données de /gestion connues de l'onglet, en mémoire seulement (perdues au rechargement, vidées à la déconnexion). Chaque
 * écran s'affiche avec elles tout de suite, puis redemande la dernière version au serveur.
 *
 * Écritures : l'écran montre l'état CONFIRMÉ plus les actions EN ATTENTE. Elles partent l'une après l'autre, dans l'ordre
 * des clics, même si on change d'écran. Un échec retire l'action : l'écran revient de lui-même à l'état réel.
 */
type Action =
  | { type: "cocher"; ids: string[]; selectionne: boolean }
  | { type: "archiver"; id: string; archive: boolean }
  | { type: "enregistrer"; produit: ProduitSaisi; nouveau: boolean };
type EnAttente = Action & { partie?: boolean };
/** `reprendre` : page où la saisie refusée a été gardée. */
export type Echec = { texte: string; reprendre?: string };

type Etat = {
  /** Produits confirmés, plus les actions en attente. null : pas encore reçus. */
  produits: ProduitGestion[] | null;
  illisibles: number;
  enregistrement: "" | "encours" | "fait";
  echecs: Echec[];
  commandes: ResumeCommande[] | null;
  details: Record<string, CommandeComplete>;
  offre: OffreGestion | null;
  envois: Envoi[] | null;
  magasins: ResumeMagasins | null;
  /** Pour « Préparer l'envoi ». `teste` : empreinte de la version reçue par mail de test, si c'est celle du moment. */
  destinataires: { cases: Case[]; reglage: ReglageGroupes; teste: string | null; essai: boolean; debut: string } | null;
  /** Vrai : aucun magasin ne peut recevoir de mail. null : pas encore su. */
  essai: boolean | null;
  /** Dernière demande restée sans réponse. */
  pannes: { gestion: boolean; commandes: boolean; envois: boolean; magasins: boolean; destinataires: boolean };
};
const VIDE: Etat = {
  produits: null, illisibles: 0, enregistrement: "", echecs: [], commandes: null, details: {}, offre: null, envois: null, magasins: null,
  destinataires: null, essai: null,
  pannes: { gestion: false, commandes: false, envois: false, magasins: false, destinataires: false },
};

let etat = VIDE;
let confirmes: ProduitGestion[] | null = null;
let attente: EnAttente[] = [];
/** Avance à chaque écriture terminée : une lecture commencée avant est refaite. */
let ecritures = 0;
const abonnes = new Set<() => void>();
const abonner = (prevenir: () => void) => {
  abonnes.add(prevenir);
  return () => void abonnes.delete(prevenir);
};
const changer = (changements: Partial<Etat>) => {
  etat = { ...etat, ...changements };
  abonnes.forEach((prevenir) => prevenir());
};
export const useDonnees = () => useSyncExternalStore(abonner, () => etat, () => VIDE);

/* ---------- Actions en attente ---------- */

function appliquer(produits: ProduitGestion[], action: Action): ProduitGestion[] {
  if (action.type === "cocher") return produits.map((p) => (action.ids.includes(p.id) ? { ...p, selectionne: action.selectionne } : p));
  if (action.type === "archiver") return produits.map((p) => (p.id === action.id ? { ...p, archive: action.archive } : p));
  const { produit } = action;
  if (produits.some((p) => p.id === produit.id)) return produits.map((p) => (p.id === produit.id ? { ...p, ...produit } : p));
  return action.nouveau ? [...produits, { ...produit, paiement: PAIEMENT_PAR_DEFAUT, selectionne: true, archive: false }] : produits;
}
const montrer = (changements: Partial<Etat> = {}) => changer({ produits: confirmes && attente.reduce(appliquer, confirmes), ...changements });

/** Cases pas encore parties : une seule écriture par sens, le dernier clic sur un produit l'emporte. */
function ajouter(action: Action) {
  if (action.type !== "cocher") return void (attente = [...attente, action]);
  const debut = attente.findLastIndex((a) => a.partie || a.type !== "cocher") + 1;
  const cases = (attente.slice(debut) as Extract<EnAttente, { type: "cocher" }>[])
    .map((a) => ({ ...a, ids: a.ids.filter((id) => !action.ids.includes(id)) }))
    .filter((a) => a.ids.length);
  const meme = cases.find((a) => a.selectionne === action.selectionne);
  if (meme) meme.ids = [...meme.ids, ...action.ids];
  else cases.push({ ...action });
  attente = [...attente.slice(0, debut), ...cases];
}

const PAUSE = "Vérifiez la connexion et réessayez.";
function echecDe(action: Action, erreur: string): Echec {
  if (action.type === "cocher") return { texte: `Le choix n'a pas été enregistré. ${PAUSE}` };
  if (action.type === "archiver") return { texte: `${action.archive ? "Le produit n'a pas été archivé." : "Le produit n'a pas été restauré."} ${PAUSE}` };
  const { nom, id } = action.produit;
  if (erreur === "produit_inconnu") return { texte: `« ${nom} » n'existe plus dans le Google Sheet.` };
  return { texte: `« ${nom} » n'a pas été enregistré. Votre saisie est gardée.`, reprendre: `/gestion/produit/${id}` };
}
const corpsDe = (action: Action) =>
  action.type === "cocher"
    ? { action: "cocher", ids: action.ids, selectionne: action.selectionne }
    : action.type === "archiver"
      ? { action: "archiver", id: action.id, archive: action.archive }
      : { action: "enregistrer", nouveau: action.nouveau, produit: action.produit };

let file: Promise<void> | null = null;
let ratees = 0;
let effacer = 0;
async function vider() {
  while (attente.length) {
    const action = attente[0];
    action.partie = true;
    const reponse = await ecrire("/api/gestion/produits", corpsDe(action));
    ecritures++;
    attente = attente.slice(1);
    if (reponse.ok) {
      if (confirmes) confirmes = appliquer(confirmes, action);
      if (action.type === "enregistrer") garderBrouillon(action.produit.id, null);
      montrer();
    } else {
      ratees++;
      // Session finie : la page de connexion s'ouvre, les saisies gardées attendent dans l'onglet.
      if (reponse.erreur === "session") attente = [];
      montrer({ echecs: [...etat.echecs, echecDe(action, reponse.erreur)] });
      // Réponse perdue : l'écriture a pu aboutir. On relit l'état réel.
      if (reponse.erreur !== "session") void chargerGestion();
    }
  }
  file = null;
  changer({ enregistrement: ratees ? "" : "fait" });
  effacer = window.setTimeout(() => changer({ enregistrement: "" }), 4000);
}
/** Fermer l'onglet pendant un enregistrement perdrait les actions en attente : le navigateur demande confirmation. */
const retenir = (evenement: BeforeUnloadEvent) => {
  if (attente.length && !depart.voulu) evenement.preventDefault();
};

function agir(action: Action) {
  window.clearTimeout(effacer);
  window.addEventListener("beforeunload", retenir);
  ajouter(action);
  // Une saisie gardée reste signalée jusqu'à sa reprise.
  montrer({ enregistrement: "encours", echecs: etat.echecs.filter((e) => e.reprendre) });
  if (!file) {
    ratees = 0;
    file = vider();
  }
}
export const cocher = (ids: string[], selectionne: boolean) => agir({ type: "cocher", ids, selectionne });
export const archiver = (id: string, archive: boolean) => agir({ type: "archiver", id, archive });
export function enregistrerProduit(produit: ProduitSaisi, nouveau: boolean) {
  oublierEchec(produit.id);
  agir({ type: "enregistrer", produit, nouveau });
}
export const oublierEchec = (id: string) => changer({ echecs: etat.echecs.filter((e) => e.reprendre !== `/gestion/produit/${id}`) });
export const enAttenteDe = (id: string) => attente.some((a) => a.type === "enregistrer" && a.produit.id === id);
/** Fin de tous les enregistrements. Faux si l'un d'eux a échoué. */
export async function toutEnregistre(): Promise<boolean> {
  while (file) await file;
  return ratees === 0;
}

/* ---------- Lectures ---------- */

const pause = (ms: number) => new Promise((suite) => window.setTimeout(suite, ms));
const lectures = new Map<string, Promise<void>>();
/**
 * Une seule demande à la fois par sujet. Le serveur rend la dernière version connue (`perime`) pendant qu'il relit le
 * Google Sheet : on redemande alors quelques secondes plus tard.
 */
function charger<T>(nom: string, demander: () => Promise<Reponse<T & { perime?: boolean }>>, recevoir: (reponse: Reponse<T>) => void): Promise<void> {
  const enCours = lectures.get(nom);
  if (enCours) return enCours;
  let affichee = () => {};
  const premiere = new Promise<void>((suite) => (affichee = suite));
  const travail = async () => {
    for (let essai = 0; essai < 6; essai++) {
      const avant = ecritures;
      const reponse = await demander();
      if (avant !== ecritures) continue;
      recevoir(reponse);
      affichee();
      if (!reponse.ok || !reponse.perime) return;
      await pause(essai < 2 ? 1500 : 3000);
    }
  };
  lectures.set(nom, premiere);
  void travail().finally(() => {
    affichee();
    lectures.delete(nom);
  });
  return premiere;
}

type Gestion = { produits: ProduitGestion[]; illisibles: number; aTraiter: number };
export const chargerGestion = () =>
  charger("gestion", () => lire<Gestion>("/api/gestion/produits"), (reponse) => {
    if (!reponse.ok) return changer({ pannes: { ...etat.pannes, gestion: true } });
    confirmes = reponse.produits;
    // La liste des commandes, si elle est là, compte mieux.
    if (!etat.commandes) noterATraiter(reponse.aTraiter);
    montrer({ illisibles: reponse.illisibles, pannes: { ...etat.pannes, gestion: false } });
  });

type Commandes = { commandes: ResumeCommande[]; aTraiter: number; completes: CommandeComplete[] };
export const chargerCommandes = () =>
  charger("commandes", () => lire<Commandes>("/api/gestion/commandes"), (reponse) => {
    if (!reponse.ok) return changer({ pannes: { ...etat.pannes, commandes: true } });
    noterATraiter(reponse.aTraiter);
    changer({
      commandes: reponse.commandes,
      details: { ...etat.details, ...Object.fromEntries(reponse.completes.map((c) => [c.numero, c])) },
      pannes: { ...etat.pannes, commandes: false },
    });
  });

const sansPanne = (nom: keyof Etat["pannes"], panne = false) => ({ pannes: { ...etat.pannes, [nom]: panne } });
export const chargerEnvois = () =>
  charger("envois", () => lire<{ envois: Envoi[]; essai: boolean }>("/api/gestion/envois"), (reponse) =>
    changer(reponse.ok ? { envois: reponse.envois, essai: reponse.essai, ...sansPanne("envois") } : sansPanne("envois", true)),
  );
export const chargerMagasins = () =>
  charger("magasins", () => lire<{ resume: ResumeMagasins; essai: boolean }>("/api/gestion/magasins"), (reponse) =>
    changer(reponse.ok ? { magasins: reponse.resume, essai: reponse.essai, ...sansPanne("magasins") } : sansPanne("magasins", true)),
  );
export const chargerDestinataires = () =>
  charger("destinataires", () => lire<NonNullable<Etat["destinataires"]>>("/api/gestion/destinataires"), (reponse) =>
    changer(
      reponse.ok
        ? { destinataires: { cases: reponse.cases, reglage: reponse.reglage, teste: reponse.teste, essai: reponse.essai, debut: reponse.debut }, essai: reponse.essai, ...sansPanne("destinataires") }
        : sansPanne("destinataires", true),
    ),
  );
/** Une écriture vient de changer ces données : ce qu'une lecture en cours rapporterait est déjà vieux. */
export function noterEcriture(changements: Partial<Pick<Etat, "magasins" | "destinataires" | "offre">> = {}) {
  ecritures++;
  changer(changements);
}

/** Commande à jour, rendue par le serveur : détail, ligne de la liste, nombre à traiter. */
export function noterCommande(commande: CommandeComplete) {
  ecritures++;
  recevoirCommande(commande);
}
function recevoirCommande(commande: CommandeComplete) {
  const { numero, statut } = commande;
  const avant = etat.commandes?.find((c) => c.numero === numero) ?? etat.details[numero];
  if (avant) noterATraiter(aTraiterConnu() + Number(estATraiter(statut)) - Number(estATraiter(avant.statut)));
  changer({
    details: { ...etat.details, [numero]: commande },
    commandes: etat.commandes?.map((c) => (c.numero === numero ? { ...c, statut } : c)) ?? null,
  });
}
/** Rend le code d'erreur, ou null. */
export async function chargerCommande(numero: string): Promise<string | null> {
  const avant = ecritures;
  const reponse = await lire<{ commande: CommandeComplete }>(`/api/gestion/commandes/${numero}`);
  if (!reponse.ok) return reponse.erreur;
  if (avant === ecritures) recevoirCommande(reponse.commande);
  return null;
}

/** Contenu copié dans une offre, pour savoir si celle qu'on connaît correspond encore à la sélection. */
const contenu = (produits: ProduitOffre[]) =>
  JSON.stringify(
    produits.map((p) => [
      p.id, p.nom, p.description, p.caracteristiques, p.conditionnement, p.prixPiece, p.piecesParCarton, p.minimum, p.tva, p.paiement,
      p.livraisonMin, p.livraisonMax, p.prixConseille, p.photo, p.supplements.map((s) => [s.photo, s.legende]), p.ficheTechnique,
    ]),
  );
export const cleDOffre = (offre: OffreGestion) => `${offre.id}:${contenu(offre.produits)}`;
/** Offre déjà préparée avec exactement les produits cochés en ce moment. */
export const offreConnue = ({ offre, produits }: Etat): OffreGestion | null =>
  offre && produits && contenu(offre.produits) === contenu(produits.filter((p) => p.selectionne && !p.archive)) ? offre : null;
/** Prépare le brouillon. Rend le code d'erreur, ou null. */
export async function preparerOffre(): Promise<string | null> {
  let erreur: string | null = null;
  await charger("offre", () => ecrire<{ offre: OffreGestion }>("/api/gestion/offre", { action: "preparer" }), (reponse) => {
    erreur = reponse.ok ? null : reponse.erreur;
    if (reponse.ok) changer({ offre: reponse.offre });
  });
  return erreur;
}
export const noterTextes = (objet: string, introduction: string) => etat.offre && changer({ offre: { ...etat.offre, objet, introduction } });

/** Chaque écran relit son sujet à l'ouverture, au retour sur l'onglet et toutes les 40 s, et précharge l'autre liste. */
export function useListes(sujet: "gestion" | "commandes" | "envois" | "magasins" | null) {
  useEffect(() => {
    void (async () => {
      if (sujet === "commandes") {
        await chargerCommandes();
        if (!etat.produits) await chargerGestion();
      } else if (sujet === "envois" || sujet === "magasins") {
        await (sujet === "envois" ? chargerEnvois() : chargerMagasins());
      } else {
        if (sujet || !etat.produits) await chargerGestion();
        if (!etat.commandes) await chargerCommandes();
      }
    })();
  }, [sujet]);
  useActualisation(() => {
    if (sujet === "gestion") void chargerGestion();
    if (sujet === "commandes") void chargerCommandes();
    if (sujet === "envois") void chargerEnvois();
    if (sujet === "magasins") void chargerMagasins();
  });
}
