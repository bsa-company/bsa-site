import "server-only";
import { randomUUID } from "node:crypto";
import { lireAvecCache, oublier } from "../cache";
import { stockage, type ContactAReporter } from "../stockage";
import {
  ATTRIBUT_CODE, attributs, contactParEmail, contactsDeLaListe, creerAttributCode, ecrireCodes, ErreurBrevo, type ContactBrevo,
} from "./brevo";
import { avancerMessageries, lireDomainesGoogle } from "./messageries";
import {
  compter, groupesDe, NOMS_GROUPES, normaliser, recevable, statutInterdit, TOUS_EN_PAUSE, type Case, type Groupe, type MagasinConnu, type ReglageGroupes,
} from "./regles";

/** Magasins : reprise des contacts Brevo, codes des liens, recherche et réglage des groupes sensibles. */

/** Attributs sans lesquels rien ne se fait. COMPANY (la société), VILLE et CODE_POSTAL sont lus s'ils existent. */
const ATTRIBUTS = ["ENSEIGNE", "MAGASIN", "PRENOM", "NOM", "STATUT", "LOT", "JOUR_ENVOI"];

export function listeDesMagasins(): number {
  const id = Number(process.env.BREVO_LISTE_MAGASINS);
  if (!Number.isInteger(id) || id <= 0) throw new ErreurBrevo("config", "Le numéro de la liste des magasins (BREVO_LISTE_MAGASINS) est absent.");
  return id;
}

/* ---------- Synchronisation, par petites étapes ---------- */

/** État gardé dans le Sheet : une étape coupée se refait, une synchronisation coupée reprend où elle en était. */
export type EtatSynchro = {
  numero: string;
  phase: "lecture" | "codes" | "messageries" | "finie";
  /** Contacts lus dans Brevo, sur `total`. */
  lus: number;
  total: number;
  /** Codes écrits dans Brevo, sur `aEcrire`. */
  ecrits: number;
  aEcrire: number;
  /** Domaines dont la messagerie est vérifiée, sur `domainesTotal`. */
  domaines: number;
  domainesTotal: number;
  /** Liste des adresses Google non mise à jour : panne DNS générale, ou liste trop longue. */
  avis: "" | "panne" | "trop";
  nouveaux: number;
  /** Contacts Brevo sans adresse utilisable. */
  sansAdresse: number;
  absents: number;
  debut: string;
  fin: string;
};
const lireEtat = (texte: string | undefined): EtatSynchro | null => {
  try {
    return texte ? (JSON.parse(texte) as EtatSynchro) : null;
  } catch {
    return null;
  }
};
const EMAIL = /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>".]+$/;
/** Une étape s'arrête d'elle-même : la page affiche la progression entre deux. */
const DUREE_ETAPE_MS = 12_000;

/** Société, ville et code postal vides : le script garde ceux du Sheet. */
function versSheet({ id, email, bloque, attributs: a }: ContactBrevo): ContactAReporter {
  const texte = (nom: string, max = 160) => (a[nom] ?? "").slice(0, max);
  return {
    idBrevo: id, email, bloque, code: texte(ATTRIBUT_CODE), enseigne: texte("ENSEIGNE"), magasin: texte("MAGASIN"), ville: texte("VILLE", 120),
    codePostal: texte("CODE_POSTAL", 10), societe: texte("COMPANY"), contact: [texte("PRENOM", 60), texte("NOM", 60)].filter(Boolean).join(" "),
    statut: texte("STATUT"), jourEnvoi: texte("JOUR_ENVOI", 40),
  };
}

/** Attributs attendus présents, et CODE_OFFRES créé par l'outil (jamais repris s'il existait avant lui). */
async function preparerAttributs(reglages: Record<string, string>) {
  const connus = await attributs();
  const manquants = ATTRIBUTS.filter((nom) => !connus.some((a) => a.nom === nom));
  if (manquants.length) throw new ErreurBrevo("config", `Il manque dans Brevo : ${manquants.join(", ")}. Rien n'a été modifié.`);
  const code = connus.find((a) => a.nom === ATTRIBUT_CODE);
  if (code && !reglages.attributcode) throw new ErreurBrevo("etranger", `L'attribut ${ATTRIBUT_CODE} existe déjà dans Brevo et n'a pas été créé par l'outil.`);
  if (code && code.type !== "text") throw new ErreurBrevo("etranger", `L'attribut ${ATTRIBUT_CODE} de Brevo n'est pas un texte.`);
  if (code) return;
  // Noté avant : si la réponse se perd, l'attribut trouvé ensuite est bien le nôtre.
  await stockage.ecrireReglage("attributcode", "créé par l'outil");
  await creerAttributCode();
}

