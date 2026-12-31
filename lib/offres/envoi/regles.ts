/**
 * Règles d'envoi aux magasins, sans réseau ni horloge cachée : tout se teste (tests/offres/envoi-regles.test.mjs). Utilisé
 * par le serveur, qui décide, et par l'écran « Préparer l'envoi », qui montre le résultat pendant qu'on coche.
 */

/* ---------- Jours (heure de Paris) ---------- */

/** « 2027-01-04 » et minutes depuis minuit, à Paris. */
export function aParis(instant: Date): { jour: string; minutes: number } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    })
      .formatToParts(instant)
      .map(({ type, value }) => [type, value]),
  );
  return { jour: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
}
const JOUR_MS = 86_400_000;
const decaler = (jour: string, n: number) => new Date(Date.parse(`${jour}T12:00:00Z`) + n * JOUR_MS).toISOString().slice(0, 10);

/** Dimanche de Pâques (calendrier grégorien, algorithme de Butcher). */
function paques(annee: number): string {
  const a = annee % 19;
  const b = Math.floor(annee / 100);
  const c = annee % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return `${annee}-${String(Math.floor(n / 31)).padStart(2, "0")}-${String((n % 31) + 1).padStart(2, "0")}`;
}
/** Jours fériés de France métropolitaine. */
export function feries(annee: number): string[] {
  const dimanche = paques(annee);
  return [
    ...["01-01", "05-01", "05-08", "07-14", "08-15", "11-01", "11-11", "12-25"].map((date) => `${annee}-${date}`),
    decaler(dimanche, 1), decaler(dimanche, 39), decaler(dimanche, 50),
  ];
}
export function estOuvre(jour: string): boolean {
  const semaine = new Date(`${jour}T12:00:00Z`).getUTCDay();
  return semaine > 0 && semaine < 6 && !feries(Number(jour.slice(0, 4))).includes(jour);
}
export function jourOuvreSuivant(jour: string): string {
  let suivant = decaler(jour, 1);
  while (!estOuvre(suivant)) suivant = decaler(suivant, 1);
  return suivant;
}
/** `nombre` jours ouvrés, `debut` compris s'il l'est. */
export function joursDEnvoi(debut: string, nombre: number): string[] {
  const jours: string[] = [];
  for (let jour = estOuvre(debut) ? debut : jourOuvreSuivant(debut); jours.length < nombre; jour = jourOuvreSuivant(jour)) jours.push(jour);
  return jours;
}

/** Les mails partent à 10 h. Un lot se prépare de 5 h à 9 h 45 : plus tard, rien ne part ce jour-là. */
export const HEURE_DEPART = 10;
export const PREPARATION = { debut: 5 * 60, fin: 9 * 60 + 45 };
/** Valider avant 9 h 30, un jour ouvré, fait partir le premier lot le jour même. */
const VALIDATION_FIN = 9 * 60 + 30;
export function premierJour(maintenant: Date): string {
  const { jour, minutes } = aParis(maintenant);
  return estOuvre(jour) && minutes >= PREPARATION.debut && minutes < VALIDATION_FIN ? jour : jourOuvreSuivant(jour);
}
/** 10 h à Paris ce jour-là, en heure universelle. */
export function departDu(jour: string): Date {
  for (const heure of [HEURE_DEPART - 1, HEURE_DEPART - 2]) {
    const instant = new Date(`${jour}T${String(heure).padStart(2, "0")}:00:00.000Z`);
    if (aParis(instant).minutes === HEURE_DEPART * 60) return instant;
  }
  throw new Error("heure de départ");
}

/* ---------- Groupes sensibles ---------- */

export const GROUPES = {
  carrefourfranchise: "Carrefour franchisés",
  carrefour: "Carrefour, autres adresses",
  proxi: "Proxi",
  franprix: "Franprix",
  leclerc: "Leclerc, accueils des magasins",
  leclercnoms: "Leclerc, noms de personnes et autres",
  systemeu: "Système U (Super U, Hyper U, U Express, Utile)",
  google: "Adresses Gmail et messageries Google",
  annuaire: "Adresses d'annuaire",
} as const;
export type Groupe = keyof typeof GROUPES;
export const NOMS_GROUPES = Object.keys(GROUPES) as Groupe[];
export const MODES_GROUPE = ["Actif", "Petite dose", "Pause"] as const;
export type ModeGroupe = (typeof MODES_GROUPE)[number];
export type ReglageGroupes = Record<Groupe, ModeGroupe>;
export const TOUS_EN_PAUSE = Object.fromEntries(NOMS_GROUPES.map((g) => [g, "Pause"])) as ReglageGroupes;
/** Places des groupes « Petite dose », tous confondus : 16 % des mails du jour, 80 au plus, 1 au moins. */
export const doseDuJour = (parJour: number) => Math.min(80, Math.max(1, Math.floor((parJour * 16) / 100)));

