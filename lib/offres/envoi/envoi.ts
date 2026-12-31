import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { dejaLu, lireAvecCache, oublier, poser } from "../cache";
import { changerStatutOffre, oublierCopiesOffre } from "../donnees";
import { milliers } from "../format";
import { pdfOffre } from "../expedition";
import { PDF_MAX } from "../pdf/assemblage";
import { stockage, StockageIndisponible, type Envoi, type Lot } from "../stockage";
import type { OffreGestion } from "../types";
import {
  ajouterALaListe, attendre, ATTRIBUT_CODE, campagnesDuJour, campagnesDuNom, contactsDeLaListe, creditsRestants, creerCampagne, creerListe, dossier,
  ErreurBrevo, EXPEDITEUR, lireCampagneParId, lireListe, listesDuNom, PREFIXE, programmer, remettreEnBrouillon, REPONDRE_A, retirerDeLaListe,
  suspendre, type Campagne, type ContactBrevo, type Notre,
} from "./brevo";
import { adressePdf, contenuIntact, empreinteOffre, mailArret, mailCampagne } from "./campagne";
import { lireDomainesGoogle } from "./messageries";
import { lireGroupes, listeDesMagasins, oublierIndex, oublierReglages, preparerAdresseDeTest } from "./magasins";
import {
  aParis, choisir, choisirLot, departDu, enseigneDe, estOuvre, frein, groupesDe, jourOuvreSuivant, premierJour, PREPARATION, raisonsDuVerrou, statutInterdit,
  type Choix, type Groupe, type Resultats,
} from "./regles";

/**
 * Envoi d'une offre aux magasins, un lot par jour ouvré. Le Sheet est la mémoire : chaque étape y est notée AVANT et APRÈS
 * la demande à Brevo, et chaque fonction peut être coupée n'importe où puis relancée. Un « bail » n'autorise qu'une
 * exécution à la fois. Règle générale : au moindre doute, rien ne part.
 */
const NOM_ENVOIS = "envois";
const BAIL_S = 330; // Plus long que la durée maximale d'une fonction Vercel (300 s) : un bail ne se prend jamais à un vivant.
const nomDuLot = (idOffre: string, lot: number, genre: "liste" | "campagne") => `${PREFIXE} ${idOffre} lot ${lot} ${genre}`;
const verrou = (maintenant: Date, offre?: Parameters<typeof raisonsDuVerrou>[2]) =>
  raisonsDuVerrou(
    { VERCEL_ENV: process.env.VERCEL_ENV, OFFRES_ENVOI_REEL: process.env.OFFRES_ENVOI_REEL, OFFRES_ENVOI_DEPUIS: process.env.OFFRES_ENVOI_DEPUIS },
    maintenant, offre,
  );
/** Vrai : de vrais magasins peuvent recevoir. Le contrôle complet se refait au moment d'agir. */
export const envoiReelPossible = () => verrou(new Date()).length === 0;
/** Premier départ annoncé avant la confirmation : jamais avant la date d'ouverture des envois. */
export function premierDepart(maintenant = new Date()): string {
  const debut = premierJour(maintenant);
  const depuis = process.env.OFFRES_ENVOI_DEPUIS ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(depuis) || Number.isNaN(Date.parse(depuis)) || debut >= depuis) return debut;
  return estOuvre(depuis) ? depuis : jourOuvreSuivant(depuis);
}
export const envoiPossiblePour = (offre: OffreGestion) => verrou(new Date(), { offre, attendu: "Brouillon" }).length === 0;

class Arret extends Error {}
/** Rien d'anormal, mais plus rien à faire maintenant. */
class Attendre extends Error {}
const exiger = <T extends { ok: boolean }>(resultat: T): Extract<T, { ok: true }> => {
  if (resultat.ok) return resultat as Extract<T, { ok: true }>;
  const erreur = (resultat as unknown as { erreur: string }).erreur;
  if (erreur === "arrete" || erreur === "occupe") throw new Attendre(erreur);
  throw new Arret(`Écriture refusée par le Google Sheet (${erreur}).`);
};

/* ---------- Validation ---------- */

export type Validation = {
  idOffre: string;
  /** Version de l'offre que la personne a sous les yeux. */
  empreinte: string;
  mode: Envoi["mode"];
  choix: Choix;
  /** Nombre de magasins affiché dans la fenêtre de confirmation. */
  attendu: number;
};
export type ResultatValidation =
  | { ok: true; idOffre: string; total: number; premierJour: string; maintenant: boolean }
  | { ok: false; erreur: string; message?: string; total?: number };

