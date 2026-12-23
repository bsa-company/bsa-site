import { ListeOffres } from "@/components/gestion/liste-offres";
import { PageGestion } from "@/components/gestion/page";

export default function GestionPage() {
  return (
    <PageGestion onglet="offres">
      <ListeOffres />
    </PageGestion>
  );
}
