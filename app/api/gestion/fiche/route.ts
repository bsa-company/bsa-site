import { refus } from "@/lib/offres/acces";
import { PAIEMENT_PAR_DEFAUT } from "@/lib/offres/calcul";
import { pdfOffre } from "@/lib/offres/expedition";
import { produitSaisiSchema } from "@/lib/offres/schema-gestion";
import { refusPdf, reponsePdf } from "@/lib/offres/reponse-pdf";

/** POST /api/gestion/fiche (formulaire, nouvel onglet) : fiche PDF du produit en cours de saisie, sans l'enregistrer. */
export const maxDuration = 60;

export async function POST(requete: Request) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  try {
    const lu = produitSaisiSchema.safeParse(JSON.parse(String((await requete.formData()).get("produit"))));
    if (!lu.success) return refusPdf(400, "Remplissez d'abord les champs obligatoires du produit.");
    return reponsePdf(await pdfOffre({ produits: [{ ...lu.data, paiement: PAIEMENT_PAR_DEFAUT }] }), "BSA_Fiche_produit.pdf");
  } catch {
    return refusPdf(502, "La fiche est momentanément indisponible. Réessayez dans un instant.");
  }
}
