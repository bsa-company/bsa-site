import "server-only";
import { z } from "zod";
import { DELAI_PAR_DEFAUT, MODES_PAIEMENT, TAUX_TVA } from "./calcul";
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
 * Appels au script de la machine à offres. Les pages et les routes passent par donnees.ts, qui y ajoute le cache. Tout passe par le script apps-script/offres/Code.gs :
 * - `OFFRES_STOCKAGE=memoire`, prioritaire sur tout le reste et toujours refusé sur Vercel : le script s'exécute en
 *   mémoire sur de faux services Google (stockage-memoire.ts). À poser pour TOUS les tests : `.env.local` désigne le vrai
 *   Sheet. Un build de production lancé sur l'ordinateur (mesures, tests) l'accepte avec OFFRES_MEMOIRE_URL sur localhost ;
 * - sinon OFFRES_SCRIPT_URL et OFFRES_SCRIPT_SECRET : le vrai script du compte contact@ ;
 * - sans rien : mémoire en développement, `StockageIndisponible` en production.
 * L'adresse du script et le secret ne quittent jamais le serveur.
 */
export type LectureOffre = { offre: Offre | null; magasin: Magasin | null };
export type ResultatCommande =
  | {
      ok: true;
      /** Complète, sauf avec un script d'avant (réponse courte). */
      commande: CommandeComplete | { numero: string; type: TypeCommande; lignes: LigneCommande[]; mailMagasin: EtatMail; mailBsa: EtatMail };
    }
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
/** Actions qui lisent ou écrivent les 21 000 magasins. */
const DELAI_LONG_MS = 90_000;

const tva = z.union(TAUX_TVA.map((taux) => z.literal(taux)));
const paiement = z.enum(MODES_PAIEMENT);
const entier = z.number().int();
// Absent tant que l'ancienne version du script est en ligne.
const delai = {
  livraisonMin: entier.positive().default(DELAI_PAR_DEFAUT.livraisonMin),
  livraisonMax: entier.positive().default(DELAI_PAR_DEFAUT.livraisonMax),
};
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
  ...delai,
  prixConseille: entier.positive().nullable(),
  photo: z.string().nullable(),
  // Absent tant que l'ancienne version du script est en ligne.
  supplements: z.array(z.object({ photo: z.string(), legende: z.string() })).max(2).default([]),
  ficheTechnique: z.string().nullable().default(null),
});
const texte = z.string();
const lectureSchema = z.object({
  ok: z.literal(true),
  offre: z.object({ id: texte, titre: texte, statut: z.enum(["Ouverte", "Fermée"]), produits: z.array(produitSchema) }).nullable(),
  magasin: z
    .object({
      enseigne: texte, magasin: texte, societe: texte, siret: texte, contact: texte, portable: texte.default(""), telephone: texte, email: texte,
      adresse: texte, codePostal: texte, ville: texte,
    })
    .nullable(),
});
const typeCommande = z.enum(TYPES_COMMANDE);
const etatMail = z.enum(["", "Envoyé", "Échec"]).catch("");
const lignesSchema = z
  .array(
    z.object({
      id: texte, nom: texte, piecesParCarton: entier.positive(), prixPiece: entier.positive(), tva, paiement, ...delai,
      cartons: entier.positive(),
    }),
  )
  .min(1);
const photoSchema = z.union([
  z.object({ ok: z.literal(true), type: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]), base64: texte }),
  z.object({ ok: z.literal(false), erreur: z.literal("photo") }),
]);
const ficheSchema = z.union([
  z.object({ ok: z.literal(true), type: z.literal("application/pdf"), base64: texte }),
  z.object({ ok: z.literal(false), erreur: z.literal("fiche") }),
]);

