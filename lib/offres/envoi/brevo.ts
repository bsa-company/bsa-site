import "server-only";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";
import { memoireLocale } from "../stockage-memoire";
import { mode as modeStockage } from "../stockage";

/**
 * Tout ce que l'outil demande à Brevo, et rien d'autre. La clé a trois droits : campagnes, contacts, compte en lecture.
 *
 * - `OFFRES_BREVO=memoire`, prioritaire et refusé sur Vercel : un faux Brevo (tests/offres/faux-brevo.mjs). À poser avec
 *   OFFRES_STOCKAGE=memoire pour TOUS les tests ; l'un sans l'autre est refusé, jamais de mélange avec un vrai compte.
 * - Le vrai Brevo ne s'utilise que sur Vercel. Sur l'ordinateur, il faut le demander : `OFFRES_BREVO=reel`.
 *
 * L'outil ne touche qu'à SES objets : nom qui commence par le préfixe ET identifiant noté dans le Sheet, revérifiés juste
 * avant chaque écriture. Il ne supprime rien, n'envoie jamais `emailBlacklisted` (il ne réabonne donc personne) et n'écrit
 * qu'un attribut : CODE_OFFRES.
 *
 * Limites officielles (developers.brevo.com/docs/api-limits, 23 décembre 2026) : contacts, 10 demandes par seconde ; campagnes
 * et compte, 100 demandes par HEURE.
 */
export const PREFIXE = "[Outil offres]";
export const ATTRIBUT_CODE = "CODE_OFFRES";
export const EXPEDITEUR = { name: "Raphael Ayache - BSA Company", email: "raphael@magasins.bsa-company.com" };
export const REPONDRE_A = "raphael@bsa-company.com";

type Genre = "config" | "acces" | "limite" | "panne" | "refus" | "introuvable" | "illisible" | "etranger";
export class ErreurBrevo extends Error {
  genre: Genre;
  constructor(genre: Genre, message: string) {
    super(message);
    this.genre = genre;
  }
}
type Reponse = { statut: number; corps: unknown; attente?: number };
type Appel = (methode: string, chemin: string, corps?: unknown) => Promise<Reponse>;

const DELAI_MS = 20_000;
/** Attente totale acceptée quand Brevo demande de ralentir. */
const PATIENCE_MS = 45_000;
const globale = globalThis as typeof globalThis & { __offresBrevo?: Promise<{ appeler: Appel }> };

export function mode(): "memoire" | "reel" {
  const voulu = process.env.OFFRES_BREVO;
  const memoire = modeStockage() === "memoire";
  if (voulu === "memoire") {
    if (!memoire || process.env.VERCEL || (process.env.NODE_ENV === "production" && !memoireLocale())) throw new ErreurBrevo("config", "OFFRES_BREVO refusé");
    return "memoire";
  }
  if (memoire || (voulu && voulu !== "reel") || (!voulu && !process.env.VERCEL)) throw new ErreurBrevo("config", "OFFRES_BREVO refusé");
  if (!process.env.BREVO_API_KEY) throw new ErreurBrevo("config", "La clé Brevo est absente.");
  return "reel";
}

async function parReseau(base: string, cle: string, methode: string, chemin: string, corps?: unknown): Promise<Reponse> {
  const reponse = await fetch(base + chemin, {
    method: methode,
    headers: { accept: "application/json", "api-key": cle, ...(corps !== undefined && { "content-type": "application/json" }) },
    body: corps === undefined ? undefined : JSON.stringify(corps),
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(DELAI_MS),
  });
  const texte = await reponse.text();
  let lu: unknown = null;
  try {
    lu = texte ? JSON.parse(texte) : null;
  } catch {
    if (reponse.ok) throw new ErreurBrevo("illisible", "Réponse de Brevo illisible.");
  }
  const attente = Number(reponse.headers.get("x-sib-ratelimit-reset") ?? reponse.headers.get("retry-after"));
  return { statut: reponse.status, corps: lu, attente: Number.isFinite(attente) && attente > 0 ? attente : undefined };
}

