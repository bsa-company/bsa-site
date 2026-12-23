import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { MODES_PAIEMENT, TAUX_TVA } from "./calcul";
import type { DonneesCommande } from "./schema";
import { appelerMemoire, memoireLocale } from "./stockage-memoire";
import type { ProduitSaisi } from "./schema-gestion";
import {
  STATUTS_COMMANDE,
  TYPES_COMMANDE,
  type CommandeComplete,
  type EtatMail,
  type LigneCommande,
  type Magasin,
  type Offre,
  type OffreGestion,
  type ProduitGestion,
  type ProduitOffre,
  type RaisonRefus,
  type ResumeCommande,
  type StatutCommande,
  type StatutOffre,
  type TypeCommande,
} from "./types";

/**
 * Seul point d'accès aux données de la machine à offres. Tout passe par le script apps-script/offres/Code.gs :
 * - `OFFRES_STOCKAGE=memoire`, prioritaire sur tout le reste et toujours refusé sur Vercel : le script s'exécute en
 *   mémoire sur de faux services Google (stockage-memoire.ts). À poser pour TOUS les tests : `.env.local` désigne le vrai
 *   Sheet. Un build de production lancé sur l'ordinateur (mesures, tests) l'accepte avec OFFRES_MEMOIRE_URL sur localhost ;
 * - sinon OFFRES_SCRIPT_URL et OFFRES_SCRIPT_SECRET : le vrai script du compte contact@ ;
 * - sans rien : mémoire en développement, `StockageIndisponible` en production.
 * L'adresse du script et le secret ne quittent jamais le serveur.
 */
export type LectureOffre = { offre: Offre | null; magasin: Magasin | null };
export type ResultatCommande =
  | { ok: true; numero: string; type: TypeCommande; lignes: LigneCommande[]; mailMagasin: EtatMail; mailBsa: EtatMail }
  | { ok: false; erreur: "montants"; produits: ProduitOffre[] }
  | { ok: false; erreur: Exclude<RaisonRefus, "montants" | "serveur"> };
export type Photo = { type: string; octets: Uint8Array<ArrayBuffer> };

/** Refus d'une action de /gestion. `statut` : le statut actuel, quand quelqu'un l'a changé entre-temps. */
export type Refus = { ok: false; erreur: string; statut?: string };
export type Fait = { ok: true };
export type MailCommande = {
  cible: "magasin" | "bsa";
  nature: "reception" | "alerte" | "confirmation";
  objet?: string;
  /** Absent : le mail n'a pas pu être fabriqué, le script le marque en échec. */
  html?: string;
  texte?: string;
};
export type PieceJointe = { nom: string; base64: string };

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
  // Absent tant que l'ancienne version du script est en ligne.
  supplements: z.array(z.object({ photo: z.string(), legende: z.string() })).max(2).default([]),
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
const typeCommande = z.enum(TYPES_COMMANDE);
const etatMail = z.enum(["", "Envoyé", "Échec"]).catch("");
const lignesSchema = z
  .array(
    z.object({
      id: texte, nom: texte, piecesParCarton: entier.positive(), prixPiece: entier.positive(), tva, paiement,
      cartons: entier.positive(),
    }),
  )
  .min(1);
const commandeSchema = z.union([
  z.object({
    ok: z.literal(true),
    commande: z.object({
      numero: z.string().min(1),
      type: typeCommande.default("En ligne"),
      mailMagasin: etatMail.default(""),
      mailBsa: etatMail.default(""),
      lignes: lignesSchema,
    }),
  }),
  z.object({ ok: z.literal(false), erreur: z.literal("montants"), produits: z.array(produitSchema) }),
  z.object({ ok: z.literal(false), erreur: z.enum(["invalide", "offre_fermee", "offre_inconnue", "magasin_inconnu"]) }),
]);
const photoSchema = z.union([
  z.object({ ok: z.literal(true), type: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]), base64: texte }),
  z.object({ ok: z.literal(false), erreur: z.literal("photo") }),
]);