const PAR_BLOC = 5000;
/** Fige l'offre et ses destinataires. Ne parle à Brevo que pour l'adresse de test. */
export async function validerEnvoi(v: Validation, maintenant = new Date()): Promise<ResultatValidation> {
  const jeton = randomUUID();
  const bail = await stockage.prendreBail("envoi", jeton, BAIL_S);
  if (!bail.ok) return { ok: false, erreur: "occupe" };
  try {
    const offre = await stockage.lireOffreGestion(v.idOffre);
    if (!offre || offre.statut !== "Brouillon") return { ok: false, erreur: "statut_change" };
    if (empreinteOffre(offre) !== v.empreinte) return { ok: false, erreur: "offre_changee" };
    if ((await stockage.lireTest(v.idOffre)) !== v.empreinte) return { ok: false, erreur: "sans_test" };
    const essai = v.mode === "Essai";
    if (!essai && verrou(maintenant, { offre, attendu: "Brouillon" }).length) return { ok: false, erreur: "verrou" };

    let magasins: [code: string, groupes: string][];
    const jour = aParis(maintenant).jour;
    if (essai) {
      magasins = [[(await preparerAdresseDeTest(jeton)).code, ""]];
    } else {
      listeDesMagasins();
      const [tous, reglages] = await Promise.all([stockage.lireMagasins(true), stockage.lireReglages()]);
      magasins = choisir(tous, v.choix, lireGroupes(reglages.groupes), jour, (n) => randomInt(n), lireDomainesGoogle(reglages.domainesgoogle)).map(({ magasin, groupes }) => [magasin.code, groupes.join(",")]);
      if (magasins.length !== v.attendu) {
        await oublierIndex();
        await oublierReglages();
        return { ok: false, erreur: "total_change", total: magasins.length };
      }
    }
    if (!magasins.length) return { ok: false, erreur: "aucun_magasin" };
    const debut = essai ? jour : premierJour(maintenant);
    const vue = { id: offre.id, objet: offre.objet, introduction: offre.introduction, produits: offre.produits };
    const cree = await stockage.creerEnvoi({
      jeton, idOffre: offre.id, mode: v.mode, vue, total: magasins.length, parJour: essai ? 1 : v.choix.parJour, premierJour: debut,
      objet: mailCampagne(offre).objet, reglages: JSON.stringify(essai ? {} : { ...v.choix, enseignes: v.choix.enseignes.length }),
    });
    if (!cree.ok) return cree;
    for (let i = 0; i < magasins.length; i += PAR_BLOC) {
      const ajout = await stockage.ajouterDestinataires({ jeton, idOffre: offre.id, debut: i, magasins: magasins.slice(i, i + PAR_BLOC) });
      if (!ajout.ok) return ajout;
    }
    const valide = await stockage.validerEnvoi({ jeton, idOffre: offre.id, vue });
    if (!valide.ok) return valide;
    return { ok: true, idOffre: offre.id, total: magasins.length, premierJour: debut, maintenant: debut === jour };
  } catch (erreur) {
    if (erreur instanceof ErreurBrevo) return { ok: false, erreur: "brevo", message: erreur.message };
    throw erreur;
  } finally {
    await stockage.rendreBail("envoi", jeton).catch(() => {});
    await Promise.all([oublierCopiesOffre(v.idOffre), oublier(NOM_ENVOIS)]);
  }
}

/* ---------- Un lot ---------- */

type Contexte = { jeton: string; envoi: Envoi; offre: OffreGestion; horloge: () => Date };
const noter = async ({ jeton, envoi }: Contexte, lot: Lot, changements: Parameters<typeof stockage.noterLot>[0]["changements"]) => {
  const { enCours } = exiger(await stockage.noterLot({ jeton, idOffre: envoi.idOffre, lot: lot.lot, changements }));
  Object.assign(lot, changements);
  return enCours;
};
const campagneDe = (envoi: Envoi, lot: Lot): Notre => ({ id: lot.campagne, nom: nomDuLot(envoi.idOffre, lot.lot, "campagne") });
const minutes = (iso: string) => Math.floor(Date.parse(iso) / 60_000);