/** Sans accent, en minuscules, ponctuation remplacée par des espaces. */
export const normaliser = (texte: string) =>
  texte.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export const domaineDe = (email: string) => email.slice(email.lastIndexOf("@") + 1).trim().toLowerCase();
/** Toujours chez Google, sans vérification : la synchronisation ne les redemande pas. */
export const estDomaineGoogleFixe = (domaine: string) => ["gmail.com", "googlemail.com", "systeme-u.fr"].includes(domaine) || domaine.endsWith(".leclerc");

const LECLERC = /\be? ?leclerc\b/;
/** Adresse d'un accueil, pas d'une personne : le mot seul, suivi ou non de chiffres. */
const ACCUEIL = /^(accueil|standard|contact|magasin|direction|info|secretariat)\d*$/;
/** L'un des deux groupes Leclerc, jamais les deux. Au moindre doute : « noms de personnes et autres ». */
function groupeLeclerc(email: string, enseigne: string, noms: string): "leclerc" | "leclercnoms" | null {
  const domaine = domaineDe(email);
  const chezLeclerc = domaine.endsWith(".leclerc");
  if (!chezLeclerc && !LECLERC.test(noms)) return null;
  const avant = email.slice(0, email.lastIndexOf("@")).trim().toLowerCase();
  return chezLeclerc && LECLERC.test(normaliser(enseigne)) && ACCUEIL.test(avant) ? "leclerc" : "leclercnoms";
}

/**
 * Un magasin peut relever de plusieurs groupes. Au moindre doute, il est sensible. `google` : autres domaines dont la
 * messagerie est chez Google, trouvés par la synchronisation. Leclerc et Système U ont leur propre réglage : le groupe
 * « google » ne s'y ajoute pas.
 */
export function groupesDe(
  { email, enseigne, magasin, statut }: { email: string; enseigne: string; magasin: string; statut: string },
  google: ReadonlySet<string>,
): Groupe[] {
  const noms = `${normaliser(enseigne)} | ${normaliser(magasin)}`;
  const groupes: Groupe[] = [];
  const domaine = domaineDe(email);
  if (domaine === "franchise.carrefour.com") groupes.push("carrefourfranchise");
  else if (domaine === "carrefour.com" || domaine.endsWith(".carrefour.com")) groupes.push("carrefour");
  if (/\bproxi\b/.test(noms)) groupes.push("proxi");
  if (/\bfranprix\b/.test(noms)) groupes.push("franprix");
  const leclerc = groupeLeclerc(email, enseigne, noms);
  if (leclerc) groupes.push(leclerc);
  if (/\b(super|hyper|marche|systeme) ?u\b|\bu ?express\b/.test(noms) || /\butile\b/.test(normaliser(enseigne))) groupes.push("systemeu");
  const reglageAPart = leclerc !== null || groupes.includes("systemeu");
  if (!reglageAPart && (estDomaineGoogleFixe(domaine) || google.has(domaine))) groupes.push("google");
  if (/\bannuaires?\b/.test(normaliser(statut))) groupes.push("annuaire");
  return groupes;
}
/**
 * Groupes écrits dans le Sheet à la validation, pour un magasin sorti de la base depuis. « leclerc » y désignait tous les
 * Leclerc avant la séparation en deux groupes : dans le doute, « noms de personnes et autres ».
 */
export const groupesEnregistres = (texte: string) =>
  texte.split(",").filter(Boolean).map((g) => (g === "leclerc" ? "leclercnoms" : g)) as Groupe[];
/** Groupe qui décide : en pause, sinon en petite dose. "" : aucun frein. */
export function groupeQuiDecide(groupes: Groupe[], reglage: ReglageGroupes): { groupe: Groupe | ""; mode: ModeGroupe } {
  for (const mode of ["Pause", "Petite dose"] as const) {
    const groupe = groupes.find((g) => (reglage[g] ?? "Pause") === mode);
    if (groupe) return { groupe, mode };
  }
  return { groupe: "", mode: "Actif" };
}

/* ---------- Choix des destinataires ---------- */

