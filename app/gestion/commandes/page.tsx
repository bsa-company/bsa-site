import { ListeCommandes } from "@/components/gestion/liste-commandes";
import { PageGestion } from "@/components/gestion/page";
import { stockage } from "@/lib/offres/stockage";

export const instant = false;

export default function CommandesPage() {
  return (
    <PageGestion
      contenu={async () => {
        const { commandes, aTraiter } = await stockage.lireCommandes();
        return { aTraiter, page: <ListeCommandes recues={commandes} /> };
      }}
    />
  );
}