/** Mails des AUTRES campagnes du compte ce jour-là. Volume inconnu : infini, le lot attend. */
async function volumeDesAutres(jour: string, maintenant: Date, propre: string): Promise<{ total: number; aVenir: number }> {
  const minuit = new Date(departDu(jour).getTime() - 10 * 3_600_000);
  const autres = (await campagnesDuJour(minuit, maintenant, (instant) => aParis(instant).jour === jour)).filter((c) => c.id !== propre);
  let total = 0;
  let aVenir = 0;
  const listes = new Map<number, number>();
  for (const c of new Map(autres.map((c) => [c.id, c])).values()) {
    if (c.statut === "sent" && c.stats && c.stats.sent > 0) {
      total += c.stats.sent;
      continue;
    }
    let nombre = 0;
    if (c.recipients?.segments?.length || !c.recipients?.lists?.length) nombre = Infinity;
    for (const id of c.recipients?.lists ?? []) {
      if (!listes.has(id)) {
        const { uniqueSubscribers, totalSubscribers } = await lireListe(id);
        listes.set(id, Math.max(uniqueSubscribers ?? 0, totalSubscribers ?? 0) || Infinity);
      }
      nombre += listes.get(id)!;
    }
    total += nombre;
    if (c.statut !== "sent") aVenir += nombre;
  }
  return { total, aVenir };
}

/** Le PDF joint répond-il, avec le bon type et le bon poids ? Brevo limite un mail et sa pièce jointe à 4 Mo. */
async function verifierPdf({ envoi, offre }: Contexte) {
  const attendu = (await pdfOffre(offre)).length;
  if (attendu > PDF_MAX) throw new Arret("La présentation PDF dépasse 3,7 Mo : Brevo refuserait le mail. Allégez les photos.");
  let lu = { type: "", poids: 0, statut: 0 };
  try {
    // En test, la page publique est celle de l'ordinateur.
    const base = process.env.OFFRES_BREVO === "memoire" ? process.env.OFFRES_TEST_SITE : undefined;
    if (process.env.OFFRES_BREVO === "memoire" && !base) return;
    const officielle = adressePdf(envoi.idOffre);
    const reponse = await fetch(base ? new URL(new URL(officielle).pathname, base) : officielle, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30_000) });
    const octets = Buffer.from(await reponse.arrayBuffer());
    lu = { type: reponse.headers.get("content-type") ?? "", poids: octets.subarray(0, 5).toString() === "%PDF-" ? octets.length : 0, statut: reponse.status };
  } catch {
    // Traité comme un mauvais PDF.
  }
  // Une photo manquante ou une ancienne version changent nettement le poids.
  if (lu.statut !== 200 || !lu.type.startsWith("application/pdf") || Math.abs(lu.poids - attendu) > attendu * 0.02 + 2048) {
    throw new Arret("La présentation PDF ne s'ouvre pas à son adresse publique, ou n'est pas la bonne.");
  }
}

/** Contacts présents dans une liste, relus en entier. */
async function contenuDeLaListe(id: string): Promise<ContactBrevo[]> {
  const tous: ContactBrevo[] = [];
  for (;;) {
    const { total, contacts } = await contactsDeLaListe(Number(id), tous.length);
    tous.push(...contacts);
    if (!contacts.length || tous.length >= total) return tous;
  }
}