export type MagasinConnu = {
  enseigne: string;
  magasin: string;
  societe: string;
  ville: string;
  codePostal: string;
  email: string;
  statut: string;
  jourEnvoi: string;
  /** Vide : le magasin peut recevoir. */
  etat: string;
  /** Code dans le Sheet ET dans Brevo. */
  pret: boolean;
  /** Dernier mail de l'outil, en ms. 0 : jamais. */
  dernierEnvoi: number;
};
/** Statut Brevo qui interdit l'envoi, en plus de la liste de blocage. */
export const statutInterdit = (statut: string) => /desinscri|desabonn|rejet|plainte|bounce|bloqu|invalide|spam/.test(normaliser(statut));
export const recevable = (m: MagasinConnu) => m.pret && !m.etat && !statutInterdit(m.statut) && Boolean(m.email);
export const sansEnseigne = "Sans enseigne";
export const enseigneDe = (m: { enseigne: string }) => m.enseigne.trim() || sansEnseigne;

/** Les envois J01 à J08 sont partis en décembre ; J09 à J13 ont été suspendus avant, et ATTENTE n'a rien reçu. */
export const contacteEnDecembre = (jourEnvoi: string) => /^\s*j0[1-8]\s*$/i.test(jourEnvoi);

/** Magasins identiques pour le choix, comptés ensemble : 21 000 magasins tiennent en quelques centaines de cases. */
export type Case = { enseigne: string; groupes: Groupe[]; decembre: boolean; /** Jour du dernier mail, ou "". */ dernier: string; nombre: number };
export function compter(magasins: MagasinConnu[], google: ReadonlySet<string>): Case[] {
  const cases = new Map<string, Case>();
  for (const m of magasins) {
    if (!recevable(m)) continue;
    const une = {
      enseigne: enseigneDe(m), groupes: groupesDe(m, google), decembre: contacteEnDecembre(m.jourEnvoi),
      dernier: m.dernierEnvoi ? aParis(new Date(m.dernierEnvoi)).jour : "",
    };
    const cle = JSON.stringify(une);
    const connue = cases.get(cle);
    if (connue) connue.nombre++;
    else cases.set(cle, { ...une, nombre: 1 });
  }
  return [...cases.values()];
}

export const DELAIS = [0, 3, 7, 14, 30] as const;
export const PAR_JOUR = { min: 50, defaut: 500, max: 1000 };
export type Choix = {
  enseignes: string[];
  /** Exclure ceux qui ont reçu un mail de l'outil depuis moins de n jours. */
  delai: (typeof DELAIS)[number];
  exclureDecembre: boolean;
  maximum: number | null;
  parJour: number;
};
type Ecart = "delai" | "decembre" | "pause" | "";
/** Raison d'écarter un magasin dont l'enseigne est cochée. */
export function ecart(m: Pick<Case, "groupes" | "decembre" | "dernier">, choix: Choix, groupes: ReglageGroupes, aujourdhui: string): Ecart {
  if (groupeQuiDecide(m.groupes, groupes).mode === "Pause") return "pause";
  if (choix.exclureDecembre && m.decembre) return "decembre";
  if (choix.delai > 0 && m.dernier && m.dernier > decaler(aujourdhui, -choix.delai)) return "delai";
  return "";
}

/** Ce que chaque enseigne apporterait avec ces réglages. `enPause` : elle a des magasins, et tous sont en pause. */
export function parEnseigne(cases: Case[], choix: Choix, groupes: ReglageGroupes, aujourdhui: string): { nom: string; nombre: number; enPause: boolean }[] {
  const enseignes = new Map<string, { nombre: number; enPause: boolean }>();
  for (const une of cases) {
    const raison = ecart(une, choix, groupes, aujourdhui);
    const avant = enseignes.get(une.enseigne) ?? { nombre: 0, enPause: true };
    enseignes.set(une.enseigne, { nombre: avant.nombre + (raison ? 0 : une.nombre), enPause: avant.enPause && raison === "pause" });
  }
  return [...enseignes].map(([nom, compte]) => ({ nom, ...compte }));
}

