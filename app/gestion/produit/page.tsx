import { NouveauProduit } from "@/components/gestion/formulaire-produit";
import { PageGestion } from "@/components/gestion/page";

export default function NouveauProduitPage() {
  return (
    <PageGestion onglet="offres">
      <NouveauProduit />
    </PageGestion>
  );
}
