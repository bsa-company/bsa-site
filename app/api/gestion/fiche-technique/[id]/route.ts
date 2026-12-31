import { refus } from "@/lib/offres/acces";
import { FicheInconnue, lireFiche, NOM_FICHE } from "@/lib/offres/fiches-techniques";
import { refusPdf, reponsePdf } from "@/lib/offres/reponse-pdf";
import { PHOTO_RE } from "@/lib/offres/types";

/** GET /api/gestion/fiche-technique/ID : fiche technique, y compris avant l'enregistrement du produit. */
export const maxDuration = 60;

export async function GET(requete: Request, { params }: RouteContext<"/api/gestion/fiche-technique/[id]">) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  const { id } = await params;
  if (!PHOTO_RE.test(id)) return refusPdf(404, "Cette fiche technique est introuvable.");
  try {
    return reponsePdf(await lireFiche(id, true), NOM_FICHE);
  } catch (erreur) {
    if (erreur instanceof FicheInconnue) return refusPdf(404, "Cette fiche technique est introuvable.");
    return refusPdf(502, "La fiche technique est momentanément indisponible. Réessayez dans un instant.");
  }
}
