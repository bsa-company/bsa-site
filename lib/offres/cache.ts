import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";
import { getCache } from "@vercel/functions";
import { after } from "next/server";
import { cleDesLiens } from "./stockage";
import { generationMemoire } from "./stockage-memoire";

/**
 * Copie des lectures du Google Sheet, partagée par tous les serveurs et gardée d'un déploiement à l'autre (Runtime Cache de
 * Vercel ; une simple Map sur l'ordinateur). La dernière version connue est rendue tout de suite, puis relue en
 * arrière-plan. Pas de « use cache » ici : une écriture doit pouvoir y poser elle-même son résultat.
 *
 * - Valeurs CHIFFRÉES avec une clé tirée du secret du script, et liées à leur nom : lire sous un nom la valeur d'un autre
 *   (deux magasins, par exemple) échoue. Le cache d'une équipe Vercel gratuite est commun à tous ses projets.
 * - Chaque nom a une étiquette : l'heure de sa dernière écriture. Une lecture commencée AVANT ne compte plus.
 * - Une panne du cache vaut « absent » : on relit le Sheet.
 * Le cache ne vérifie AUCUN droit : la session ou le lien du magasin se contrôle toujours avant de l'appeler.
 */
type Magasin = {
  get(cle: string): Promise<unknown>;
  set(cle: string, valeur: string, options: { ttl: number; tags: string[]; name: string }): Promise<void>;
  delete(cle: string): Promise<void>;
};
/** `lu` : heure de la lecture du Sheet (fraîcheur) ; `debut` : début de cette lecture (validité). */
type Entree<T> = { v: T; lu: number; debut: number };
export type Lecture<T> = { valeur: T; /** Une relecture est en cours : redemander dans un instant. */ perime: boolean };

const ESPACE = "bsa-offres";
const JOUR = 24 * 3600;
/** Au-delà, la dernière version connue est encore rendue, mais relue en arrière-plan. */
const FRAIS_MS = 10_000;
/** Le Runtime Cache refuse plus de 2 Mo par valeur. */
const MORCEAU = 1_200_000;
const COMPRESSE = "gz:";

const globale = globalThis as typeof globalThis & {
  __offresCache?: { valeurs: Map<string, string>; etiquettes: Map<string, number>; lectures: Map<string, { debut: number; promesse: Promise<unknown> }>; files: Map<string, Promise<unknown>> };
};
const local = (globale.__offresCache ??= { valeurs: new Map(), etiquettes: new Map(), lectures: new Map(), files: new Map() });

const surOrdinateur: Magasin = {
  get: async (cle) => local.valeurs.get(cle),
  set: async (cle, valeur) => void local.valeurs.set(cle, valeur),
  delete: async (cle) => void local.valeurs.delete(cle),
};
const magasin = (): Magasin => (process.env.VERCEL ? getCache({ namespace: ESPACE }) : surOrdinateur);

const secret = () => createHash("sha256").update(`${ESPACE}\n${cleDesLiens()}`).digest();
function chiffrer(cle: string, texte: string): string {
  const iv = randomBytes(12);
  const chiffre = createCipheriv("aes-256-gcm", secret(), iv).setAAD(Buffer.from(cle));
  const corps = Buffer.concat([chiffre.update(texte, "utf8"), chiffre.final()]);
  return Buffer.concat([iv, chiffre.getAuthTag(), corps]).toString("base64");
}
function dechiffrer(cle: string, recu: string): string {
  const octets = Buffer.from(recu, "base64");
  const chiffre = createDecipheriv("aes-256-gcm", secret(), octets.subarray(0, 12)).setAAD(Buffer.from(cle));
  chiffre.setAuthTag(octets.subarray(12, 28));
  return Buffer.concat([chiffre.update(octets.subarray(28)), chiffre.final()]).toString("utf8");
}

async function prendre<T>(cle: string): Promise<T | null> {
  try {
    const recu = await magasin().get(cle);
    if (typeof recu !== "string") return null;
    const texte = dechiffrer(cle, recu);
    return JSON.parse(texte.startsWith(COMPRESSE) ? gunzipSync(Buffer.from(texte.slice(COMPRESSE.length), "base64")).toString("utf8") : texte) as T;
  } catch {
    return null;
  }
}
async function ranger(cle: string, valeur: unknown, ttl: number): Promise<void> {
  try {
    const json = JSON.stringify(valeur);
    // Les 21 000 magasins (2,5 Mo) ne tiennent dans une valeur du cache que compressés.
    const texte = json.length > 200_000 ? COMPRESSE + gzipSync(json).toString("base64") : json;
    await magasin().set(cle, chiffrer(cle, texte), { ttl, tags: [ESPACE], name: cle.split(":")[0] });
  } catch (erreur) {
    console.error(`[offres] cache : ${(erreur as Error)?.name}`);
  }
}

const etiquette = (cle: string) => `etiquette:${cle}`;
async function derniereEcriture(cle: string): Promise<number> {
  return Math.max(local.etiquettes.get(cle) ?? 0, (await prendre<number>(etiquette(cle))) ?? 0);
}
async function noterEcriture(cle: string): Promise<number> {
  const maintenant = Date.now();
  local.etiquettes.set(cle, maintenant);
  await ranger(etiquette(cle), maintenant, 30 * JOUR);
  return maintenant;
}
async function entreeValide<T>(cle: string): Promise<Entree<T> | null> {
  const [entree, ecrite] = await Promise.all([prendre<Entree<T>>(cle), derniereEcriture(cle)]);
  return entree && entree.debut >= ecrite ? entree : null;
}