export type Progres = { ok: true; etat: EtatSynchro } | { ok: false; erreur: "occupe" };
/** Avance la synchronisation d'une étape. Ordre : le Sheet d'abord, Brevo ensuite. */
export async function synchroniser(nouvelle: boolean, dureeMs = DUREE_ETAPE_MS): Promise<Progres> {
  const liste = listeDesMagasins();
  const jeton = randomUUID();
  if (!(await stockage.prendreBail("synchro", jeton, 300)).ok) return { ok: false, erreur: "occupe" };
  const limite = Date.now() + dureeMs;
  try {
    const reglages = await stockage.lireReglages();
    let etat = lireEtat(reglages.synchro);
    if (!etat || (etat.phase === "finie" && nouvelle)) {
      await preparerAttributs(reglages);
      etat = {
        numero: String(Date.now()), phase: "lecture", lus: 0, total: 0, ecrits: 0, aEcrire: 0, domaines: 0, domainesTotal: 0, avis: "",
        nouveaux: 0, sansAdresse: 0, absents: 0,
        debut: new Date().toISOString(), fin: "",
      };
    }
    const noter = (changements: Partial<EtatSynchro>) => {
      etat = { ...etat!, ...changements };
      return stockage.ecrireReglage("synchro", JSON.stringify(etat));
    };
    do {
      if (etat.phase === "lecture") {
        // Deux pages de Brevo par écriture dans le Sheet.
        const recus: ContactBrevo[] = [];
        let total = etat.total;
        for (let i = 0; i < 2 && (i === 0 || etat.lus + recus.length < total); i++) {
          const page = await contactsDeLaListe(liste, etat.lus + recus.length);
          total = page.total;
          recus.push(...page.contacts);
          if (!page.contacts.length) break;
        }
        const bons = recus.filter((c) => EMAIL.test(c.email));
        const nouveaux = bons.length ? await stockage.fusionnerMagasins({ jeton, synchro: etat.numero, contacts: bons.map(versSheet) }) : null;
        if (nouveaux && !nouveaux.ok) throw new Error(nouveaux.erreur);
        const lus = etat.lus + recus.length;
        if (recus.length && lus < total) {
          await noter({ lus, total, nouveaux: etat.nouveaux + (nouveaux?.nouveaux ?? 0), sansAdresse: etat.sansAdresse + recus.length - bons.length });
          continue;
        }
        // Liste vide ou raccourcie en cours de route : personne n'est sorti de la base sur un doute.
        const fin = await stockage.terminerSynchro({ jeton, synchro: etat.numero, complet: lus > 0 && lus === total });
        if (!fin.ok) throw new Error(fin.erreur);
        const { restants } = await stockage.codesAEcrire(1);
        await noter({
          phase: "codes", lus, total, nouveaux: etat.nouveaux + (nouveaux?.nouveaux ?? 0), sansAdresse: etat.sansAdresse + recus.length - bons.length,
          absents: fin.absents, ecrits: 0, aEcrire: restants,
        });
      } else if (etat.phase === "codes") {
        const { codes, restants } = await stockage.codesAEcrire(1000);
        if (codes.length) {
          const fait = await ecrireCodes(codes);
          const note = await stockage.noterCodes({ jeton, ...fait });
          if (!note.ok) throw new Error(note.erreur);
        }
        const reste = restants - codes.length;
        await noter({ ecrits: Math.max(0, etat.aEcrire - reste), ...(reste ? {} : { phase: "messageries" as const, domaines: 0, domainesTotal: 0, avis: "" as const }) });
      } else if (etat.phase === "messageries") {
        const emails = (await stockage.lireMagasins()).map((m) => m.email);
        const { faits, total, reglage, finie, avis } = await avancerMessageries(emails, reglages, etat.numero, limite);
        if (reglage) {
          const note = await stockage.ecrireReglage(reglage.cle, reglage.valeur);
          if (!note.ok) throw new Error(note.erreur);
          reglages[reglage.cle] = reglage.valeur;
        }
        await noter({ domaines: faits, domainesTotal: total, avis, ...(finie ? { phase: "finie" as const, fin: new Date().toISOString() } : {}) });
      }
    } while (etat.phase !== "finie" && Date.now() < limite);
    if (etat.phase === "finie") await Promise.all([oublier(NOM.index), oublier(NOM.reglages)]);
    return { ok: true, etat };
  } finally {
    await stockage.rendreBail("synchro", jeton).catch(() => {});
  }
}

