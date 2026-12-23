import { FormulaireProduit } from "@/components/gestion/formulaire-produit";
import { PageGestion } from "@/components/gestion/page";
import { SAISIE_VIDE } from "@/lib/offres/schema-gestion";

export const instant = false;

export default function NouveauProduitPage() {
  return <PageGestion contenu={async () => ({ page: <FormulaireProduit id={null} enregistre={SAISIE_VIDE} /> })} />;
}