async function transport(): Promise<Appel> {
  if (mode() === "reel") {
    const cle = process.env.BREVO_API_KEY!;
    return (methode, chemin, corps) => parReseau("https://api.brevo.com/v3", cle, methode, chemin, corps);
  }
  const url = process.env.OFFRES_MEMOIRE_URL;
  if (url) {
    if (!memoireLocale()) throw new ErreurBrevo("config", "OFFRES_MEMOIRE_URL : localhost seulement");
    return (methode, chemin, corps) => parReseau(new URL("/brevo/v3", url).href, "cle-de-test", methode, chemin, corps);
  }
  globale.__offresBrevo ??= (async () => {
    const fichier = path.join(/* turbopackIgnore: true */ process.cwd(), "tests/offres/faux-brevo.mjs");
    return (await import(/* turbopackIgnore: true */ pathToFileURL(fichier).href)).creerBrevo({ demonstration: true });
  })();
  return (await globale.__offresBrevo).appeler;
}

/** Le faux Brevo n'a pas besoin de répit. */
export const attendre = (ms: number) => new Promise((suite) => setTimeout(suite, process.env.OFFRES_BREVO === "memoire" ? 0 : ms));
const messageDe = (corps: unknown) => String((corps as { message?: unknown } | null)?.message ?? "").slice(0, 200);

/**
 * Un appel. Trop de demandes (429) : la demande n'a pas été traitée, elle est refaite après l'attente indiquée. Une panne ne
 * fait refaire que ce qui peut l'être sans risque (`sur`) : jamais une création.
 */
async function appeler<T>(schema: z.ZodType<T>, methode: "GET" | "POST" | "PUT", chemin: string, corps?: unknown, sur = methode === "GET"): Promise<T> {
  const appel = await transport();
  const debut = Date.now();
  for (let essai = 1; ; essai++) {
    let reponse: Reponse | null = null;
    try {
      reponse = await appel(methode, chemin, corps);
    } catch (erreur) {
      if (erreur instanceof ErreurBrevo) throw erreur;
    }
    if (reponse && reponse.statut < 300) {
      const lu = schema.safeParse(reponse.corps);
      if (lu.success) return lu.data;
      // Jamais le contenu dans les journaux : il peut contenir des adresses.
      throw new ErreurBrevo("illisible", `Réponse de Brevo inattendue (${methode} ${chemin.split("?")[0].replace(/[^/]*@[^/]*/g, "…")}).`);
    }
    const { statut = 0 } = reponse ?? {};
    const limite = statut === 429;
    if (limite || ((statut === 0 || statut >= 500) && sur)) {
      const pause = Math.max(limite ? (reponse?.attente ?? 0) * 1000 : 0, Math.min(8000, 400 * 2 ** essai));
      if (essai < 6 && Date.now() - debut + pause < PATIENCE_MS) {
        await attendre(pause);
        continue;
      }
    }
    if (limite) throw new ErreurBrevo("limite", "Brevo demande de ralentir.");
    if (statut === 0 || statut >= 500) throw new ErreurBrevo("panne", "Brevo ne répond pas.");
    const detail = messageDe(reponse?.corps);
    if (statut === 401 || statut === 403) {
      throw new ErreurBrevo("acces", /\bip\b/i.test(detail) ? "Brevo refuse l'adresse IP du site." : "Brevo refuse la clé (absente, expirée ou sans les droits).");
    }
    if (statut === 404) throw new ErreurBrevo("introuvable", "Objet absent de Brevo.");
    throw new ErreurBrevo("refus", `Brevo a refusé la demande${detail ? ` : ${detail.replace(/[^\s]*@[^\s]*/g, "…")}` : ""}.`);
  }
}

/* ---------- Schémas ---------- */