/** Contact de l'adresse de test, avec son code dans le Sheet et dans Brevo. L'outil ne crée jamais de contact. */
export async function preparerAdresseDeTest(jeton: string): Promise<{ code: string }> {
  const email = (process.env.OFFRES_BREVO_TEST ?? "").trim().toLowerCase();
  if (!EMAIL.test(email)) throw new ErreurBrevo("config", "L'adresse de test (OFFRES_BREVO_TEST) est absente.");
  const reglages = await stockage.lireReglages();
  await preparerAttributs(reglages);
  const contact = await contactParEmail(email);
  if (!contact || contact.email !== email) throw new ErreurBrevo("config", "L'adresse de test n'existe pas dans Brevo. Ajoutez-la dans vos contacts Brevo, puis recommencez.");
  if (contact.bloque) throw new ErreurBrevo("config", "L'adresse de test est désinscrite dans Brevo : elle ne recevrait rien.");
  const fusion = await stockage.fusionnerMagasins({ jeton, test: true, contacts: [versSheet(contact)] });
  const code = fusion.ok ? fusion.codes[0]?.[1] : "";
  if (!code) throw new Error("adresse de test");
  if (contact.attributs[ATTRIBUT_CODE] !== code) {
    const { refuses } = await ecrireCodes([[contact.id, code]]);
    if (refuses.length) throw new ErreurBrevo("refus", "Brevo a refusé d'enregistrer le code de l'adresse de test.");
  }
  await stockage.noterCodes({ jeton, ecrits: [contact.id], refuses: [], bail: "envoi" });
  return { code };
}

/* ---------- Lecture ---------- */

/** « 2 » : réglages avec deux groupes Leclerc. À changer avec les groupes. L'index ne contient ni groupes ni cases : ils sont recalculés. */
const NOM = { index: "magasins", reglages: "reglages:2" };
/** 21 000 lignes à relire coûtent plusieurs secondes au script : la copie sert 5 minutes sans relecture. */
const lireIndex = () => lireAvecCache(NOM.index, () => stockage.lireMagasins(), undefined, 5 * 60_000);
export const oublierIndex = () => oublier(NOM.index);

/** Groupes dont le sens a changé avec « leclercnoms ». */
const REDEFINIS: Groupe[] = ["leclerc", "leclercnoms", "systemeu", "google"];
/**
 * Un groupe absent est en pause. Réglage d'avant « leclercnoms » : ceux de REDEFINIS repartent en pause, quel que soit leur
 * ancien choix. Sinon, « leclerc » ou « systemeu » actifs laisseraient partir des magasins que « google » retenait.
 */
export function lireGroupes(texte: string | undefined): ReglageGroupes {
  try {
    const lu = JSON.parse(texte ?? "{}") as Partial<ReglageGroupes>;
    const ancien = lu.leclercnoms === undefined;
    const mode = (g: Groupe) => ((lu[g] === "Actif" || lu[g] === "Petite dose") && !(ancien && REDEFINIS.includes(g)) ? lu[g] : "Pause");
    return Object.fromEntries(NOMS_GROUPES.map((g) => [g, mode(g)])) as ReglageGroupes;
  } catch {
    return TOUS_EN_PAUSE;
  }
}
export const lireReglages = () => lireAvecCache(NOM.reglages, () => stockage.lireReglages());
export async function reglerGroupes(reglage: ReglageGroupes) {
  const resultat = await stockage.ecrireReglage("groupes", JSON.stringify(reglage)).finally(() => oublier(NOM.reglages));
  return resultat;
}
export const oublierReglages = () => oublier(NOM.reglages);

