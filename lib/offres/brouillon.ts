import "server-only";
import { stockage } from "./stockage";
import type { OffreGestion } from "./types";

/** Le seul brouillon, remis à jour avec les produits cochés du moment. null : aucun produit coché. */
export async function brouillonAJour(): Promise<OffreGestion | null> {
  const cree = await stockage.creerOffre();
  if (cree.ok) return stockage.lireOffreGestion(cree.id);
  if (cree.erreur === "vide") return null;
  throw new Error(cree.erreur);
}