const entier = z.number().int();
const rien = z.unknown().transform(() => undefined);
const cree = z.object({ id: entier });
const contactSchema = z.object({
  id: entier,
  email: z.string().nullish(),
  emailBlacklisted: z.boolean(),
  listIds: z.array(entier).nullish(),
  attributes: z.record(z.string(), z.unknown()).nullish(),
});
export type ContactBrevo = { id: string; email: string; bloque: boolean; listes: number[]; attributs: Record<string, string> };
const lireContact = (c: z.infer<typeof contactSchema>): ContactBrevo => ({
  id: String(c.id),
  email: (c.email ?? "").trim().toLowerCase(),
  bloque: c.emailBlacklisted,
  listes: c.listIds ?? [],
  attributs: Object.fromEntries(Object.entries(c.attributes ?? {}).map(([nom, v]) => [nom.toUpperCase(), v === null || v === undefined ? "" : String(v).trim()])),
});
/** Absent, nul, négatif ou en texte : illisible, jamais « zéro ». */
const compte = entier.nonnegative();
const statistiques = z.object({ sent: compte, delivered: compte, hardBounces: compte, complaints: compte, unsubscriptions: compte, uniqueClicks: compte });
const campagneSchema = z.object({
  id: entier,
  name: z.string(),
  status: z.string(),
  scheduledAt: z.string().nullish(),
  subject: z.string().nullish(),
  replyTo: z.string().nullish(),
  sender: z.object({ email: z.string().nullish(), name: z.string().nullish() }).nullish(),
  attachmentFile: z.string().nullish(),
  attachmentUrl: z.string().nullish(),
  htmlContent: z.string().nullish(),
  createdAt: z.string().nullish(),
  recipients: z
    .object({ lists: z.array(entier).nullish(), segments: z.array(entier).nullish(), exclusionLists: z.array(entier).nullish(), excludedSegments: z.array(entier).nullish() })
    .nullish(),
  statistics: z.object({ globalStats: z.unknown() }).nullish(),
});
export type StatutCampagne = "draft" | "queued" | "sent" | "archive" | "suspended" | "inprocess" | "inreview" | "cancelling" | "cancelled" | "autre";
const STATUTS: StatutCampagne[] = ["draft", "queued", "sent", "archive", "suspended", "inprocess", "inreview", "cancelling", "cancelled"];
export type Campagne = Omit<z.infer<typeof campagneSchema>, "id" | "status" | "statistics"> & {
  id: string;
  statut: StatutCampagne;
  stats: z.infer<typeof statistiques> | null;
};
const lireCampagne = ({ id, status, statistics, ...reste }: z.infer<typeof campagneSchema>): Campagne => {
  const stats = statistiques.safeParse(statistics?.globalStats);
  // La documentation écrit « in_process » dans les réponses et « inProcess » dans les filtres.
  const statut = status.replace(/_/g, "").toLowerCase() as StatutCampagne;
  return { ...reste, id: String(id), statut: STATUTS.includes(statut) ? statut : "autre", stats: stats.success ? stats.data : null };
};

/* ---------- Compte ---------- */

/** Mails que le compte peut encore envoyer. */
export async function creditsRestants(): Promise<number> {
  const { plan } = await appeler(
    z.object({ plan: z.array(z.object({ type: z.string(), credits: z.number(), creditsType: z.string().nullish() })) }), "GET", "/account",
  );
  const mails = plan.filter((p) => p.type !== "sms" && (p.creditsType ?? "sendLimit") === "sendLimit");
  if (!mails.length || mails.some((p) => !Number.isFinite(p.credits))) throw new ErreurBrevo("illisible", "Crédits Brevo illisibles.");
  return mails.reduce((total, p) => total + Math.max(0, p.credits), 0);
}

/* ---------- Contacts ---------- */

export async function attributs(): Promise<{ nom: string; type: string }[]> {
  const { attributes } = await appeler(
    z.object({ attributes: z.array(z.object({ name: z.string(), category: z.string(), type: z.string().nullish() })) }), "GET", "/contacts/attributes",
  );
  return attributes.filter((a) => a.category === "normal").map((a) => ({ nom: a.name, type: a.type ?? "" }));
}
export const creerAttributCode = () => appeler(rien, "POST", `/contacts/attributes/normal/${ATTRIBUT_CODE}`, { type: "text" });

export const CONTACTS_PAR_PAGE = 500;
export async function contactsDeLaListe(liste: number, debut: number): Promise<{ total: number; contacts: ContactBrevo[] }> {
  const page = await appeler(
    z.object({ contacts: z.array(contactSchema), count: entier.nonnegative() }), "GET",
    `/contacts/lists/${liste}/contacts?limit=${CONTACTS_PAR_PAGE}&offset=${debut}&sort=asc`,
  );
  return { total: page.count, contacts: page.contacts.map(lireContact) };
}
export async function contactParEmail(email: string): Promise<ContactBrevo | null> {
  try {
    return lireContact(await appeler(contactSchema, "GET", `/contacts/${encodeURIComponent(email)}?identifierType=email_id`));
  } catch (erreur) {
    if (erreur instanceof ErreurBrevo && erreur.genre === "introuvable") return null;
    throw erreur;
  }
}

