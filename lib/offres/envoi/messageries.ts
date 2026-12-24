import "server-only";
import { Resolver } from "node:dns/promises";
import path from "node:path";
import { domainToASCII, pathToFileURL } from "node:url";
import { mode } from "./brevo";
import { domaineDe, estDomaineGoogleFixe } from "./regles";

/**
 * Domaines dont la messagerie est chez Google, d'après leurs serveurs de réception (MX). Un domaine en erreur est redemandé
 * par DNS, puis en HTTPS à dns.google : seul le nom de domaine sort, jamais une adresse, et aucun nom n'entre dans les
 * journaux. Avec OFFRES_BREVO=memoire, ni vrai DNS ni vrai HTTPS : tout est simulé (tests/offres/faux-dns.mjs).
 */
type Mx = (domaine: string) => Promise<{ exchange: string }[]>;
type Https = (url: string) => Promise<Response>;
type Reseau = { mx: Mx; https: Https };
/** Plus, le DNS de Vercel ne suit pas. */
const EN_MEME_TEMPS = 8;
const DELAI_MS = 3000;
const DELAI_HTTPS_MS = 4000;
const REPIT_MS = 300;
/** Au-delà de cette part d'erreurs, c'est le DNS qui est en panne, pas les domaines. */
const PART_PANNE = 0.3;
/** Une case du Sheet contient 50 000 caractères au plus. */
const LONGUEUR_MAX = 45_000;
const globale = globalThis as typeof globalThis & { __offresMx?: Promise<Mx>; __offresHttps?: Promise<Https> };

async function reseau(): Promise<Reseau> {
  if (mode() === "reel") {
    const dns = new Resolver({ timeout: DELAI_MS, tries: 1 });
    return {
      mx: (domaine) => dns.resolveMx(domaine),
      https: (url) => fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(DELAI_HTTPS_MS) }),
    };
  }
  const simule = () => import(/* turbopackIgnore: true */ pathToFileURL(path.join(/* turbopackIgnore: true */ process.cwd(), "tests/offres/faux-dns.mjs")).href);
  globale.__offresMx ??= simule().then(({ creerMx }) => creerMx());
  globale.__offresHttps ??= simule().then(({ creerHttps }) => creerHttps());
  return { mx: await globale.__offresMx, https: await globale.__offresHttps };
}

/** Un code seulement : le message d'une erreur DNS contient le nom du domaine. */
class Echec extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}
const codeDe = (erreur: unknown) => {
  const { code, name } = (erreur ?? {}) as { code?: unknown; name?: unknown };
  if (name === "TimeoutError") return "HTTPS_DELAI";
  return typeof code === "string" && /^[A-Z][A-Z0-9_]{1,30}$/.test(code) ? code : "AUTRE";
};

/** Réponses certaines : le domaine n'existe pas, n'a pas de MX, ou son nom est impossible. */
const SANS_MX = new Set(["ENOTFOUND", "ENODATA", "EBADNAME"]);
async function parDns(mx: Mx, nom: string): Promise<string[]> {
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  try {
    const trop = new Promise<never>((_, refuser) => (minuteur = setTimeout(() => refuser(new Echec("ETIMEOUT")), DELAI_MS)));
    return (await Promise.race([mx(nom), trop])).map(({ exchange }) => exchange);
  } catch (erreur) {
    if (SANS_MX.has(codeDe(erreur))) return [];
    throw erreur;
  } finally {
    clearTimeout(minuteur);
  }
}
const TYPE_MX = 15;
async function parHttps(https: Https, nom: string): Promise<string[]> {
  const reponse = await https(`https://dns.google/resolve?name=${encodeURIComponent(nom)}&type=MX`);
  if (reponse.status !== 200) throw new Echec(`HTTPS_${reponse.status}`);
  const lu = (await reponse.json().catch((erreur) => {
    throw (erreur as Error)?.name === "TimeoutError" ? erreur : new Echec("HTTPS_ILLISIBLE");
  })) as { Status?: unknown; Answer?: { type?: unknown; data?: unknown }[] } | null;
  if (lu?.Status === 3) return [];
  if (lu?.Status !== 0) throw new Echec(`HTTPS_STATUS_${Number.isInteger(lu?.Status) ? lu!.Status : "INCONNU"}`);
  // « 10 aspmx.l.google.com. » : priorité, puis serveur.
  return (Array.isArray(lu.Answer) ? lu.Answer : []).filter((r) => r?.type === TYPE_MX).map((r) => String(r.data).trim().split(/\s+/).at(-1)!);
}