export type Bilan = {
  total: number;
  jours: number;
  /** Écartés malgré leur enseigne cochée. */
  ecartes: Record<Exclude<Ecart, "">, number>;
  auDela: number;
};
/** Jours nécessaires : le plafond du jour, dont la « Petite dose ». Exact, car `choisirLot` sert la dose en premier. */
export function joursNecessaires(normaux: number, doses: number, parJour: number): number {
  return Math.max(Math.ceil((normaux + doses) / parJour), Math.ceil(doses / doseDuJour(parJour)));
}
/** Avec un maximum, part des « Petite dose » parmi les retenus : les proportions sont gardées. */
const partDesDoses = (doses: number, trouves: number, total: number) => (trouves ? Math.ceil((doses * total) / trouves) : 0);
export function bilan(cases: Case[], choix: Choix, groupes: ReglageGroupes, aujourdhui: string): Bilan {
  const enseignes = new Set(choix.enseignes);
  const ecartes = { delai: 0, decembre: 0, pause: 0 };
  let normaux = 0;
  let doses = 0;
  for (const une of cases) {
    if (!enseignes.has(une.enseigne)) continue;
    const raison = ecart(une, choix, groupes, aujourdhui);
    if (raison) ecartes[raison] += une.nombre;
    else if (groupeQuiDecide(une.groupes, groupes).mode === "Petite dose") doses += une.nombre;
    else normaux += une.nombre;
  }
  const trouves = normaux + doses;
  const total = choix.maximum === null ? trouves : Math.min(trouves, choix.maximum);
  const part = partDesDoses(doses, trouves, total);
  return { total, jours: total ? joursNecessaires(total - part, part, choix.parJour) : 0, ecartes, auDela: trouves - total };
}

/** Mélange équitable (Fisher-Yates). `hasard(n)` : entier de 0 à n - 1. */
export function melanger<T>(elements: T[], hasard: (n: number) => number): T[] {
  const tous = [...elements];
  for (let i = tous.length - 1; i > 0; i--) {
    const j = hasard(i + 1);
    [tous[i], tous[j]] = [tous[j], tous[i]];
  }
  return tous;
}
/** Destinataires exacts, mélangés. Une adresse n'y figure qu'une fois. */
export function choisir<M extends MagasinConnu>(
  magasins: M[],
  choix: Choix,
  groupes: ReglageGroupes,
  aujourdhui: string,
  hasard: (n: number) => number,
  google: ReadonlySet<string>,
): { magasin: M; groupes: Groupe[] }[] {
  const enseignes = new Set(choix.enseignes);
  const vus = new Set<string>();
  const retenus: { magasin: M; groupes: Groupe[] }[] = [];
  for (const m of magasins) {
    const adresse = m.email.trim().toLowerCase();
    if (!recevable(m) || vus.has(adresse) || !enseignes.has(enseigneDe(m))) continue;
    const siens = groupesDe(m, google);
    const vue = { groupes: siens, decembre: contacteEnDecembre(m.jourEnvoi), dernier: m.dernierEnvoi ? aParis(new Date(m.dernierEnvoi)).jour : "" };
    if (ecart(vue, choix, groupes, aujourdhui)) continue;
    vus.add(adresse);
    retenus.push({ magasin: m, groupes: siens });
  }
  const tires = melanger(retenus, hasard);
  if (choix.maximum === null || choix.maximum >= tires.length) return tires;
  // Autant de « Petite dose » que dans le bilan affiché : le nombre de jours annoncé reste juste.
  const enDose = (r: { groupes: Groupe[] }) => groupeQuiDecide(r.groupes, groupes).mode === "Petite dose";
  const part = partDesDoses(tires.filter(enDose).length, tires.length, choix.maximum);
  const places = { dose: part, normal: choix.maximum - part };
  return tires.filter((r) => places[enDose(r) ? "dose" : "normal"]-- > 0);
}

/* ---------- Lot du jour ---------- */

export type EnAttente = { ordre: number; groupes: Groupe[] };
/**
 * Prochains destinataires, dans l'ordre figé. Le réglage des groupes DU JOUR s'applique : un groupe mis en pause attend, et
 * les groupes en « Petite dose » se partagent les places de `doseDuJour`, à tour de rôle. Elles sont servies en premier : sinon
 * des magasins en « Petite dose » s'accumuleraient à la fin, et l'envoi durerait plus que les jours annoncés.
 */
export function choisirLot<T extends EnAttente>(attente: T[], places: number, reglage: ReglageGroupes): T[] {
  const tries = [...attente].sort((a, b) => a.ordre - b.ordre);
  const decisions = new Map(tries.map((m) => [m, groupeQuiDecide(m.groupes, reglage)]));
  const files = NOMS_GROUPES.map((g) =>
    tries.filter((m) => decisions.get(m)!.mode === "Petite dose" && decisions.get(m)!.groupe === g),
  );
  const doses: T[] = [];
  const dose = Math.min(doseDuJour(places), places);
  for (let rang = 0; doses.length < dose && files.some((file) => rang < file.length); rang++) {
    for (const file of files) if (rang < file.length && doses.length < dose) doses.push(file[rang]);
  }
  const permises = new Set(doses);
  let actifs = places - doses.length;
  return tries.filter((m) => permises.has(m) || (decisions.get(m)!.mode === "Actif" && actifs-- > 0));
}