/** Travail fait après la réponse. Hors d'une requête (tests), il part tout de suite. */
export function apres(travail: () => Promise<unknown>): void {
  const sansErreur = () => travail().catch((erreur) => console.error(`[offres] arrière-plan : ${(erreur as Error)?.message}`));
  try {
    after(sansErreur);
  } catch {
    void sansErreur();
  }
}

/** Lecture du Sheet, partagée par les demandes simultanées. `null` (inconnu) n'est jamais gardé et efface l'ancienne copie. */
function charger<T>(cle: string, lire: () => Promise<T | null>): Promise<T | null> {
  const enCours = local.lectures.get(cle);
  if (enCours && enCours.debut >= (local.etiquettes.get(cle) ?? 0)) return enCours.promesse as Promise<T | null>;
  const debut = Date.now();
  const promesse = (async () => {
    const valeur = await lire();
    // Quelqu'un a écrit pendant la lecture : elle peut dater d'avant.
    if (debut >= (await derniereEcriture(cle))) {
      if (valeur === null) await magasin().delete(cle).catch(() => {});
      else await ranger(cle, { v: valeur, lu: debut, debut } satisfies Entree<T>, 7 * JOUR);
    }
    return valeur;
  })();
  local.lectures.set(cle, { debut, promesse });
  const finir = () => {
    if (local.lectures.get(cle)?.promesse === promesse) local.lectures.delete(cle);
  };
  promesse.then(finir, finir);
  return promesse;
}

/** Dernière version connue (relue en arrière-plan si elle a plus de `frais` ms), sinon lecture du Sheet. */
export async function lireAvecCache<T>(nom: string, lire: () => Promise<T | null>, ageMax = 7 * JOUR, frais = FRAIS_MS): Promise<Lecture<T | null>> {
  const cle = (await generationMemoire()) + nom;
  const connue = await entreeValide<T>(cle);
  if (!connue || (connue.lu && Date.now() - connue.lu > ageMax * 1000)) return { valeur: await charger(cle, lire), perime: false };
  const perime = Date.now() - connue.lu > frais;
  if (perime) apres(() => charger(cle, lire));
  return { valeur: connue.v, perime };
}

/** Copie valide lue il y a moins de `age` ms, ou null. Ne lit jamais le Sheet. */
export async function dejaLu<T>(nom: string, age: number): Promise<T | null> {
  const connue = await entreeValide<T>((await generationMemoire()) + nom);
  return connue && Date.now() - connue.lu < age ? connue.v : null;
}

/** Les écritures d'un même nom se suivent. */
function chacunSonTour<T>(cle: string, travail: () => Promise<T>): Promise<T> {
  const suite = (local.files.get(cle) ?? Promise.resolve()).then(travail, travail);
  local.files.set(cle, suite);
  const finir = () => {
    if (local.files.get(cle) === suite) local.files.delete(cle);
  };
  suite.then(finir, finir);
  return suite;
}

/** Valeur exacte, connue par une écriture qui vient de réussir. */
export async function poser<T>(nom: string, valeur: T): Promise<void> {
  const cle = (await generationMemoire()) + nom;
  await chacunSonTour(cle, async () => {
    const maintenant = await noterEcriture(cle);
    await ranger(cle, { v: valeur, lu: maintenant, debut: maintenant } satisfies Entree<T>, 7 * JOUR);
  });
}

/** Applique une écriture réussie à la copie connue ; elle sera tout de même relue à la prochaine demande. */
export async function corriger<T>(nom: string, changer: (valeur: T) => T): Promise<void> {
  const cle = (await generationMemoire()) + nom;
  await chacunSonTour(cle, async () => {
    const connue = await entreeValide<T>(cle);
    const maintenant = await noterEcriture(cle);
    if (connue) await ranger(cle, { v: changer(connue.v), lu: 0, debut: maintenant } satisfies Entree<T>, 7 * JOUR);
  });
}

/** Oublie la copie : écriture au résultat inconnu, ou trop vaste pour être rejouée ici. */
export async function oublier(nom: string): Promise<void> {
  const cle = (await generationMemoire()) + nom;
  await chacunSonTour(cle, async () => {
    await noterEcriture(cle);
    await magasin().delete(cle).catch(() => {});
  });
}

/** Fichier qui ne change jamais sous son nom (photo réduite, PDF d'un contenu exact), découpé s'il est gros. */
export async function fichierGarde(nom: string, fabriquer: () => Promise<{ octets: Buffer; garder: boolean }>): Promise<Buffer> {
  const cle = (await generationMemoire()) + nom;
  const enCours = local.lectures.get(cle);
  if (enCours) return enCours.promesse as Promise<Buffer>;
  const promesse = (async () => {
    const nombre = await prendre<number>(cle);
    if (nombre) {
      const morceaux = await Promise.all(Array.from({ length: nombre }, (_, i) => prendre<string>(`${cle}:${i}`)));
      if (morceaux.every((morceau) => morceau !== null)) return Buffer.from(morceaux.join(""), "base64");
    }
    const { octets, garder } = await fabriquer();
    if (garder) {
      const texte = octets.toString("base64");
      const parts = Array.from({ length: Math.ceil(texte.length / MORCEAU) }, (_, i) => texte.slice(i * MORCEAU, (i + 1) * MORCEAU));
      await Promise.all(parts.map((part, i) => ranger(`${cle}:${i}`, part, 30 * JOUR)));
      await ranger(cle, parts.length, 30 * JOUR);
    }
    return octets;
  })();
  local.lectures.set(cle, { debut: Date.now(), promesse });
  const finir = () => local.lectures.delete(cle);
  promesse.then(finir, finir);
  return promesse;
}