/** Liste Brevo du lot : créée une fois, remplie, puis relue contact par contact. */
async function preparerListe(ctx: Contexte, lot: Lot) {
  const { envoi, jeton } = ctx;
  const nom = nomDuLot(envoi.idOffre, lot.lot, "liste");
  if (!lot.liste) {
    await noter(ctx, lot, { etape: "Liste demandée" });
    const idDossier = await dossier();
    const existantes = await listesDuNom(idDossier, nom);
    if (existantes.length > 1) throw new Arret("Deux listes Brevo portent le nom du lot.");
    const liste = String(existantes[0] ?? (await creerListe(idDossier, nom)));
    await noter(ctx, lot, { etape: "Liste prête", liste });
  }
  const liste: Notre = { id: lot.liste, nom };
  const destinataires = await stockage.lireDestinataires(envoi.idOffre, lot.lot);
  const parId = new Map(destinataires.map((d) => [d.idBrevo, d]));

  let presents = await contenuDeLaListe(lot.liste);
  for (let essai = 0; essai < 4; essai++) {
    const la = new Set(presents.map((c) => c.id));
    const manquants = destinataires.filter((d) => !la.has(d.idBrevo)).map((d) => d.idBrevo);
    if (!manquants.length) break;
    // Un contact ajouté peut mettre un instant à apparaître.
    if (essai) await attendre(1500 * essai);
    if (essai < 3) await ajouterALaListe(liste, manquants);
    presents = await contenuDeLaListe(lot.liste);
  }
  if (presents.some((c) => !parId.has(c.id))) throw new Arret("La liste Brevo du lot contient une adresse qui n'y a pas sa place.");

  // Dernier contrôle, sur l'état réel du contact : désinscrit, rejeté, sorti de la base, sans son code.
  const base = envoi.mode === "Réel" ? listeDesMagasins() : null;
  const bons = new Set(
    presents
      .filter(
        (c) =>
          !c.bloque && c.attributs[ATTRIBUT_CODE] === parId.get(c.id)!.code && (base === null || c.listes.includes(base)) &&
          !statutInterdit(c.attributs.STATUT ?? ""),
      )
      .map((c) => c.id),
  );
  const ecartes = destinataires.filter((d) => !bons.has(d.idBrevo));
  if (ecartes.length) {
    await retirerDeLaListe(liste, presents.filter((c) => !bons.has(c.id)).map((c) => c.id));
    exiger(await stockage.ecarterDestinataires({ jeton, idOffre: envoi.idOffre, lot: lot.lot, codes: ecartes.map((d) => d.code) }));
    presents = await contenuDeLaListe(lot.liste);
  }
  if (presents.length !== bons.size || presents.some((c) => !bons.has(c.id) || c.bloque)) throw new Arret("Le nombre de magasins de la liste Brevo n'est pas celui attendu.");
  if (!bons.size) throw new Arret("Plus aucun magasin de ce lot ne peut recevoir le mail.");
  const enseignes: Record<string, number> = {};
  for (const d of destinataires) if (bons.has(d.idBrevo)) enseignes[enseigneDe(d)] = (enseignes[enseigneDe(d)] ?? 0) + 1;
  if (lot.prevus !== bons.size || JSON.stringify(lot.enseignes) !== JSON.stringify(enseignes)) {
    await noter(ctx, lot, { prevus: bons.size, enseignes: JSON.stringify(enseignes) });
    lot.enseignes = enseignes;
  }
}

/** Relecture complète de la campagne avant de la programmer. */
function verifierCampagne(ctx: Contexte, lot: Lot, c: Campagne) {
  const attendu = mailCampagne(ctx.offre);
  const juste =
    c.name === nomDuLot(ctx.envoi.idOffre, lot.lot, "campagne") &&
    c.sender?.email?.toLowerCase() === EXPEDITEUR.email && c.sender.name === EXPEDITEUR.name &&
    c.replyTo?.toLowerCase() === REPONDRE_A &&
    c.subject === attendu.objet &&
    Boolean(c.attachmentFile || c.attachmentUrl) &&
    c.recipients?.lists?.length === 1 && String(c.recipients.lists[0]) === lot.liste && !c.recipients.segments?.length &&
    contenuIntact(c.htmlContent ?? "", ctx.envoi.idOffre);
  if (!juste) throw new Arret("La campagne relue dans Brevo n'est pas exactement celle demandée.");
}