const refusSchema = z.object({
  ok: z.literal(false),
  erreur: z.enum([
    "invalide", "produit_inconnu", "offre_inconnue", "commande_inconnue", "statut_change", "vide", "photo", "mail",
  ]),
  statut: texte.optional(),
});
const avec = <T extends z.ZodRawShape>(forme: T) => z.union([z.object({ ok: z.literal(true), ...forme }), refusSchema]);
const faitSchema = avec({});
const gestionSchema = z.object({
  ok: z.literal(true),
  produits: z.array(produitSchema.extend({ selectionne: z.boolean(), archive: z.boolean() })),
  illisibles: entier,
  aTraiter: entier,
});
const offreGestionSchema = avec({
  offre: z.object({
    id: texte, titre: texte, statut: z.enum(["Brouillon", "Ouverte", "Fermée"]), objet: texte, introduction: texte,
    produits: z.array(produitSchema),
  }),
});
const resume = {
  numero: texte, date: texte.nullable(), magasin: texte, ville: texte, cartons: entier, totalHt: entier,
  statut: z.enum(STATUTS_COMMANDE), type: typeCommande,
};
const commandesSchema = z.object({ ok: z.literal(true), commandes: z.array(z.object(resume)), aTraiter: entier });
const commandeCompleteSchema = avec({
  commande: z.object({
    ...resume, confirmeeLe: texte.nullable(), demo: z.boolean(), mailMagasin: etatMail, mailBsa: etatMail, lignes: lignesSchema,
    coordonnees: z.object({
      magasin: texte, societe: texte, siret: texte, contact: texte, telephone: texte, email: texte, adresse: texte, codePostal: texte,
      ville: texte, facturationAdresse: texte, facturationCodePostal: texte, facturationVille: texte, observations: texte,
    }),
  }),
});

function mode(): "memoire" | "script" {
  const developpement = process.env.NODE_ENV !== "production";
  const voulu = process.env.OFFRES_STOCKAGE;
  if (voulu) {
    // Toute autre valeur, ou la mémoire en production : on s'arrête, sans jamais se rabattre sur le vrai Sheet.
    if (voulu === "memoire" && !process.env.VERCEL && (developpement || memoireLocale())) return "memoire";
    throw new StockageIndisponible("OFFRES_STOCKAGE refusé");
  }
  if (process.env.OFFRES_SCRIPT_URL && process.env.OFFRES_SCRIPT_SECRET) return "script";
  if (developpement) return "memoire";
  throw new StockageIndisponible("variables absentes");
}

/** Clé des liens signés (bon de commande) : dérivée du secret du script, présent dès que les commandes marchent. */
export const cleDesLiens = () => (mode() === "memoire" ? "liens-de-test-en-memoire" : process.env.OFFRES_SCRIPT_SECRET!);

/**
 * Appel au script : POST, puis redirection 302 suivie en GET (fonctionnement normal d'Apps Script). Le secret voyage
 * dans le corps, Apps Script ne lisant pas les en-têtes. Toute réponse inattendue vaut « indisponible ».
 */
async function appelerScript(corps: Record<string, unknown>): Promise<unknown> {
  const reponse = await fetch(process.env.OFFRES_SCRIPT_URL!, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ ...corps, secret: process.env.OFFRES_SCRIPT_SECRET }),
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(DELAI_SCRIPT_MS),
  });
  return reponse.json();
}

