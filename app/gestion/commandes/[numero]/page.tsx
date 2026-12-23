import { Suspense } from "react";
import { PageCommande, SqueletteCommande } from "@/components/gestion/detail-commande";
import { PageGestion } from "@/components/gestion/page";

/** Le numéro est lu dans le navigateur : la page, sans donnée, est la même pour toutes les commandes. */
export default function CommandePage() {
  return (
    <PageGestion onglet="commandes">
      <Suspense fallback={<SqueletteCommande />}>
        <PageCommande />
      </Suspense>
    </PageGestion>
  );
}