const refusSchema = z.object({
  ok: z.literal(false),
  erreur: z.enum([
    "invalide", "produit_inconnu", "offre_inconnue", "commande_inconnue", "statut_change", "vide", "photo", "fiche", "mail",
    "occupe", "offre_changee", "demo", "envoi_en_cours", "destinataires", "arrete",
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
const offreGestion = z.object({
  id: texte, titre: texte, statut: z.enum(["Brouillon", "Ouverte", "Fermée"]), objet: texte, introduction: texte,
  produits: z.array(produitSchema),
});
const offreGestionSchema = avec({ offre: offreGestion });
const resume = {
  numero: texte, date: texte.nullable(), magasin: texte, ville: texte, cartons: entier, totalHt: entier,
  statut: z.enum(STATUTS_COMMANDE), type: typeCommande,
};
const complete = z.object({
  ...resume, confirmeeLe: texte.nullable(), demo: z.boolean(), mailMagasin: etatMail, mailBsa: etatMail, lignes: lignesSchema,
  coordonnees: z.object({
    magasin: texte, societe: texte, siret: texte, contact: texte, portable: texte.default(""), telephone: texte, email: texte, adresse: texte, codePostal: texte,
    ville: texte, facturationAdresse: texte, facturationCodePostal: texte, facturationVille: texte, observations: texte,
  }),
});
const commandesSchema = z.object({
  ok: z.literal(true),
  commandes: z.array(z.object(resume)),
  aTraiter: entier,
  // Détail des plus récentes. Absent d'un script d'avant ; une commande illisible n'empêche jamais la liste.
  completes: z.array(complete.nullable().catch(null)).default([]).transform((toutes) => toutes.filter((c) => c !== null)),
});
const commandeCompleteSchema = avec({ commande: complete });
const etapeLot = z.enum(["Préparé", "Liste demandée", "Liste prête", "Campagne demandée", "Brouillon prêt", "Programmation", "Programmé"]);
const chiffre = entier.nullable();
const lotSchema = z.object({
  lot: entier, jour: texte, etape: etapeLot, prevus: entier, liste: texte, campagne: texte, heure: texte, enseignes: z.record(texte, entier),
  controle: texte, detail: texte, statsLe: texte.nullable(), envoyes: chiffre, arrives: chiffre, rejets: chiffre, plaintes: chiffre,
  desinscrits: chiffre, clics: chiffre,
});
const envoiSchema = z.object({
  idOffre: texte, mode: z.enum(["Réel", "Essai"]), statut: z.enum(["En préparation", "En cours", "Terminé", "Arrêté"]), creeLe: texte.nullable(),
  premierJour: texte, parJour: entier, total: entier, objet: texte, raison: texte, offre: texte, lots: z.array(lotSchema),
  /** [enseigne, commandes, montant HT, confirmées, montant HT confirmé] */
  commandes: z.array(z.tuple([texte, entier, entier, entier, entier])),
});
export type Lot = z.infer<typeof lotSchema>;
export type EtapeLot = z.infer<typeof etapeLot>;
export type Envoi = z.infer<typeof envoiSchema>;
const ligneMagasin = z
  .tuple([texte, texte, texte, texte, texte, texte, texte, texte, texte, entier, z.number()])
  .rest(texte)
  .transform(([enseigne, magasin, societe, ville, codePostal, email, statut, jourEnvoi, etat, pret, dernierEnvoi, code]) => ({
    enseigne, magasin, societe, ville, codePostal, email, statut, jourEnvoi, etat, pret: pret === 1, dernierEnvoi, code: code ?? "",
  }));
/** Contact Brevo à reporter dans l'onglet Magasins. */
export type ContactAReporter = {
  idBrevo: string; email: string; enseigne: string; magasin: string; ville: string; codePostal: string; societe: string; contact: string;
  statut: string; jourEnvoi: string; bloque: boolean; code: string;
};
type Vue = { id: string; objet: string; introduction: string; produits: ProduitOffre[] };

const commandeSchema = z.union([
  z.object({
    ok: z.literal(true),
    commande: z.union([
      complete,
      z.object({
        numero: z.string().min(1),
        type: typeCommande.default("En ligne"),
        mailMagasin: etatMail.default(""),
        mailBsa: etatMail.default(""),
        lignes: lignesSchema,
      }),
    ]),
  }),
  z.object({ ok: z.literal(false), erreur: z.literal("montants"), produits: z.array(produitSchema) }),
  z.object({ ok: z.literal(false), erreur: z.enum(["invalide", "offre_fermee", "offre_inconnue", "magasin_inconnu"]) }),
]);

export function mode(): "memoire" | "script" {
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
async function appelerScript(corps: Record<string, unknown>, delai: number): Promise<unknown> {
  const reponse = await fetch(process.env.OFFRES_SCRIPT_URL!, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ ...corps, secret: process.env.OFFRES_SCRIPT_SECRET }),
    redirect: "follow",
    cache: "no-store",
    signal: AbortSignal.timeout(delai),
  });
  return reponse.json();
}

async function appeler<T>(schema: z.ZodType<T>, action: string, parametres: Record<string, unknown> = {}, delai = DELAI_SCRIPT_MS): Promise<T> {
  const corps = { ...parametres, action };
  const choisi = mode();
  let recu: unknown;
  try {
    if (choisi === "memoire") recu = await appelerMemoire(corps, delai);
    else recu = await appelerScript(corps, delai);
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
    return appeler(commandeSchema, "creerCommande", { donnees });
  },
  /** `gestion` : ouvre aussi une photo qui vient d'être envoyée, avant l'enregistrement du produit. */
  async lirePhoto(idPhoto: string, gestion = false): Promise<Photo | null> {
    const reponse = await appeler(photoSchema, "lirePhoto", { idPhoto, gestion });
    return reponse.ok ? { type: reponse.type, octets: Uint8Array.from(Buffer.from(reponse.base64, "base64")) } : null;
  },
  /** PDF de la fiche technique. Mêmes règles que lirePhoto. */
  async lireFicheTechnique(idFiche: string, gestion = false): Promise<Buffer | null> {
    const reponse = await appeler(ficheSchema, "lireFicheTechnique", { idFiche, gestion });
    return reponse.ok ? Buffer.from(reponse.base64, "base64") : null;
  },

  lireGestion: (): Promise<{ produits: ProduitGestion[]; illisibles: number; aTraiter: number }> => appeler(gestionSchema, "lireGestion"),
  enregistrerProduit: (donnees: ProduitSaisi & { nouveau: boolean }): Promise<Fait | Refus> =>
    appeler(faitSchema, "enregistrerProduit", { donnees }),
  archiverProduit: (id: string, archive: boolean): Promise<Fait | Refus> => appeler(faitSchema, "archiverProduit", { id, archive }),
  cocherProduits: (ids: string[], selectionne: boolean): Promise<Fait | Refus> =>
    appeler(faitSchema, "cocherProduits", { ids, selectionne }),
  enregistrerPhoto: (jpeg: Buffer): Promise<(Fait & { id: string }) | Refus> =>
    appeler(avec({ id: texte }), "enregistrerPhoto", { type: "image/jpeg", base64: jpeg.toString("base64") }),
  enregistrerFicheTechnique: (pdf: Buffer): Promise<(Fait & { id: string }) | Refus> =>
    appeler(avec({ id: texte }), "enregistrerFicheTechnique", { base64: pdf.toString("base64") }),

  async lireOffreGestion(idOffre: string): Promise<OffreGestion | null> {
    const reponse = await appeler(offreGestionSchema, "lireOffreGestion", { idOffre });
    return reponse.ok ? reponse.offre : null;
  },
  /** `offre` : absente avec un script d'avant. */
  creerOffre: (): Promise<(Fait & { id: string; offre?: OffreGestion }) | Refus> =>
    appeler(avec({ id: texte, offre: offreGestion.optional() }), "creerOffre"),
  enregistrerTextes: (idOffre: string, objet: string, introduction: string): Promise<Fait | Refus> =>
    appeler(faitSchema, "enregistrerTextes", { idOffre, objet, introduction }),
  changerStatutOffre: (idOffre: string, de: StatutOffre, vers: StatutOffre): Promise<Fait | Refus> =>
    appeler(faitSchema, "changerStatutOffre", { idOffre, de, vers }),

  lireCommandes: (): Promise<{ commandes: ResumeCommande[]; aTraiter: number; completes: CommandeComplete[] }> => appeler(commandesSchema, "lireCommandes"),
  async lireCommande(numero: string): Promise<CommandeComplete | null> {
    const reponse = await appeler(commandeCompleteSchema, "lireCommande", { numero });
    return reponse.ok ? reponse.commande : null;
  },
  changerStatutCommande: (
    numero: string,
    de: StatutCommande,
    vers: StatutCommande,
  ): Promise<(Fait & { commande?: CommandeComplete }) | Refus> =>
    appeler(avec({ commande: complete.optional() }), "changerStatutCommande", { numero, de, vers }),

  /** `paiements` : ceux que citent les mails. Le script écarte des mails écrits avant un changement de paiement. */
  envoyerMailsCommande: (donnees: { numero: string; paiements: string; mails: MailCommande[]; pdf?: PieceJointe; forcer?: boolean }) =>
    appeler(avec({ mailMagasin: etatMail, mailBsa: etatMail }), "envoyerMailsCommande", { donnees }),
  envoyerMailTest: (donnees: {
    objet: string;
    html: string;
    texte: string;
    pdf: PieceJointe;
    images: { cid: string; type: string; base64: string }[];
  }): Promise<Fait | Refus> => appeler(faitSchema, "envoyerMailTest", { donnees }),

  /* ---------- Magasins et envois ---------- */

  prendreBail: (nom: "envoi" | "synchro", jeton: string, secondes: number): Promise<Fait | Refus> =>
    appeler(faitSchema, "prendreBail", { nom, jeton, secondes }),
  rendreBail: (nom: "envoi" | "synchro", jeton: string): Promise<Fait | Refus> => appeler(faitSchema, "rendreBail", { nom, jeton }),
  async lireReglages(): Promise<Record<string, string>> {
    return (await appeler(z.object({ ok: z.literal(true), reglages: z.record(texte, texte) }), "lireReglages")).reglages;
  },
  ecrireReglage: (cle: string, valeur: string): Promise<Fait | Refus> => appeler(faitSchema, "ecrireReglage", { cle, valeur }),
  /** `codes` : seulement pour préparer un envoi, jamais gardé en cache. */
  async lireMagasins(codes = false) {
    return (await appeler(z.object({ ok: z.literal(true), magasins: z.array(ligneMagasin) }), "lireMagasins", { codes }, DELAI_LONG_MS)).magasins;
  },
  fusionnerMagasins: (donnees: { jeton: string; contacts: ContactAReporter[]; synchro?: string; test?: boolean }) =>
    appeler(avec({ nouveaux: entier, codes: z.array(z.tuple([texte, texte])) }), "fusionnerMagasins", donnees, DELAI_LONG_MS),
  codesAEcrire: (max: number) =>
    appeler(z.object({ ok: z.literal(true), restants: entier, codes: z.array(z.tuple([texte, texte])) }), "codesAEcrire", { max }, DELAI_LONG_MS),
  noterCodes: (donnees: { jeton: string; ecrits: string[]; refuses: string[]; bail?: "envoi" }) =>
    appeler(faitSchema, "noterCodes", donnees, DELAI_LONG_MS),
  terminerSynchro: (donnees: { jeton: string; synchro: string; complet: boolean }) =>
    appeler(avec({ absents: entier }), "terminerSynchro", donnees, DELAI_LONG_MS),

  noterTest: (idOffre: string, empreinte: string): Promise<Fait | Refus> => appeler(faitSchema, "noterTest", { idOffre, empreinte }),
  async lireTest(idOffre: string): Promise<string> {
    const reponse = await appeler(avec({ empreinte: texte }), "lireTest", { idOffre });
    return reponse.ok ? reponse.empreinte : "";
  },
  creerEnvoi: (donnees: {
    jeton: string; idOffre: string; mode: Envoi["mode"]; vue: Vue; total: number; parJour: number; premierJour: string; objet: string; reglages: string;
  }) => appeler(faitSchema, "creerEnvoi", donnees, DELAI_LONG_MS),
  ajouterDestinataires: (donnees: { jeton: string; idOffre: string; debut: number; magasins: [code: string, groupes: string][] }) =>
    appeler(faitSchema, "ajouterDestinataires", donnees, DELAI_LONG_MS),
  validerEnvoi: (donnees: { jeton: string; idOffre: string; vue: Vue }) => appeler(faitSchema, "validerEnvoi", donnees, DELAI_LONG_MS),
  async lireEnvois(): Promise<Envoi[]> {
    return (await appeler(z.object({ ok: z.literal(true), envois: z.array(envoiSchema) }), "lireEnvois")).envois;
  },
  /** `lot` 0 : ceux qui attendent encore. */
  async lireDestinataires(idOffre: string, lot: number) {
    const reponse = await appeler(
      z.object({ ok: z.literal(true), destinataires: z.array(z.tuple([entier, texte, texte, texte, texte])) }),
      "lireDestinataires", { idOffre, lot }, DELAI_LONG_MS,
    );
    return reponse.destinataires.map(([ordre, code, idBrevo, enseigne, groupes]) => ({ ordre, code, idBrevo, enseigne, groupes }));
  },
  creerLot: (donnees: { jeton: string; idOffre: string; jour: string; ordres: number[] }) =>
    appeler(avec({ lot: entier }), "creerLot", donnees, DELAI_LONG_MS),
  noterLot: (donnees: { jeton: string; idOffre: string; lot: number; changements: Partial<Record<"etape" | "jour" | "liste" | "campagne" | "heure" | "enseignes" | "controle" | "detail", string>> & { prevus?: number } }) =>
    appeler(avec({ enCours: z.boolean() }), "noterLot", donnees, DELAI_LONG_MS),
  ecarterDestinataires: (donnees: { jeton: string; idOffre: string; lot: number; codes: string[] }) =>
    appeler(faitSchema, "ecarterDestinataires", donnees, DELAI_LONG_MS),
  noterSuspension: (idOffre: string, lot: number): Promise<Fait | Refus> => appeler(faitSchema, "noterSuspension", { idOffre, lot }),
  changerEnvoi: (donnees: {
    idOffre: string; de: Envoi["statut"]; vers: Envoi["statut"]; raison?: string; lotsVus?: number[]; mail?: { objet: string; html: string; texte: string };
  }) => appeler(avec({ mail: z.boolean().optional() }), "changerEnvoi", donnees),
  noterStats: (idOffre: string, lots: ({ lot: number } & Record<"envoyes" | "arrives" | "rejets" | "plaintes" | "desinscrits" | "clics", number>)[]) =>
    appeler(faitSchema, "noterStats", { idOffre, lots }),

  async compterEssai(cle: string): Promise<boolean> {
    return (await appeler(z.object({ ok: z.literal(true), bloque: z.boolean() }), "compterEssai", { cle })).bloque;
  },
  effacerEssais: (cle: string) => appeler(z.object({ ok: z.literal(true) }), "effacerEssais", { cle }),
};
