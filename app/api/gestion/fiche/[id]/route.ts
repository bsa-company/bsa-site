import { refus } from "@/lib/offres/acces";
import { pdfOffre } from "@/lib/offres/expedition";
import { refusPdf, reponsePdf } from "@/lib/offres/reponse-pdf";
import { stockage } from "@/lib/offres/stockage";

/** GET /api/gestion/fiche/ID_PRODUIT : fiche PDF d'un produit enregistré. */
export const maxDuration = 60;

export async function GET(requete: Request, { params }: RouteContext<"/api/gestion/fiche/[id]">) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  const { id } = await params;
  try {
    const produit = (await stockage.lireGestion()).produits.find((p) => p.id === id);
    if (!produit) return refusPdf(404, "Ce produit est introuvable.");
    return reponsePdf(await pdfOffre({ produits: [produit] }), "BSA_Fiche_produit.pdf");
  } catch {
    return refusPdf(502, "La fiche est momentanément indisponible. Réessayez dans un instant.");
  }
}