async function appeler<T>(schema: z.ZodType<T>, action: string, parametres: Record<string, unknown> = {}): Promise<T> {
  const corps = { ...parametres, action };
  const choisi = mode();
  let recu: unknown;
  try {
    if (choisi === "memoire") recu = await appelerMemoire(corps, DELAI_SCRIPT_MS);
    else recu = await appelerScript(corps);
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

export const stockage = {
  /** Un identifiant vide n'est pas cherché (réponse null). */
  async lireOffre(idOffre: string, codeMagasin: string): Promise<LectureOffre> {
    const { offre, magasin } = await appeler(lectureSchema, "lireOffre", { idOffre, codeMagasin });
    return { offre, magasin };
  },
  async creerCommande(donnees: DonneesCommande): Promise<ResultatCommande> {
    const reponse = await appeler(commandeSchema, "creerCommande", { donnees });
    return reponse.ok ? { ok: true, ...reponse.commande } : reponse;
  },
  /** `gestion` : ouvre aussi une photo qui vient d'être envoyée, avant l'enregistrement du produit. */
  async lirePhoto(idPhoto: string, gestion = false): Promise<Photo | null> {
    const reponse = await appeler(photoSchema, "lirePhoto", { idPhoto, gestion });
    return reponse.ok ? { type: reponse.type, octets: Uint8Array.from(Buffer.from(reponse.base64, "base64")) } : null;
  },

  lireGestion: (): Promise<{ produits: ProduitGestion[]; illisibles: number; aTraiter: number }> => appeler(gestionSchema, "lireGestion"),
  enregistrerProduit: (donnees: ProduitSaisi & { nouveau: boolean }): Promise<Fait | Refus> =>
    appeler(faitSchema, "enregistrerProduit", { donnees }),
  archiverProduit: (id: string, archive: boolean): Promise<Fait | Refus> => appeler(faitSchema, "archiverProduit", { id, archive }),
  cocherProduits: (ids: string[], selectionne: boolean): Promise<Fait | Refus> =>
    appeler(faitSchema, "cocherProduits", { ids, selectionne }),
  enregistrerPhoto: (jpeg: Buffer): Promise<(Fait & { id: string }) | Refus> =>
    appeler(avec({ id: texte }), "enregistrerPhoto", { type: "image/jpeg", base64: jpeg.toString("base64") }),

  async lireOffreGestion(idOffre: string): Promise<OffreGestion | null> {
    const reponse = await appeler(offreGestionSchema, "lireOffreGestion", { idOffre });
    return reponse.ok ? reponse.offre : null;
  },
  creerOffre: (): Promise<(Fait & { id: string }) | Refus> => appeler(avec({ id: texte }), "creerOffre"),
  enregistrerTextes: (idOffre: string, objet: string, introduction: string): Promise<Fait | Refus> =>
    appeler(faitSchema, "enregistrerTextes", { idOffre, objet, introduction }),
  changerStatutOffre: (idOffre: string, de: StatutOffre, vers: StatutOffre): Promise<Fait | Refus> =>
    appeler(faitSchema, "changerStatutOffre", { idOffre, de, vers }),

  lireCommandes: (): Promise<{ commandes: ResumeCommande[]; aTraiter: number }> => appeler(commandesSchema, "lireCommandes"),
  async lireCommande(numero: string): Promise<CommandeComplete | null> {
    const reponse = await appeler(commandeCompleteSchema, "lireCommande", { numero });
    return reponse.ok ? reponse.commande : null;
  },
  changerStatutCommande: (numero: string, de: StatutCommande, vers: StatutCommande): Promise<Fait | Refus> =>
    appeler(faitSchema, "changerStatutCommande", { numero, de, vers }),

  envoyerMailsCommande: (donnees: { numero: string; mails: MailCommande[]; pdf?: PieceJointe; forcer?: boolean }) =>
    appeler(avec({ mailMagasin: etatMail, mailBsa: etatMail }), "envoyerMailsCommande", { donnees }),
  envoyerMailTest: (donnees: {
    objet: string;
    html: string;
    texte: string;
    pdf: PieceJointe;
    images: { cid: string; type: string; base64: string }[];
  }): Promise<Fait | Refus> => appeler(faitSchema, "envoyerMailTest", { donnees }),

  async compterEssai(cle: string): Promise<boolean> {
    return (await appeler(z.object({ ok: z.literal(true), bloque: z.boolean() }), "compterEssai", { cle })).bloque;
  },
  effacerEssais: (cle: string) => appeler(z.object({ ok: z.literal(true) }), "effacerEssais", { cle }),
};

export const etiquetteOffre = (idOffre: string) => `offre-${idOffre}`;

/** Offre seule (aucune donnée de magasin), gardée 60 secondes au plus côté serveur. Une erreur n'est jamais gardée. */
export async function lireOffreEnCache(idOffre: string): Promise<Offre | null> {
  "use cache";
  cacheLife({ stale: 30, revalidate: 30, expire: 60 });
  cacheTag(etiquetteOffre(idOffre));
  return (await stockage.lireOffre(idOffre, "")).offre;
}

/** Magasin : toujours lu en direct, jamais gardé. */
export async function lireMagasin(codeMagasin: string): Promise<Magasin | null> {
  return (await stockage.lireOffre("", codeMagasin)).magasin;
}
