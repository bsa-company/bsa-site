import type { NextRequest } from "next/server";
import { repondre } from "@/lib/offres/acces";
import { lireMagasin, lireOffre } from "@/lib/offres/donnees";
import { CODE_RE } from "@/lib/offres/types";

/**
 * GET /api/offres/offre?o=ID_OFFRE&m=CODE_MAGASIN : l'offre et le magasin à jour, pour une page déjà ouverte. Même règle que
 * la page : sans offre ET magasin reconnus, rien ne sort.
 */
export const maxDuration = 30;

export async function GET(requete: NextRequest) {
  const [o, m] = ["o", "m"].map((cle) => requete.nextUrl.searchParams.get(cle) ?? "");
  if (!CODE_RE.test(o) || !CODE_RE.test(m)) return repondre({ ok: false }, 404);
  try {
    const [offre, magasin] = await Promise.all([lireOffre(o), lireMagasin(m)]);
    if (!offre.valeur || !magasin.valeur) return repondre({ ok: false }, 404);
    return repondre({ ok: true, offre: offre.valeur, magasin: magasin.valeur, perime: offre.perime || magasin.perime });
  } catch {
    return repondre({ ok: false }, 502);
  }
}
