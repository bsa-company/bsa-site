import "server-only";
import { apres, corriger, dejaLu, lireAvecCache, oublier, poser, type Lecture } from "./cache";
import { PAIEMENT_PAR_DEFAUT } from "./calcul";
import type { DonneesCommande } from "./schema";
import type { ProduitSaisi } from "./schema-gestion";
import { stockage, type Fait, type Refus, type ResultatCommande } from "./stockage";
import {
  estATraiter, type CommandeComplete, type EtatMail, type Magasin, type Offre, type OffreGestion, type ProduitGestion,
  type ResumeCommande, type StatutCommande, type StatutOffre,
} from "./types";

/**
 * Lectures et écritures des pages et des routes : le script (stockage.ts) derrière le cache (cache.ts). Une écriture
 * réussie corrige aussitôt les copies concernées ; au résultat inconnu, elle les efface : la page suivante relit le Sheet.
 * Aucun droit n'est vérifié ici : session, ou lien du magasin, AVANT l'appel.
 */
export type Gestion = { produits: ProduitGestion[]; illisibles: number; aTraiter: number };
export type Commandes = { commandes: ResumeCommande[]; aTraiter: number; completes: CommandeComplete[] };

const JOUR = 24 * 3600;
/** « 3 » : produits avec fiche technique, magasins et commandes avec portable. À changer avec leur forme, pour ne jamais relire une copie d'avant. */
const NOM = {
  gestion: "gestion:3",
  brouillon: "brouillon:3",
  commandes: "commandes:3",
  commande: (numero: string) => `commande:3:${numero}`,
  offre: (id: string) => `offre:3:${id}`,
  offreGestion: (id: string) => `offre-gestion:3:${id}`,
  magasin: (code: string) => `magasin:3:${code}`,
};

/* ---------- Produits et offres ---------- */

export const lireGestion = () => lireAvecCache<Gestion>(NOM.gestion, () => stockage.lireGestion()) as Promise<Lecture<Gestion>>;

/** Écriture sur les produits : le brouillon, qui les copie, est à refaire. */
async function ecrireProduits(ecriture: () => Promise<Fait | Refus>, changer: (produits: ProduitGestion[]) => ProduitGestion[]) {
  let resultat: Fait | Refus;
  try {
    resultat = await ecriture();
  } catch (erreur) {
    await Promise.all([oublier(NOM.gestion), oublier(NOM.brouillon)]);
    throw erreur;
  }
  await Promise.all([
    resultat.ok ? corriger<Gestion>(NOM.gestion, (lu) => ({ ...lu, produits: changer(lu.produits) })) : oublier(NOM.gestion),
    oublier(NOM.brouillon),
  ]);
  return resultat;
}
export const enregistrerProduit = ({ nouveau, ...produit }: ProduitSaisi & { nouveau: boolean }) =>
  ecrireProduits(
    () => stockage.enregistrerProduit({ ...produit, nouveau }),
    (produits) =>
      produits.some((p) => p.id === produit.id)
        ? produits.map((p) => (p.id === produit.id ? { ...p, ...produit } : p))
        : [...produits, { ...produit, paiement: PAIEMENT_PAR_DEFAUT, selectionne: true, archive: false }],
  );
export const archiverProduit = (id: string, archive: boolean) =>
  ecrireProduits(
    () => stockage.archiverProduit(id, archive),
    (produits) => produits.map((p) => (p.id === id ? { ...p, archive } : p)),
  );
export const cocherProduits = (ids: string[], selectionne: boolean) =>
  ecrireProduits(
    () => stockage.cocherProduits(ids, selectionne),
    (produits) => produits.map((p) => (ids.includes(p.id) ? { ...p, selectionne } : p)),
  );

/** Le seul brouillon, copie des produits cochés du moment. null : aucun produit coché. */
export const lireBrouillon = () =>
  lireAvecCache<OffreGestion>(NOM.brouillon, async () => {
    const cree = await stockage.creerOffre();
    // Script d'avant : il ne rend que l'identifiant.
    if (cree.ok) return cree.offre ?? stockage.lireOffreGestion(cree.id);
    if (cree.erreur === "vide") return null;
    throw new Error(cree.erreur);
  });

/** Offre vue de /gestion : le brouillon du moment, sinon une offre ouverte ou fermée. */
export async function lireOffreGestion(idOffre: string): Promise<OffreGestion | null> {
  const { valeur: brouillon } = await lireBrouillon();
  if (brouillon?.id === idOffre) return brouillon;
  return (await lireAvecCache(NOM.offreGestion(idOffre), () => stockage.lireOffreGestion(idOffre))).valeur;
}
export async function enregistrerTextes(idOffre: string, objet: string, introduction: string) {
  const resultat = await stockage.enregistrerTextes(idOffre, objet, introduction).catch(async (erreur) => {
    await oublier(NOM.brouillon);
    throw erreur;
  });
  if (resultat.ok) await corriger<OffreGestion>(NOM.brouillon, (offre) => (offre.id === idOffre ? { ...offre, objet, introduction } : offre));
  else await oublier(NOM.brouillon);
  return resultat;
}
export async function changerStatutOffre(idOffre: string, de: StatutOffre, vers: StatutOffre) {
  try {
    return await stockage.changerStatutOffre(idOffre, de, vers);
  } finally {
    await oublierCopiesOffre(idOffre);
  }
}
/** L'offre a changé de statut. */
export const oublierCopiesOffre = (idOffre: string) =>
  Promise.all([oublier(NOM.brouillon), oublier(NOM.offre(idOffre)), oublier(NOM.offreGestion(idOffre))]);

