import { DetailCommande } from "@/components/gestion/detail-commande";
import { Introuvable, PageGestion } from "@/components/gestion/page";
import { NUMERO_RE } from "@/lib/offres/jetons";
import { stockage } from "@/lib/offres/stockage";

export const instant = false;

export default function CommandePage({ params }: PageProps<"/gestion/commandes/[numero]">) {
  return (
    <PageGestion
      contenu={async () => {
        const { numero } = await params;
        const commande = NUMERO_RE.test(numero) ? await stockage.lireCommande(numero) : null;
        return { page: commande ? <DetailCommande recue={commande} /> : <Introuvable>Cette commande est introuvable.</Introuvable> };
      }}
    />
  );
}
