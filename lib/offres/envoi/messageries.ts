import "server-only";
import { Resolver } from "node:dns/promises";
import path from "node:path";
import { domainToASCII, pathToFileURL } from "node:url";
import { mode } from "./brevo";
import { domaineDe, estDomaineGoogleFixe } from "./regles";

/**
 * Domaines dont la messagerie est chez Google, d'après leurs serveurs de réception (MX). Avec OFFRES_BREVO=memoire, aucun
 * vrai DNS : un résolveur simulé (tests/offres/faux-dns.mjs).
 */
type Mx = (domaine: string) => Promise<{ exchange: string }[]>;
const EN_MEME_TEMPS = 40;
const DELAI_MS = 3000;
/** Au-delà de cette part d'erreurs, c'est le DNS qui est en panne, pas les domaines. */
const PART_PANNE = 0.3;
/** Une case du Sheet contient 50 000 caractères au plus. */
const LONGUEUR_MAX = 45_000;
const globale = globalThis as typeof globalThis & { __offresMx?: Promise<Mx> };

async function resolveur(): Promise<Mx> {
  if (mode() === "reel") {
    const dns = new Resolver({ timeout: DELAI_MS, tries: 1 });
    return (domaine) => dns.resolveMx(domaine);
  }
  globale.__offresMx ??= (async () => {
    const fichier = path.join(/* turbopackIgnore: true */ process.cwd(), "tests/offres/faux-dns.mjs");
    return (await import(/* turbopackIgnore: true */ pathToFileURL(fichier).href)).creerMx();
  })();
  return globale.__offresMx;
}

const MX_GOOGLE = /(^|\.)google(mail)?\.com\.?$/i;
/** Réponses certaines : le domaine n'existe pas, n'a pas de MX, ou son nom est impossible. */
const SANS_MX = new Set(["ENOTFOUND", "ENODATA", "EBADNAME"]);
async function verifier(mx: Mx, domaine: string): Promise<"google" | "autre" | "erreur"> {
  const nom = domainToASCII(domaine);
  if (!nom) return "autre";
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  try {
    const trop = new Promise<never>((_, refuser) => (minuteur = setTimeout(() => refuser(new Error("délai")), DELAI_MS)));
    return (await Promise.race([mx(nom), trop])).some(({ exchange }) => MX_GOOGLE.test(exchange)) ? "google" : "autre";
  } catch (erreur) {
    return SANS_MX.has((erreur as { code?: string })?.code ?? "") ? "autre" : "erreur";
  } finally {
    clearTimeout(minuteur);
  }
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
/** Vérifie les domaines suivants jusqu'à `limite`, au moins 40, et n'écrit rien. */
export async function avancerMessageries(emails: string[], reglages: Record<string, string>, numero: string, limite: number): Promise<EtapeMessageries> {
  const avant = lireAvancement(reglages.messageries, numero);
  const connus = lireDomainesGoogle(reglages.domainesgoogle);
  const restants = [...new Set(emails.map(domaineDe))].filter((d) => d && !estDomaineGoogleFixe(d) && d > avant.curseur).sort();
  const mx = await resolveur();
  const google = new Set(avant.google);
  let { erreurs } = avant;
  let suivant = 0;
  // Un domaine commencé est toujours fini : les domaines vérifiés se suivent.
  const travailler = async () => {
    while (suivant < restants.length && (suivant < EN_MEME_TEMPS || Date.now() < limite)) {
      const domaine = restants[suivant++];
      const resultat = await verifier(mx, domaine);
      if (resultat === "erreur") erreurs++;
      if (resultat === "google" || (resultat === "erreur" && connus.has(domaine))) google.add(domaine);
    }
  };
  await Promise.all(Array.from({ length: EN_MEME_TEMPS }, travailler));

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