/** Offre seule, sans aucune donnée de magasin. */
export const lireOffre = (idOffre: string) => lireAvecCache<Offre>(NOM.offre(idOffre), async () => (await stockage.lireOffre(idOffre, "")).offre, JOUR);
export const oublierOffre = (idOffre: string) => oublier(NOM.offre(idOffre));
/** Coordonnées d'UN magasin, gardées sous son code et chiffrées avec lui. */
export const lireMagasin = (code: string) => lireAvecCache<Magasin>(NOM.magasin(code), async () => (await stockage.lireOffre("", code)).magasin, JOUR);

/* ---------- Commandes ---------- */

export const lireCommandes = () => lireAvecCache<Commandes>(NOM.commandes, () => stockage.lireCommandes()) as Promise<Lecture<Commandes>>;

export const lireCommande = (numero: string) =>
  lireAvecCache<CommandeComplete>(NOM.commande(numero), async () => {
    const liste = await dejaLu<Commandes>(NOM.commandes, 30_000);
    return liste?.completes.find((c) => c.numero === numero) ?? stockage.lireCommande(numero);
  });

const resumer = ({ numero, date, magasin, ville, cartons, totalHt, statut, type }: CommandeComplete): ResumeCommande => ({
  numero, date, magasin, ville, cartons, totalHt, statut, type,
});

/** Une commande dont l'état exact est connu : son détail, sa ligne dans la liste et le nombre à traiter. */
async function noterCommande(commande: CommandeComplete): Promise<void> {
  const { numero } = commande;
  await Promise.all([
    poser(NOM.commande(numero), commande),
    corriger<Commandes>(NOM.commandes, (lu) => {
      const avant = lu.commandes.find((c) => c.numero === numero);
      const ecart = Number(estATraiter(commande.statut)) - Number(avant ? estATraiter(avant.statut) : false);
      return {
        aTraiter: Math.max(0, lu.aTraiter + ecart),
        commandes: avant ? lu.commandes.map((c) => (c.numero === numero ? resumer(commande) : c)) : [resumer(commande), ...lu.commandes],
        completes: [commande, ...lu.completes.filter((c) => c.numero !== numero)],
      };
    }),
    corriger<Gestion>(NOM.gestion, (lu) => lu),
  ]);
}
const oublierCommande = (numero: string) => Promise.all([oublier(NOM.commande(numero)), oublier(NOM.commandes)]);

/** UN appel au script. `complete` null (script d'avant, réponse courte) : à relire avant d'écrire les mails. */
export async function creerCommande(donnees: DonneesCommande): Promise<
  | (Extract<ResultatCommande, { ok: true }> & { complete: CommandeComplete | null })
  | Extract<ResultatCommande, { ok: false }>
> {
  const resultat = await stockage.creerCommande(donnees);
  if (!resultat.ok) return resultat;
  const complete = "coordonnees" in resultat.commande ? (resultat.commande as CommandeComplete) : null;
  if (complete) await noterCommande(complete);
  else await oublierCommande(resultat.commande.numero);
  // Ses coordonnées viennent d'être enregistrées : elles préremplissent la commande suivante.
  await oublier(NOM.magasin(donnees.codeMagasin));
  return { ...resultat, complete };
}

/** UN appel au script. null : statut changé, mais la commande complète n'a pas pu être lue. */
export async function changerStatut(numero: string, de: StatutCommande, vers: StatutCommande): Promise<(Fait & { commande: CommandeComplete | null }) | Refus> {
  const resultat = await stockage.changerStatutCommande(numero, de, vers).catch(async (erreur) => {
    await oublierCommande(numero);
    throw erreur;
  });
  if (!resultat.ok) {
    await oublierCommande(numero);
    return resultat;
  }
  let commande = resultat.commande ?? null;
  if (!commande) {
    await oublierCommande(numero);
    commande = await stockage.lireCommande(numero).catch(() => null);
  }
  if (commande) await noterCommande(commande);
  return { ok: true, commande };
}

/** Après un envoi. null : le script n'a pas répondu, l'état réel se relira. */
export async function noterMails(commande: CommandeComplete, etats: { mailMagasin: EtatMail; mailBsa: EtatMail } | null): Promise<void> {
  if (!etats) return void (await oublierCommande(commande.numero));
  // Le statut a pu changer pendant l'envoi : seuls les états des mails sont corrigés.
  const avec = <C extends CommandeComplete>(c: C): C => (c.numero === commande.numero ? { ...c, ...etats } : c);
  await Promise.all([
    corriger<CommandeComplete>(NOM.commande(commande.numero), avec),
    corriger<Commandes>(NOM.commandes, (lu) => ({ ...lu, completes: lu.completes.map(avec) })),
  ]);
}

/** Après la connexion : les deux listes sont prêtes quand la personne y arrive. */
export const prechauffer = () => apres(() => Promise.allSettled([lireGestion(), lireCommandes()]));
