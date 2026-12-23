import { Suspense } from "react";
import { ModifierProduit, SqueletteFormulaire } from "@/components/gestion/formulaire-produit";
import { PageGestion } from "@/components/gestion/page";

export default function ModifierProduitPage() {
  return (
    <PageGestion onglet="offres">
      <Suspense fallback={<SqueletteFormulaire titrePage="Modifier le produit" />}>
        <ModifierProduit />
      </Suspense>
    </PageGestion>
  );
}