const PAR_LOT_DE_CODES = 100;
/** Écrit SEULEMENT l'attribut CODE_OFFRES. Refaire la même écriture ne change rien. Rend les contacts refusés. */
export async function ecrireCodes(codes: [idBrevo: string, code: string][]): Promise<{ ecrits: string[]; refuses: string[] }> {
  const ecrits: string[] = [];
  const refuses: string[] = [];
  for (let i = 0; i < codes.length; i += PAR_LOT_DE_CODES) {
    const lot = codes.slice(i, i + PAR_LOT_DE_CODES);
    try {
      await appeler(rien, "POST", "/contacts/batch", { contacts: lot.map(([id, code]) => ({ id: Number(id), attributes: { [ATTRIBUT_CODE]: code } })) }, true);
      ecrits.push(...lot.map(([id]) => id));
    } catch (erreur) {
      if (!(erreur instanceof ErreurBrevo) || !["refus", "introuvable"].includes(erreur.genre)) throw erreur;
      // Un contact du lot pose problème (supprimé entre-temps) : un par un, sans dépasser 10 demandes par seconde.
      for (const [id, code] of lot) {
        try {
          await appeler(rien, "PUT", `/contacts/${id}?identifierType=contact_id`, { attributes: { [ATTRIBUT_CODE]: code } }, true);
          ecrits.push(id);
        } catch (seul) {
          if (!(seul instanceof ErreurBrevo) || !["refus", "introuvable"].includes(seul.genre)) throw seul;
          refuses.push(id);
        }
        await attendre(110);
      }
    }
  }
  return { ecrits, refuses };
}

/* ---------- Listes de l'outil ---------- */

const pages = async <T>(lire: (debut: number) => Promise<{ total: number; elements: T[] }>, garder: (e: T) => boolean): Promise<T[]> => {
  const trouves: T[] = [];
  for (let debut = 0; ; ) {
    const { total, elements } = await lire(debut);
    trouves.push(...elements.filter(garder));
    debut += elements.length;
    if (!elements.length || debut >= total) return trouves;
  }
};
const nommes = z.array(z.object({ id: entier, name: z.string() })).nullish().transform((liste) => liste ?? []);
const TOTAL = entier.nullish().transform((n) => n ?? 0);

/** Dossier « [Outil offres] » : retrouvé par son nom exact, sinon créé. */
export async function dossier(): Promise<number> {
  const connus = await pages(async (debut) => {
    const page = await appeler(z.object({ count: TOTAL, folders: nommes }), "GET", `/contacts/folders?limit=50&offset=${debut}&sort=desc`);
    return { total: page.count, elements: page.folders };
  }, (d) => d.name === PREFIXE);
  return connus[0]?.id ?? (await appeler(cree, "POST", "/contacts/folders", { name: PREFIXE })).id;
}
/** Listes de ce nom exact dans le dossier de l'outil. */
export const listesDuNom = async (idDossier: number, nom: string): Promise<number[]> =>
  (
    await pages(async (debut) => {
      const page = await appeler(z.object({ count: TOTAL, lists: nommes }), "GET", `/contacts/folders/${idDossier}/lists?limit=50&offset=${debut}&sort=desc`);
      return { total: page.count, elements: page.lists };
    }, (l) => l.name === nom)
  ).map((l) => l.id);
export async function creerListe(idDossier: number, nom: string): Promise<number> {
  exigerPrefixe(nom);
  return (await appeler(cree, "POST", "/contacts/lists", { name: nom, folderId: idDossier })).id;
}
export const lireListe = (id: number) => appeler(z.object({ id: entier, name: z.string(), uniqueSubscribers: entier.nullish(), totalSubscribers: entier.nullish() }), "GET", `/contacts/lists/${id}`);

const PAR_AJOUT = 150;
async function changerListe(liste: Notre, sens: "add" | "remove", ids: string[]): Promise<void> {
  if (!ids.length) return;
  exigerMemeNom(liste, (await lireListe(Number(liste.id))).name);
  for (let i = 0; i < ids.length; i += PAR_AJOUT) {
    try {
      await appeler(rien, "POST", `/contacts/lists/${liste.id}/contacts/${sens}`, { ids: ids.slice(i, i + PAR_AJOUT).map(Number) }, true);
    } catch (erreur) {
      // Déjà dans la liste, ou contact disparu : la relecture de la liste tranche, pas cette réponse.
      if (!(erreur instanceof ErreurBrevo) || erreur.genre !== "refus") throw erreur;
    }
  }
}
export const ajouterALaListe = (liste: Notre, ids: string[]) => changerListe(liste, "add", ids);
export const retirerDeLaListe = (liste: Notre, ids: string[]) => changerListe(liste, "remove", ids);