export type ResumeMagasins = {
  prets: number;
  bloques: number;
  problemes: number;
  total: number;
  groupes: Record<Groupe, number>;
  reglage: ReglageGroupes;
  synchro: EtatSynchro | null;
};
const parGroupe = (magasins: MagasinConnu[], google: ReadonlySet<string>) => {
  const nombres = Object.fromEntries(NOMS_GROUPES.map((g) => [g, 0])) as Record<Groupe, number>;
  for (const m of magasins) if (recevable(m)) for (const g of groupesDe(m, google)) nombres[g]++;
  return nombres;
};
/** Le détail par case ne change qu'avec l'index et la liste des domaines Google : il est calculé une fois, puis gardé. */
async function calculs() {
  const [index, lus] = await Promise.all([lireIndex(), lireReglages()]);
  const magasins = index.valeur ?? [];
  const reglages = lus.valeur ?? {};
  const perime = index.perime || lus.perime;
  const cle = `${cleDe(magasins)}|${reglages.domainesgoogle ?? ""}`;
  const garde = memoire;
  if (garde && garde.magasins.length === magasins.length && garde.cle === cle) return { ...garde, reglages, perime };
  const google = lireDomainesGoogle(reglages.domainesgoogle);
  const bloques = magasins.filter((m) => m.etat === "Désinscrit ou rejeté" || statutInterdit(m.statut)).length;
  const prets = magasins.filter(recevable).length;
  memoire = {
    cle, magasins, google, cases: compter(magasins, google), groupes: parGroupe(magasins, google), prets, bloques, problemes: magasins.length - prets - bloques,
    cherchables: magasins.map((m) => normaliser(`${m.enseigne} ${m.magasin} ${m.societe} ${m.ville} ${m.codePostal} ${m.email}`)),
  };
  return { ...memoire, reglages, perime };
}
type Calculs = { cle: string; magasins: MagasinConnu[]; google: ReadonlySet<string>; cases: Case[]; groupes: Record<Groupe, number>; prets: number; bloques: number; problemes: number; cherchables: string[] };
let memoire: Calculs | null = null;
/** Empreinte rapide : tout ce qui change le choix d'un magasin la change. */
function cleDe(magasins: MagasinConnu[]): string {
  let h = 7;
  for (const m of magasins) {
    const texte = `${m.email}|${m.enseigne}|${m.magasin}|${m.societe}|${m.ville}|${m.codePostal}|${m.statut}|${m.jourEnvoi}|${m.etat}|${m.pret}|${m.dernierEnvoi}`;
    for (let i = 0; i < texte.length; i++) h = (Math.imul(h, 31) + texte.charCodeAt(i)) | 0;
  }
  return String(h);
}

export async function resumeMagasins(): Promise<{ resume: ResumeMagasins; perime: boolean }> {
  const c = await calculs();
  return {
    resume: {
      prets: c.prets, bloques: c.bloques, problemes: c.problemes, total: c.magasins.length, groupes: c.groupes,
      reglage: lireGroupes(c.reglages.groupes), synchro: lireEtat(c.reglages.synchro),
    },
    perime: c.perime,
  };
}
export async function casesDesMagasins(): Promise<{ cases: Case[]; reglage: ReglageGroupes; perime: boolean }> {
  const c = await calculs();
  return { cases: c.cases, reglage: lireGroupes(c.reglages.groupes), perime: c.perime };
}

export type MagasinTrouve = Omit<MagasinConnu, "pret" | "statut"> & { groupes: Groupe[]; recevable: boolean };
/** Tous les mots doivent se trouver dans le nom, l'enseigne, la ville, le code postal ou l'adresse mail. */
export async function chercherMagasins(texte: string, max = 30): Promise<{ trouves: MagasinTrouve[]; nombre: number }> {
  const mots = normaliser(texte).split(" ").filter(Boolean);
  if (!mots.length) return { trouves: [], nombre: 0 };
  const { magasins, google, cherchables } = await calculs();
  let nombre = 0;
  const trouves: MagasinTrouve[] = [];
  for (let i = 0; i < magasins.length; i++) {
    if (!mots.every((mot) => cherchables[i].includes(mot))) continue;
    if (++nombre > max) continue;
    const { pret: _pret, statut: _statut, ...m } = magasins[i];
    void _pret;
    void _statut;
    trouves.push({ ...m, groupes: groupesDe(magasins[i], google), recevable: recevable(magasins[i]) });
  }
  return { trouves, nombre };
}

