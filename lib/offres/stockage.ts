import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { MODES_PAIEMENT, TAUX_TVA } from "./calcul";
import type { DonneesCommande } from "./schema";
import type { LigneCommande, Magasin, Offre, ProduitOffre, RaisonRefus } from "./types";

/**
 * Seul point d'accès aux données de la machine à offres. Deux implémentations :
 * - Google Apps Script (apps-script/offres/Code.gs), quand OFFRES_SCRIPT_URL et OFFRES_SCRIPT_SECRET sont posées ;
 * - une version en mémoire avec 6 produits DEMO, en développement seulement et sans ces variables.
 * En production sans variables : `StockageIndisponible` (la page affiche « momentanément indisponibles »).
 * L'adresse du script et le secret ne quittent jamais le serveur.
 */
export type LectureOffre = { offre: Offre | null; magasin: Magasin | null };
export type ResultatCommande =
  | { ok: true; numero: string; lignes: LigneCommande[] }
  | { ok: false; erreur: "montants"; produits: ProduitOffre[] }
  | { ok: false; erreur: Exclude<RaisonRefus, "montants" | "serveur"> };
export type Photo = { type: string; octets: Uint8Array<ArrayBuffer> };

export type Stockage = {
  /** Un identifiant vide n'est pas cherché (réponse null). */
  lireOffre(idOffre: string, codeMagasin: string): Promise<LectureOffre>;
  creerCommande(donnees: DonneesCommande): Promise<ResultatCommande>;
  lirePhoto(idPhoto: string): Promise<Photo | null>;
};

export class StockageIndisponible extends Error {}

/** Délai maximum d'un appel au script. */
const DELAI_SCRIPT_MS = 25_000;

const tva = z.union(TAUX_TVA.map((taux) => z.literal(taux)));
const paiement = z.enum(MODES_PAIEMENT);
const entier = z.number().int();
const produitSchema = z.object({
  id: z.string(),
  nom: z.string(),
  description: z.string(),
  caracteristiques: z.string(),
  conditionnement: z.string(),
  prixPiece: entier.positive(),
  piecesParCarton: entier.positive(),
  minimum: entier.positive(),
  tva,
  paiement,
  prixConseille: entier.positive().nullable(),
  photo: z.string().nullable(),
  stock: entier,
});
const texte = z.string();
const lectureSchema = z.object({
  ok: z.literal(true),
  offre: z.object({ id: texte, titre: texte, statut: z.enum(["Ouverte", "Fermée"]), produits: z.array(produitSchema) }).nullable(),
  magasin: z
    .object({
      enseigne: texte, magasin: texte, societe: texte, siret: texte, contact: texte, telephone: texte, email: texte,
      adresse: texte, codePostal: texte, ville: texte,
    })
    .nullable(),
});
const commandeSchema = z.union([
  z.object({
    ok: z.literal(true),
    commande: z.object({
      numero: z.string().min(1),
      lignes: z
        .array(
          z.object({
            id: texte, nom: texte, piecesParCarton: entier.positive(), prixPiece: entier.positive(), tva, paiement,
            cartons: entier.positive(), aRecommander: entier.min(0),
          }),
        )
        .min(1),
    }),
  }),
  z.object({ ok: z.literal(false), erreur: z.literal("montants"), produits: z.array(produitSchema) }),
  z.object({ ok: z.literal(false), erreur: z.enum(["invalide", "offre_fermee", "offre_inconnue", "magasin_inconnu"]) }),
]);
const photoSchema = z.union([
  z.object({ ok: z.literal(true), type: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]), base64: texte }),
  z.object({ ok: z.literal(false), erreur: z.literal("photo") }),
]);

/**
 * Appel au script : POST, puis redirection 302 suivie en GET (fonctionnement normal d'Apps Script). Le secret voyage
 * dans le corps, Apps Script ne lisant pas les en-têtes. Toute réponse inattendue vaut « indisponible ».
 */
async function appeler<T>(schema: z.ZodType<T>, action: string, parametres: Record<string, unknown>): Promise<T> {
  const url = process.env.OFFRES_SCRIPT_URL;
  const secret = process.env.OFFRES_SCRIPT_SECRET;
  if (!url || !secret) throw new StockageIndisponible("variables absentes");
  let recu: unknown;
  try {
    const reponse = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ secret, action, ...parametres }),
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(DELAI_SCRIPT_MS),
    });
    recu = await reponse.json();
  } catch (erreur) {
    console.error(`[offres] ${action} : script injoignable (${(erreur as Error)?.name})`);
    throw new StockageIndisponible(action);
  }
  const lu = schema.safeParse(recu);
  if (!lu.success) {
    // Jamais le contenu reçu dans les journaux : il peut contenir les coordonnées d'un magasin.
    console.error(`[offres] ${action} : réponse refusée (${(recu as { erreur?: string })?.erreur ?? "format inattendu"})`);
    throw new StockageIndisponible(action);
  }
  return lu.data;
}

const appsScript: Stockage = {
  async lireOffre(idOffre, codeMagasin) {
    const { offre, magasin } = await appeler(lectureSchema, "lireOffre", { idOffre, codeMagasin });
    return { offre, magasin };
  },
  async creerCommande(donnees) {
    const reponse = await appeler(commandeSchema, "creerCommande", { donnees });
    return reponse.ok ? { ok: true, ...reponse.commande } : reponse;
  },
  async lirePhoto(idPhoto) {
    const reponse = await appeler(photoSchema, "lirePhoto", { idPhoto });
    return reponse.ok ? { type: reponse.type, octets: Uint8Array.from(Buffer.from(reponse.base64, "base64")) } : null;
  },
};

export async function stockage(): Promise<Stockage> {
  if (process.env.OFFRES_SCRIPT_URL && process.env.OFFRES_SCRIPT_SECRET) return appsScript;
  if (process.env.NODE_ENV !== "production") return (await import("./stockage-local")).stockageLocal;
  throw new StockageIndisponible("variables absentes");
}

export const etiquetteOffre = (idOffre: string) => `offre-${idOffre}`;

/** Offre seule (aucune donnée de magasin), gardée 60 secondes au plus côté serveur. Une erreur n'est jamais gardée. */
export async function lireOffreEnCache(idOffre: string): Promise<Offre | null> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });
  cacheTag(etiquetteOffre(idOffre));
  return (await (await stockage()).lireOffre(idOffre, "")).offre;
}

/** Magasin : toujours lu en direct, jamais gardé. */
export async function lireMagasin(codeMagasin: string): Promise<Magasin | null> {
  return (await (await stockage()).lireOffre("", codeMagasin)).magasin;
}
