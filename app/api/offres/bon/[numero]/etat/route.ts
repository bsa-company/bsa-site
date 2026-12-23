import type { NextRequest } from "next/server";
import { repondre } from "@/lib/offres/acces";
import { lireCommande } from "@/lib/offres/donnees";
import { jetonValide, NUMERO_RE } from "@/lib/offres/jetons";

/** GET …/etat?j=JETON : le bon est-il parti par mail ? Rien d'autre sur la commande. */
export const maxDuration = 30;

export async function GET(requete: NextRequest, { params }: RouteContext<"/api/offres/bon/[numero]/etat">) {
  const { numero } = await params;
  try {
    if (!NUMERO_RE.test(numero) || !jetonValide(numero, requete.nextUrl.searchParams.get("j"))) return repondre({ ok: false }, 404);
    return repondre({ ok: true, mail: (await lireCommande(numero)).valeur?.mailMagasin ?? "" });
  } catch {
    return repondre({ ok: false }, 502);
  }
}