/* ---------- Frein automatique ---------- */

export type Resultats = { envoyes: number; arrives: number; rejets: number; plaintes: number; desinscrits: number; clics: number };
const SEUILS = { rejetsLot: 0.03, rejetsLotMin: 3, rejetsCumul: 0.02, cumulDes: 500, plaintes: 0.001, plaintesMin: 2 };
const taux = (n: number, sur: number) => `${((n / sur) * 100).toLocaleString("fr-FR", { maximumFractionDigits: 2 })}\u00a0%`;
/** Raison d'arrêter l'envoi, ou null. `lots` : lots partis depuis la dernière reprise ; le dernier est celui à contrôler. */
export function frein(lots: Resultats[]): string | null {
  const dernier = lots.at(-1);
  if (!dernier) return null;
  if (!(dernier.envoyes > 0)) return "Les résultats du dernier lot sont absents ou illisibles.";
  const cumul = lots.reduce((t, l) => ({ envoyes: t.envoyes + l.envoyes, rejets: t.rejets + l.rejets, plaintes: t.plaintes + l.plaintes }), {
    envoyes: 0, rejets: 0, plaintes: 0,
  });
  const chiffres = (r: { envoyes: number; rejets: number }) => `${r.rejets} sur ${r.envoyes}, soit ${taux(r.rejets, r.envoyes)}`;
  if (dernier.rejets >= SEUILS.rejetsLotMin && dernier.rejets >= dernier.envoyes * SEUILS.rejetsLot) return `Trop de rejets définitifs sur le dernier lot : ${chiffres(dernier)}.`;
  if (cumul.envoyes >= SEUILS.cumulDes && cumul.rejets > cumul.envoyes * SEUILS.rejetsCumul) return `Trop de rejets définitifs depuis le début : ${chiffres(cumul)}.`;
  for (const r of [dernier, cumul]) {
    if (r.plaintes >= SEUILS.plaintesMin && r.plaintes >= r.envoyes * SEUILS.plaintes) {
      return `Trop de plaintes : ${r.plaintes} sur ${r.envoyes}, soit ${taux(r.plaintes, r.envoyes)}.`;
    }
  }
  return null;
}

/* ---------- Verrou d'envoi réel ---------- */

/** Identifiant technique : préfixe DEMO posé par le script. */
const idDemo = (id: string) => /^\s*demo/i.test(id);
/** Nom affiché ou saisi : « DEMO », « Démo », « démo »… en premier mot. « Démonte-pneu » n'en est pas un. */
export const nomDemo = (nom: string) => /^demo\b/.test(normaliser(nom));
export type OffreAVerifier = { id: string; statut: string; produits: { id: string; nom: string }[] };
/**
 * Un envoi à de vrais magasins n'est possible que si TOUT est vrai. Rend les raisons du blocage ; vide : verrou ouvert.
 * `attendu` : « Brouillon » au moment de valider (la validation ouvre l'offre), « Ouverte » pour chaque lot.
 */
export function raisonsDuVerrou(
  env: { VERCEL_ENV?: string; OFFRES_ENVOI_REEL?: string; OFFRES_ENVOI_DEPUIS?: string },
  maintenant: Date,
  offre?: { offre: OffreAVerifier; attendu: "Brouillon" | "Ouverte" },
): string[] {
  const raisons: string[] = [];
  if (env.VERCEL_ENV !== "production") raisons.push("environnement");
  if (env.OFFRES_ENVOI_REEL !== "oui") raisons.push("interrupteur");
  const depuis = env.OFFRES_ENVOI_DEPUIS ?? "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(depuis) || Number.isNaN(Date.parse(depuis)) || aParis(maintenant).jour < depuis) raisons.push("date");
  if (offre) {
    const { offre: o, attendu } = offre;
    if (o.statut !== attendu || !o.produits.length) raisons.push("offre");
    if (idDemo(o.id) || o.produits.some((p) => idDemo(p.id) || nomDemo(p.nom))) raisons.push("demo");
  }
  return raisons;
}