/* ---------- Campagnes ---------- */

/** Objet créé par l'outil : identifiant noté dans le Sheet, et nom attendu. */
export type Notre = { id: string; nom: string };
function exigerPrefixe(nom: string) {
  if (!nom.startsWith(`${PREFIXE} `)) throw new ErreurBrevo("etranger", "Cet objet Brevo n'a pas été créé par l'outil.");
}
function exigerMemeNom(notre: Notre, nom: string) {
  exigerPrefixe(notre.nom);
  if (nom !== notre.nom || !/^\d+$/.test(notre.id)) throw new ErreurBrevo("etranger", "Cet objet Brevo n'a pas été créé par l'outil, ou il a été renommé.");
}

export async function lireCampagneParId(id: string, { stats = false, html = false } = {}): Promise<Campagne> {
  const lue = lireCampagne(await appeler(campagneSchema, "GET", `/emailCampaigns/${id}?excludeHtmlContent=${!html}${stats ? "&statistics=globalStats" : ""}`));
  if (lue.id !== id) throw new ErreurBrevo("illisible", "Brevo a rendu une autre campagne.");
  return lue;
}
const lireCampagnes = (filtre: string, garder: (c: Campagne) => boolean, assez: (c: Campagne) => boolean = () => false) => {
  let fini = false;
  return pages(async (debut) => {
    if (fini) return { total: 0, elements: [] };
    const page = await appeler(
      z.object({ count: TOTAL, campaigns: z.array(campagneSchema).nullish().transform((c) => c ?? []) }), "GET",
      `/emailCampaigns?limit=50&offset=${debut}&sort=desc&excludeHtmlContent=true${filtre}`,
    );
    const campagnes = page.campaigns.map(lireCampagne);
    fini = campagnes.some(assez);
    return { total: fini ? 0 : page.count, elements: campagnes };
  }, garder);
};
/** Campagnes de ce nom exact, parmi celles créées depuis `depuis`. */
export const campagnesDuNom = (nom: string, depuis: Date) =>
  lireCampagnes("", (c) => c.name === nom, (c) => Boolean(c.createdAt) && Date.parse(c.createdAt!) < depuis.getTime() - 3_600_000);

/** Campagnes du compte qui partent ou sont parties ce jour-là (de `debut` à maintenant). */
export async function campagnesDuJour(debut: Date, maintenant: Date, estDuJour: (instant: Date) => boolean): Promise<Campagne[]> {
  const parties = await lireCampagnes(
    `&status=sent&statistics=globalStats&startDate=${encodeURIComponent(debut.toISOString())}&endDate=${encodeURIComponent(maintenant.toISOString())}`, () => true,
  );
  const prevues = await lireCampagnes("&status=queued", (c) => !c.scheduledAt || estDuJour(new Date(c.scheduledAt)));
  const enCours = [...(await lireCampagnes("&status=inProcess", () => true)), ...(await lireCampagnes("&status=inReview", () => true))];
  return [...parties, ...prevues, ...enCours];
}

export async function creerCampagne(c: { nom: string; objet: string; html: string; liste: string; pieceJointe: string }): Promise<string> {
  exigerPrefixe(c.nom);
  const { id } = await appeler(cree, "POST", "/emailCampaigns", {
    name: c.nom, subject: c.objet, sender: EXPEDITEUR, replyTo: REPONDRE_A, htmlContent: c.html, attachmentUrl: c.pieceJointe,
    recipients: { listIds: [Number(c.liste)] }, inlineImageActivation: false, mirrorActive: false,
  });
  return String(id);
}
/** Vérifie que la campagne est bien la nôtre, puis agit. */
async function surNotre(notre: Notre, action: (connue: Campagne) => Promise<unknown>) {
  const connue = await lireCampagneParId(notre.id);
  exigerMemeNom(notre, connue.name);
  await action(connue);
}
export const programmer = (notre: Notre, quand: Date) =>
  surNotre(notre, () => appeler(rien, "PUT", `/emailCampaigns/${notre.id}`, { scheduledAt: quand.toISOString() }, true));
const changerStatut = (notre: Notre, status: "suspended" | "draft") =>
  surNotre(notre, () => appeler(rien, "PUT", `/emailCampaigns/${notre.id}/status`, { status }, true));
export const suspendre = (notre: Notre) => changerStatut(notre, "suspended");
export const remettreEnBrouillon = (notre: Notre) => changerStatut(notre, "draft");
