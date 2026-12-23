import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Apercu } from "@/components/gestion/apercu";
import { Recharger } from "@/components/gestion/recharger";
import { Chargement, EnTete, PiedDePage } from "@/components/offres/cadre";
import { exigerSession } from "@/lib/offres/acces";
import { brouillonAJour } from "@/lib/offres/brouillon";

export const instant = false;

/** Aperçu de la page de commande : les produits cochés, sans possibilité de commander. */
export default function ApercuPage() {
  return (
    <Suspense fallback={<Chargement />}>
      <Contenu />
    </Suspense>
  );
}

async function Contenu() {
  await exigerSession();
  const offre = await brouillonAJour().catch(() => undefined);
  if (offre === undefined) return <Recharger />;
  if (!offre) redirect("/gestion");
  return (
    <>
      <div role="region" aria-label="Aperçu" className="bg-noir px-4 py-3 text-center type-small text-white">
        Aperçu en lecture seule&nbsp;: aucune commande possible.
      </div>
      <EnTete magasin="Nom du magasin" />
      <Apercu produits={offre.produits} />
      <div className="mt-auto pb-[calc(81px+env(safe-area-inset-bottom))]">
        <PiedDePage />
      </div>
    </>
  );
}