const MX_GOOGLE = /(^|\.)google(mail)?\.com\.?$/i;
/** DNS, DNS de nouveau après un répit, puis HTTPS. `noter` reçoit le code de chaque échec. */
async function verifier({ mx, https }: Reseau, domaine: string, noter: (code: string) => void): Promise<"google" | "autre" | "erreur"> {
  const nom = domainToASCII(domaine);
  if (!nom) return "autre";
  const essais = [
    () => parDns(mx, nom),
    () => new Promise((suite) => setTimeout(suite, REPIT_MS)).then(() => parDns(mx, nom)),
    () => parHttps(https, nom),
  ];
  for (const essai of essais) {
    try {
      return (await essai()).some((serveur) => MX_GOOGLE.test(serveur)) ? "google" : "autre";
    } catch (erreur) {
      noter(codeDe(erreur));
    }
  }
  return "erreur";
}

export function lireDomainesGoogle(texte: string | undefined): ReadonlySet<string> {
  try {
    const lu: unknown = JSON.parse(texte || "[]");
    return new Set(Array.isArray(lu) ? lu.filter((d) => typeof d === "string") : []);
  } catch {
    return new Set();
  }
}

/** Avancement gardé dans le Sheet entre deux étapes. `curseur` : dernier domaine vérifié, dans l'ordre alphabétique. */
type Avancement = { numero: string; curseur: string; faits: number; erreurs: number; google: string[] };
const lireAvancement = (texte: string | undefined, numero: string): Avancement => {
  try {
    const lu = JSON.parse(texte || "null") as Avancement | null;
    if (lu?.numero === numero) return lu;
  } catch {
    // Illisible : la vérification recommence.
  }
  return { numero, curseur: "", faits: 0, erreurs: 0, google: [] };
};

export type EtapeMessageries = {
  faits: number;
  total: number;
  /** À noter dans le Sheet : l'avancement, ou la liste finale. */
  reglage: { cle: "messageries" | "domainesgoogle"; valeur: string } | null;
  finie: boolean;
  /** L'ancienne liste est gardée : panne DNS générale, ou liste trop longue pour le Sheet. */
  avis: "" | "panne" | "trop";
};
/** Vérifie les domaines suivants jusqu'à `limite`, au moins 8, et n'écrit rien. */
export async function avancerMessageries(emails: string[], reglages: Record<string, string>, numero: string, limite: number): Promise<EtapeMessageries> {
  const avant = lireAvancement(reglages.messageries, numero);
  const connus = lireDomainesGoogle(reglages.domainesgoogle);
  const restants = [...new Set(emails.map(domaineDe))].filter((d) => d && !estDomaineGoogleFixe(d) && d > avant.curseur).sort();
  const acces = await reseau();
  const codes: Record<string, number> = {};
  const noter = (code: string) => void (codes[code] = (codes[code] ?? 0) + 1);
  const google = new Set(avant.google);
  let { erreurs } = avant;
  let suivant = 0;
  // Un domaine commencé est toujours fini : les domaines vérifiés se suivent.
  const travailler = async () => {
    while (suivant < restants.length && (suivant < EN_MEME_TEMPS || Date.now() < limite)) {
      const domaine = restants[suivant++];
      const resultat = await verifier(acces, domaine, noter);
      if (resultat === "erreur") erreurs++;
      if (resultat === "google" || (resultat === "erreur" && connus.has(domaine))) google.add(domaine);
    }
  };
  await Promise.all(Array.from({ length: EN_MEME_TEMPS }, travailler));
  const detail = Object.entries(codes).map(([code, nombre]) => `${code} ${nombre}`).join(", ");
  if (detail) console.warn(`[offres] messageries : ${suivant} domaines vérifiés, ${erreurs - avant.erreurs} sans réponse ; échecs par code : ${detail}`);

  const faits = avant.faits + suivant;
  const total = avant.faits + restants.length;
  const liste = [...google].sort();
  const valeur = JSON.stringify(liste);
  const finie = suivant === restants.length;
  if (finie && erreurs > total * PART_PANNE) return { faits, total, reglage: null, finie, avis: "panne" };
  if (valeur.length >= LONGUEUR_MAX) return { faits, total, reglage: null, finie: true, avis: "trop" };
  if (finie) return { faits, total, reglage: { cle: "domainesgoogle", valeur }, finie, avis: "" };
  const avancement: Avancement = { numero, curseur: restants[suivant - 1], faits, erreurs, google: liste };
  return { faits, total, reglage: { cle: "messageries", valeur: JSON.stringify(avancement) }, finie, avis: "" };
}
