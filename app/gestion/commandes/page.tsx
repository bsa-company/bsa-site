import { ListeCommandes } from "@/components/gestion/liste-commandes";
import { PageGestion } from "@/components/gestion/page";

export default function CommandesPage() {
  return (
    <PageGestion onglet="commandes">
      <ListeCommandes />
    </PageGestion>
  );
}
