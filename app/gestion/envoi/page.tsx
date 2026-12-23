import { redirect } from "next/navigation";
import { PageGestion } from "@/components/gestion/page";
import { Preparer } from "@/components/gestion/preparer";
import { brouillonAJour } from "@/lib/offres/brouillon";

export const instant = false;

export default function EnvoiPage() {
  return (
    <PageGestion
      contenu={async () => {
        const offre = await brouillonAJour();
        if (!offre) redirect("/gestion");
        return { page: <Preparer offre={offre} /> };
      }}
    />
  );
}