/** Mène un lot jusqu'à sa programmation, depuis l'étape où il en est. */
async function menerLot(ctx: Contexte, lot: Lot) {
  const { envoi, horloge } = ctx;
  const essai = envoi.mode === "Essai";
  // Coupé juste après la programmation : on constate, sans rien refaire.
  if (lot.etape === "Programmation" && lot.campagne) {
    const c = await lireCampagneParId(lot.campagne);
    if (["queued", "inprocess", "inreview", "sent", "archive"].includes(c.statut) && (!c.scheduledAt || !lot.heure || minutes(c.scheduledAt) === minutes(lot.heure))) {
      return constaterDepart(ctx, lot);
    }
  }
  await preparerListe(ctx, lot);
  await verifierPdf(ctx);

  const nom = nomDuLot(envoi.idOffre, lot.lot, "campagne");
  if (!lot.campagne) {
    // Une demande précédente a pu aboutir sans réponse : on cherche d'abord la campagne par son nom.
    const dejaDemandee = lot.etape === "Campagne demandée";
    await noter(ctx, lot, { etape: "Campagne demandée" });
    const existantes = dejaDemandee ? await campagnesDuNom(nom, new Date(envoi.creeLe ?? 0)) : [];
    if (existantes.length > 1) throw new Arret("Deux campagnes Brevo portent le nom du lot.");
    const { objet, html } = mailCampagne(ctx.offre);
    const campagne = existantes[0]?.id ?? (await creerCampagne({ nom, objet, html, liste: lot.liste, pieceJointe: adressePdf(envoi.idOffre) }));
    await noter(ctx, lot, { etape: "Brouillon prêt", campagne });
  }
  const notre = campagneDe(envoi, lot);
  let c = await lireCampagneParId(lot.campagne, { html: true });
  if (c.statut === "suspended") {
    // Suspendue par l'outil avant l'heure, l'heure a été effacée. Sinon quelqu'un l'a fait, et des mails ont pu partir.
    if (lot.heure) throw new Arret("La campagne du lot a été suspendue dans Brevo.");
    await remettreEnBrouillon(notre);
    c = await lireCampagneParId(lot.campagne, { html: true });
  }
  if (c.statut !== "draft" && !(c.statut === "queued" && lot.etape === "Programmation")) throw new Arret("La campagne Brevo du lot n'est plus un brouillon.");
  verifierCampagne(ctx, lot, c);

  // Tout le verrou, revérifié à la dernière seconde.
  const maintenant = horloge();
  const offre = await stockage.lireOffreGestion(envoi.idOffre);
  if (!offre) throw new Arret("L'offre est introuvable.");
  if (!essai && verrou(maintenant, { offre, attendu: "Ouverte" }).length) throw new Attendre("verrou");
  if (offre.statut !== "Ouverte") throw new Arret("L'offre n'est plus ouverte.");
  const { jour, minutes: heure } = aParis(maintenant);
  if (!essai && (!estOuvre(jour) || heure > PREPARATION.fin)) throw new Attendre("trop tard");
  const depart = essai ? new Date(Math.ceil((maintenant.getTime() + 5 * 60_000) / 60_000) * 60_000) : departDu(jour);

  if (!(await noter(ctx, lot, { etape: "Programmation", jour, heure: depart.toISOString() }))) throw new Attendre("arrete");
  await programmer(notre, depart);
  c = await lireCampagneParId(lot.campagne);
  if (c.statut !== "queued" || !c.scheduledAt || minutes(c.scheduledAt) !== minutes(depart.toISOString())) throw new Arret("Brevo n'a pas confirmé la programmation du lot.");
  await constaterDepart(ctx, lot);
}

/** Le lot est programmé. Si quelqu'un a arrêté l'envoi pendant ce temps, la campagne est suspendue aussitôt. */
async function constaterDepart(ctx: Contexte, lot: Lot) {
  if (await noter(ctx, lot, { etape: "Programmé", detail: "" })) return;
  await suspendreLot(ctx.envoi, lot);
}

const enResultats = (c: Campagne): Resultats | null =>
  c.stats && { envoyes: c.stats.sent, arrives: c.stats.delivered, rejets: c.stats.hardBounces, plaintes: c.stats.complaints, desinscrits: c.stats.unsubscriptions, clics: c.stats.uniqueClicks };

/** Contrôle du lot précédent, sur ses résultats réels. */
async function controler(ctx: Contexte, lots: Lot[]) {
  const aRelire = lots.filter((l) => l.etape === "Programmé" && l.controle !== "Repris").slice(-5);
  const lus: ({ lot: number } & Resultats)[] = [];
  for (const lot of aRelire) {
    const c = await lireCampagneParId(lot.campagne, { stats: true });
    if (c.name !== campagneDe(ctx.envoi, lot).nom) throw new Arret("La campagne du dernier lot n'est plus celle de l'outil.");
    if (!lot.controle && c.statut !== "sent" && c.statut !== "archive") throw new Arret(`La campagne du dernier lot n'a pas été envoyée normalement (${LIBELLES[c.statut] ?? c.statut}).`);
    const resultats = enResultats(c);
    if (resultats) lus.push({ lot: lot.lot, ...resultats });
    else if (!lot.controle) throw new Arret("Les résultats du dernier lot sont absents ou illisibles.");
  }
  exiger(await stockage.noterStats(ctx.envoi.idOffre, lus));
  for (const r of lus) Object.assign(lots.find((l) => l.lot === r.lot)!, r);
  const depuisReprise = lots.filter((l) => l.etape === "Programmé" && l.controle !== "Repris");
  const raison = frein(depuisReprise.map((l) => ({ envoyes: l.envoyes ?? 0, arrives: l.arrives ?? 0, rejets: l.rejets ?? 0, plaintes: l.plaintes ?? 0, desinscrits: l.desinscrits ?? 0, clics: l.clics ?? 0 })));
  if (raison) throw new Arret(raison);
  for (const lot of lots) if (lot.etape === "Programmé" && !lot.controle) await noter(ctx, lot, { controle: "OK" });
}
const LIBELLES: Partial<Record<Campagne["statut"], string>> = {
  suspended: "suspendue", cancelled: "annulée", cancelling: "en cours d'annulation", inprocess: "encore en cours d'envoi", inreview: "en cours d'examen par Brevo",
  queued: "toujours en attente", draft: "encore en brouillon", autre: "état inconnu",
};

