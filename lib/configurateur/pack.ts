import { PRODUITS, QUANTITE_MAX, produitByKey, zoneOf, type PlacementKey, type ProduitKey } from "@/lib/configurateur/produits";

/**
 * Pack transmis du configurateur au formulaire de devis de /entreprises, dans l'URL :
 * `?pack=mug-face-50_tshirt-coeur-100` (produit-emplacement-quantité ; quantité 0 = « à préciser »).
 * Caractères choisis pour rester lisibles dans l'URL (aucun encodage nécessaire).
 */
export type PackItem = { product: ProduitKey; placement: PlacementKey; quantity: number };

export function encodePack(items: PackItem[]): string {
  return items.map((item) => `${item.product}-${item.placement}-${item.quantity}`).join("_");
}

export function decodePack(value: string | null): PackItem[] {
  if (!value) return [];
  const items: PackItem[] = [];
  for (const part of value.split("_").slice(0, PRODUITS.length)) {
    const [key, placementKey, rawQuantity] = part.split("-");
    const produit = produitByKey(key ?? "");
    if (!produit || items.some((item) => item.product === produit.key)) continue;
    const quantity = Math.min(QUANTITE_MAX, Math.max(0, Number.parseInt(rawQuantity ?? "0", 10) || 0));
    items.push({ product: produit.key as ProduitKey, placement: zoneOf(produit, placementKey).key, quantity });
  }
  return items;
}
