import { FormulaireProduit } from "@/components/gestion/formulaire-produit";
import { Introuvable, PageGestion } from "@/components/gestion/page";
import { saisieDe } from "@/lib/offres/schema-gestion";
import { stockage } from "@/lib/offres/stockage";

export const instant = false;

export default function ModifierProduitPage({ params }: PageProps<"/gestion/produit/[id]">) {
  return (
    <PageGestion
      contenu={async () => {
        const { id } = await params;
        const { produits, aTraiter } = await stockage.lireGestion();
        const produit = produits.find((p) => p.id === id);
        return {
          aTraiter,
          page: produit ? <FormulaireProduit id={id} enregistre={saisieDe(produit)} /> : <Introuvable>Ce produit est introuvable.</Introuvable>,
        };
      }}
    />
  );
}