/* ---------- Avancer ---------- */

export type Avancement = "rien" | "occupe" | "programme" | "attente" | "reporte" | "termine" | "arrete" | "panne";

/**
 * Tâche du matin (ou suite immédiate d'une validation) : contrôle le lot précédent, puis prépare et programme celui du jour.
 * Relançable sans risque. `insister` faux (premier passage du matin) : une panne passagère laisse sa chance au second.
 */
export async function avancer(idOffre: string, { insister = true, horloge = () => new Date() } = {}): Promise<Avancement> {
  const jeton = randomUUID();
  if (!(await stockage.prendreBail("envoi", jeton, BAIL_S)).ok) return "occupe";
  try {
    const envoi = (await stockage.lireEnvois()).find((e) => e.idOffre === idOffre);
    if (!envoi || envoi.statut !== "En cours") return "rien";
    try {
      return await avancerSousBail(jeton, envoi, horloge);
    } catch (erreur) {
      if (erreur instanceof Attendre) return "attente";
      if (erreur instanceof StockageIndisponible) throw erreur;
      const passagere = erreur instanceof ErreurBrevo && (erreur.genre === "panne" || erreur.genre === "limite");
      if (passagere && !insister) return "panne";
      const connue = erreur instanceof Arret || erreur instanceof ErreurBrevo;
      if (!connue) console.error(`[offres] envoi ${idOffre} : ${(erreur as Error)?.message}`);
      await arreterSeul(idOffre, connue ? (erreur as Error).message : "Une erreur inattendue s'est produite.");
      return "arrete";
    }
  } finally {
    await stockage.rendreBail("envoi", jeton).catch(() => {});
    await Promise.all([oublier(NOM_ENVOIS), oublierIndex()]);
  }
}

async function avancerSousBail(jeton: string, envoi: Envoi, horloge: () => Date): Promise<Avancement> {
  const essai = envoi.mode === "Essai";
  const { jour, minutes: heure } = aParis(horloge());
  if (!essai && (!estOuvre(jour) || jour < envoi.premierJour)) return "rien";
  const offre = await stockage.lireOffreGestion(envoi.idOffre);
  if (!offre) throw new Arret("L'offre est introuvable.");
  const ctx: Contexte = { jeton, envoi, offre, horloge };
  const { lots } = envoi;
  let dernier = lots.at(-1);

  // Un lot d'un jour passé, coupé en pleine programmation : on établit d'abord s'il est parti.
  if (dernier && dernier.etape === "Programmation" && dernier.campagne) {
    const c = await lireCampagneParId(dernier.campagne);
    if (["queued", "inprocess", "inreview", "sent", "archive"].includes(c.statut)) await constaterDepart(ctx, dernier);
  }
  if (dernier?.etape === "Programmé" && dernier.jour === jour) return "programme";
  if (dernier?.etape === "Programmé" && !dernier.controle) await controler(ctx, lots);

  if (!essai) {
    if (offre.statut !== "Ouverte") throw new Arret("L'offre n'est plus ouverte.");
    if (verrou(horloge(), { offre, attendu: "Ouverte" }).length) return "attente";
    if (heure < PREPARATION.debut || heure > PREPARATION.fin) return "attente";
  }

  const enPlan = dernier && dernier.etape !== "Programmé" ? dernier : null;
  const attente = enPlan ? [] : await stockage.lireDestinataires(envoi.idOffre, 0);
  if (!enPlan && !attente.length) return terminer(envoi, "");

  // Plafond du jour : les autres campagnes du compte et les crédits comptent.
  const [autres, credits] = [await volumeDesAutres(jour, horloge(), enPlan?.campagne ?? ""), await creditsRestants()];
  const places = essai ? Math.min(1, credits) : Math.min(envoi.parJour - autres.total, credits - autres.aVenir);
  if (!(places >= (enPlan?.prevus ?? 1))) {
    if (essai) throw new Arret("Il ne reste plus de crédits d'envoi dans Brevo.");
    return "reporte";
  }
  if (!enPlan) {
    let choisis: { ordre: number }[] = attente;
    if (!essai) {
      const reglages = await stockage.lireReglages();
      // Groupes DU JOUR : une synchronisation a pu trouver d'autres adresses Google depuis la validation.
      const google = lireDomainesGoogle(reglages.domainesgoogle);
      const duJour = new Map((await stockage.lireMagasins(true)).map((m) => [m.code, groupesDe(m, google)]));
      const enFile = attente.map((d) => ({ ordre: d.ordre, groupes: duJour.get(d.code) ?? (d.groupes.split(",").filter(Boolean) as Groupe[]) }));
      choisis = choisirLot(enFile, places, lireGroupes(reglages.groupes));
    }
    if (!choisis.length) return terminer(envoi, `${milliers(attente.length)} magasins n'ont pas été contactés : leur groupe est en pause.`);
    const { lot } = exiger(await stockage.creerLot({ jeton, idOffre: envoi.idOffre, jour, ordres: choisis.map((d) => d.ordre) }));
    dernier = {
      lot, jour, etape: "Préparé", prevus: choisis.length, liste: "", campagne: "", heure: "", enseignes: {}, controle: "", detail: "", statsLe: null,
      envoyes: null, arrives: null, rejets: null, plaintes: null, desinscrits: null, clics: null,
    };
    lots.push(dernier);
  }
  await menerLot(ctx, dernier!);
  return dernier!.etape === "Programmé" ? "programme" : "attente";
}

