import { FicheInconnue, lireFiche, NOM_FICHE } from "@/lib/offres/fiches-techniques";
import { refusPdf, reponsePdf } from "@/lib/offres/reponse-pdf";
import { PHOTO_RE } from "@/lib/offres/types";

/**
 * GET /api/offres/fiche-technique/ID : adresse publique du mail et de la page de commande. Le script ne rend que les fiches
 * citées dans Produits ou Produits des offres. Une nouvelle fiche a un nouvel identifiant : cache d'un an.
 */
export const maxDuration = 60;

export async function GET(_requete: Request, { params }: RouteContext<"/api/offres/fiche-technique/[id]">) {
  const { id } = await params;
  if (!PHOTO_RE.test(id)) return refusPdf(404, "Cette fiche technique est introuvable.");
  try {
    return reponsePdf(await lireFiche(id), NOM_FICHE, { cache: "public, max-age=31536000, s-maxage=31536000, immutable" });
  } catch (erreur) {
    if (erreur instanceof FicheInconnue) return refusPdf(404, "Cette fiche technique est introuvable.");
    return refusPdf(502, "La fiche technique est momentanément indisponible. Réessayez dans un instant.");
  }
}
