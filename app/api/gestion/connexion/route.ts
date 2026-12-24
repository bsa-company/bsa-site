import { cookies } from "next/headers";
import {
  accesConfigure, cleDEssai, COOKIE, memeOrigine, motDePasseJuste, reglagesCookie, repondre, valeurDeSession,
} from "@/lib/offres/acces";
import { apres } from "@/lib/offres/cache";
import { prechauffer } from "@/lib/offres/donnees";
import { stockage } from "@/lib/offres/stockage";

/**
 * POST /api/gestion/connexion { motDePasse }. L'essai est compté AVANT la vérification, par adresse et pour tous les
 * serveurs (CacheService du script). Mot de passe faux et adresse bloquée : même réponse. Compteur injoignable : refus.
 */
export const maxDuration = 30;

const INCORRECT = { ok: false, erreur: "incorrect" };

export async function POST(requete: Request) {
  if (!memeOrigine(requete)) return repondre({ ok: false, erreur: "origine" }, 403);
  let motDePasse: unknown;
  try {
    motDePasse = JSON.parse((await requete.text()).slice(0, 4096)).motDePasse;
  } catch {
    return repondre(INCORRECT, 401);
  }
  if (!accesConfigure()) {
    console.error("[offres] OFFRES_GESTION_HASH ou OFFRES_SESSION_SECRET absent : npm run offres:mot-de-passe");
    return repondre({ ok: false, erreur: "serveur" }, 503);
  }
  if (typeof motDePasse !== "string" || !motDePasse || motDePasse.length > 500) return repondre(INCORRECT, 401);
  try {
    const cle = cleDEssai(requete);
    if (await stockage.compterEssai(cle)) return repondre(INCORRECT, 401);
    if (!(await motDePasseJuste(motDePasse))) return repondre(INCORRECT, 401);
    (await cookies()).set(COOKIE, valeurDeSession(), reglagesCookie);
    apres(() => stockage.effacerEssais(cle));
    prechauffer();
    return repondre({ ok: true });
  } catch {
    return repondre({ ok: false, erreur: "serveur" }, 502);
  }
}
