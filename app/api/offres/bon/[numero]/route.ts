import type { NextRequest } from "next/server";
import { estConnecte } from "@/lib/offres/acces";
import { lireCommande } from "@/lib/offres/donnees";
import { nomDuBon } from "@/lib/offres/format";
import { jetonValide, NUMERO_RE } from "@/lib/offres/jetons";
import { pdfBon } from "@/lib/offres/pdf/bon";
import { refusPdf, reponsePdf } from "@/lib/offres/reponse-pdf";

/** GET /api/offres/bon/CMD-2026-0001?j=JETON : bon de commande. Lien signé du magasin, ou session de /gestion. */
export const maxDuration = 60;

export async function GET(requete: NextRequest, { params }: RouteContext<"/api/offres/bon/[numero]">) {
  const { numero } = await params;
  const introuvable = refusPdf(404, "Ce bon de commande est introuvable.");
  if (!NUMERO_RE.test(numero)) return introuvable;
  try {
    // Même réponse pour un numéro inconnu et un jeton faux.
    if (!jetonValide(numero, requete.nextUrl.searchParams.get("j")) && !(await estConnecte())) return introuvable;
    const { valeur: commande } = await lireCommande(numero);
    if (!commande) return introuvable;
    return reponsePdf(await pdfBon(commande), nomDuBon(numero), { telecharger: true });
  } catch (erreur) {
    console.error(`[offres] bon de commande : ${(erreur as Error)?.message}`);
    return refusPdf(502, "Le bon de commande est momentanément indisponible. Réessayez dans un instant.");
  }
}
