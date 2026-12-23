import { ListeOffres } from "@/components/gestion/liste-offres";
import { PageGestion } from "@/components/gestion/page";
import { stockage } from "@/lib/offres/stockage";

export const instant = false;

export default function GestionPage() {
  return (
    <PageGestion
      contenu={async () => {
        const { produits, illisibles, aTraiter } = await stockage.lireGestion();
        return { aTraiter, page: <ListeOffres recus={produits} illisibles={illisibles} /> };
      }}
    />
  );
}