async function terminer(envoi: Envoi, raison: string): Promise<Avancement> {
  await stockage.changerEnvoi({ idOffre: envoi.idOffre, de: "En cours", vers: "Terminé", raison });
  return "termine";
}

/** Tâche planifiée : tous les envois en cours. */
export async function avancerTout(insister: boolean, horloge = () => new Date()): Promise<Record<string, Avancement>> {
  const resultats: Record<string, Avancement> = {};
  for (const envoi of await stockage.lireEnvois()) {
    if (envoi.statut === "En cours") resultats[envoi.idOffre] = await avancer(envoi.idOffre, { insister, horloge });
  }
  return resultats;
}

/* ---------- Arrêter, reprendre ---------- */

export type Suite = "suspendu" | "parti" | "partiel" | "inconnu" | "rien";
/** Suspend la campagne d'un lot si elle n'est pas finie. Rend ce qui est réellement arrivé. */
async function suspendreLot(envoi: Envoi, lot: Lot): Promise<Suite> {
  if (!lot.campagne) return "rien";
  const notre = campagneDe(envoi, lot);
  let c = await lireCampagneParId(lot.campagne, { stats: true });
  if (c.statut === "sent" || c.statut === "archive") return "parti";
  if (c.statut === "draft" && lot.etape !== "Programmé" && lot.etape !== "Programmation") return "rien";
  if (c.statut !== "suspended" && c.statut !== "draft") {
    await suspendre(notre);
    c = await lireCampagneParId(lot.campagne, { stats: true });
  }
  if (c.statut !== "suspended" && c.statut !== "draft") return c.statut === "sent" ? "parti" : "inconnu";
  const partis = c.statut === "draft" ? 0 : (c.stats?.sent ?? 0);
  // Suspendue après l'heure de départ : des mails ont pu partir. Le lot ne repartira pas.
  if (partis > 0 || (c.statut !== "draft" && lot.heure && Date.parse(lot.heure) <= Date.now())) return "partiel";
  await stockage.noterSuspension(envoi.idOffre, lot.lot);
  return "suspendu";
}

const chiffresDe = (lots: Lot[]) =>
  lots.filter((l) => l.envoyes !== null).map((l) => `Lot ${l.lot} : ${milliers(l.envoyes!)} envoyés, ${milliers(l.rejets ?? 0)} rejets définitifs, ${milliers(l.plaintes ?? 0)} plaintes.`);

