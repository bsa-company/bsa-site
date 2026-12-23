import type { NextRequest } from "next/server";
import { estConnecte } from "@/lib/offres/acces";
import { pdfOffre } from "@/lib/offres/expedition";
import { PDF_OFFRE } from "@/lib/offres/format";
import { refusPdf, reponsePdf } from "@/lib/offres/reponse-pdf";
import { lireOffreEnCache, stockage } from "@/lib/offres/stockage";
import { CODE_RE } from "@/lib/offres/types";

/**
 * GET /api/offres/pdf/ID_OFFRE/BSA_Offres_de_la_semaine.pdf : toutes les fiches d'une offre. Public avec l'identifiant
 * aléatoire d'une offre OUVERTE (pièce jointe lue par Brevo au jour 3) ; un brouillon demande la session de /gestion.
 */
export const maxDuration = 60;

export async function GET(requete: NextRequest, { params }: RouteContext<"/api/offres/pdf/[id]/BSA_Offres_de_la_semaine.pdf">) {
  const { id } = await params;
  const introuvable = refusPdf(404, "Ce document est introuvable.");
  if (!CODE_RE.test(id)) return introuvable;
  const telecharger = requete.nextUrl.searchParams.has("telecharger");
  try {
    if (await estConnecte()) {
      const offre = await stockage.lireOffreGestion(id);
      return offre?.produits.length ? reponsePdf(await pdfOffre(offre), PDF_OFFRE, { telecharger }) : introuvable;
    }
    const offre = await lireOffreEnCache(id);
    if (offre?.statut !== "Ouverte" || !offre.produits.length) return introuvable;
    return reponsePdf(await pdfOffre(offre), PDF_OFFRE, { telecharger });
  } catch (erreur) {
    console.error(`[offres] PDF de l'offre : ${(erreur as Error)?.message}`);
    return refusPdf(502, "Le document est momentanément indisponible. Réessayez dans un instant.");
  }
}
