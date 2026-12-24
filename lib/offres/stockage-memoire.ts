import "server-only";
import path from "node:path";
import { pathToFileURL } from "node:url";

/**
 * `OFFRES_STOCKAGE=memoire`, jamais en ligne (voir stockage.ts) : le VRAI script apps-script/offres/Code.gs
 * s'exécute sur de faux services Google en mémoire (tests/offres/faux-google.mjs). Rien ne sort de l'ordinateur, aucun
 * mail ne part, tout est perdu à l'arrêt. Les vrais verrous et la vraie écriture se testent avec le vrai Google.
 *
 * Avec OFFRES_MEMOIRE_URL (localhost seulement), la mémoire vit dans `npm run mock:offres`, que les tests pilotent.
 * OFFRES_LATENCE_MS=2500 : attente ajoutée à chaque appel, comme le vrai script (2 à 3 s).
 */
const SECRET = "secret-de-test-assez-long-0123456789";
type Google = { poster(corps: unknown): unknown; etat: { mails: { to: string; subject: string }[] } };

/** Sur `globalThis` : la page et les routes sont des modules distincts en développement. */
const globale = globalThis as typeof globalThis & { __offresMemoire?: Promise<Google> };

async function charger(): Promise<Google> {
  const fichier = path.join(/* turbopackIgnore: true */ process.cwd(), "tests/offres/faux-google.mjs");
  const { creerMemoire } = await import(/* turbopackIgnore: true */ pathToFileURL(fichier).href);
  return creerMemoire({ secret: SECRET });
}

/** La mémoire vit dans un faux script de CET ordinateur. */
export function memoireLocale(): boolean {
  try {
    return ["localhost", "127.0.0.1"].includes(new URL(process.env.OFFRES_MEMOIRE_URL ?? "").hostname);
  } catch {
    return false;
  }
}

/**
 * Préfixe des noms du cache (cache.ts). Vide en ligne. Avec le faux script, il change à chaque remise à zéro : le cache
 * d'un test n'est jamais relu par le suivant.
 */
export async function generationMemoire(): Promise<string> {
  const url = process.env.OFFRES_MEMOIRE_URL;
  if (process.env.OFFRES_STOCKAGE !== "memoire" || !url || !memoireLocale()) return "";
  return fetch(new URL("/__generation", url), { cache: "no-store" }).then((reponse) => reponse.text(), () => "");
}

export async function appelerMemoire(corps: Record<string, unknown>, delai: number): Promise<unknown> {
  const url = process.env.OFFRES_MEMOIRE_URL;
  if (url && !memoireLocale()) throw new Error("OFFRES_MEMOIRE_URL : localhost seulement");
  const latence = Number(process.env.OFFRES_LATENCE_MS) || 0;
  if (latence > 0) await new Promise((suite) => setTimeout(suite, latence));
  if (url) {
    const reponse = await fetch(url, {
      method: "POST",
      body: JSON.stringify({ ...corps, secret: SECRET }),
      cache: "no-store",
      signal: AbortSignal.timeout(delai),
    });
    return reponse.json();
  }
  const google = await (globale.__offresMemoire ??= charger());
  const avant = google.etat.mails.length;
  // Aller-retour en JSON, comme par le réseau.
  const reponse = JSON.parse(JSON.stringify(google.poster({ ...corps, secret: SECRET })));
  for (const mail of google.etat.mails.slice(avant)) console.log(`[offres, mémoire] mail gardé, non envoyé : ${mail.subject}`);
  return reponse;
}