/** Arrêt automatique : un seul mail, au moment où l'envoi passe à « Arrêté ». */
async function arreterSeul(idOffre: string, raison: string) {
  const envoi = (await stockage.lireEnvois()).find((e) => e.idOffre === idOffre);
  if (!envoi) return;
  await stockage.changerEnvoi({ idOffre, de: "En cours", vers: "Arrêté", raison, mail: mailArret(envoi.objet, raison, chiffresDe(envoi.lots)) });
  const dernier = envoi.lots.at(-1);
  if (dernier && !dernier.controle) await suspendreLot(envoi, dernier).catch(() => {});
}

export async function arreter(idOffre: string): Promise<{ ok: true; suite: Suite } | { ok: false; erreur: string }> {
  try {
    const avant = await stockage.changerEnvoi({ idOffre, de: "En cours", vers: "Arrêté", raison: "Arrêté à la main." });
    if (!avant.ok && avant.statut !== "Arrêté") return { ok: false, erreur: avant.erreur };
    const envoi = (await stockage.lireEnvois()).find((e) => e.idOffre === idOffre);
    const dernier = envoi?.lots.at(-1);
    if (!envoi || !dernier || dernier.controle) return { ok: true, suite: "rien" };
    return { ok: true, suite: await suspendreLot(envoi, dernier).catch(() => "inconnu" as const) };
  } finally {
    await oublier(NOM_ENVOIS);
  }
}

export async function reprendre(idOffre: string, maintenant = new Date()): Promise<{ ok: true; prochain: string; maintenant: boolean } | { ok: false; erreur: string }> {
  try {
    const envoi = (await stockage.lireEnvois()).find((e) => e.idOffre === idOffre);
    if (!envoi || envoi.statut !== "Arrêté") return { ok: false, erreur: "statut_change" };
    if (envoi.mode === "Réel" && verrou(maintenant).length) return { ok: false, erreur: "verrou" };
    const dernier = envoi.lots.at(-1);
    if (dernier && !dernier.controle && (dernier.etape === "Programmé" || dernier.etape === "Programmation")) {
      // L'état réel du dernier lot doit être connu avant de repartir.
      const suite = await suspendreLot(envoi, dernier).catch(() => "inconnu" as const);
      if (suite === "inconnu") return { ok: false, erreur: "brevo" };
    }
    const repris = await stockage.changerEnvoi({ idOffre, de: "Arrêté", vers: "En cours", lotsVus: envoi.lots.map((l) => l.lot) });
    if (!repris.ok) return repris;
    const prochain = premierJour(maintenant);
    return { ok: true, prochain, maintenant: envoi.mode === "Essai" || prochain === aParis(maintenant).jour };
  } finally {
    await oublier(NOM_ENVOIS);
  }
}

export async function fermerOffre(idOffre: string) {
  const envoi = (await stockage.lireEnvois()).find((e) => e.idOffre === idOffre);
  if (envoi?.statut === "En cours") return { ok: false as const, erreur: "envoi_en_cours" };
  try {
    return await changerStatutOffre(idOffre, "Ouverte", "Fermée");
  } finally {
    await oublier(NOM_ENVOIS);
  }
}

/* ---------- Suivi ---------- */

export const lireEnvois = () => lireAvecCache<Envoi[]>(NOM_ENVOIS, () => stockage.lireEnvois());

/** Résultats récents, relus au plus toutes les 15 minutes : Brevo n'accepte que 100 demandes par heure pour les campagnes. */
export async function actualiserResultats(maintenant = new Date()): Promise<void> {
  const cle = "envois-resultats";
  if (await dejaLu<number>(cle, 15 * 60_000)) return;
  await poser(cle, 1);
  const depuis = maintenant.getTime() - 14 * 24 * 3_600_000;
  const lots = (await stockage.lireEnvois())
    .flatMap((envoi) => envoi.lots.map((lot) => ({ envoi, lot })))
    .filter(({ lot }) => lot.etape === "Programmé" && lot.campagne && lot.heure && Date.parse(lot.heure) < maintenant.getTime() && Date.parse(lot.heure) > depuis)
    .sort((a, b) => Date.parse(a.lot.statsLe ?? "1970-01-01") - Date.parse(b.lot.statsLe ?? "1970-01-01"))
    .slice(0, 5);
  for (const { envoi, lot } of lots) {
    const c = await lireCampagneParId(lot.campagne, { stats: true });
    const resultats = enResultats(c);
    if (c.name === campagneDe(envoi, lot).nom && resultats) await stockage.noterStats(envoi.idOffre, [{ lot: lot.lot, ...resultats }]);
  }
  if (lots.length) await oublier(NOM_ENVOIS);
}
