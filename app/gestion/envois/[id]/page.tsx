import { Suspense } from "react";
import { PageEnvoiSuivi, SqueletteEnvois } from "@/components/gestion/envois";
import { PageGestion } from "@/components/gestion/page";

/** L'identifiant est lu dans le navigateur : la page, sans donnée, est la même pour tous les envois. */
export default function Page() {
  return (
    <PageGestion onglet="envois">
      <Suspense fallback={<SqueletteEnvois />}>
        <PageEnvoiSuivi />
      </Suspense>
    </PageGestion>
  );
}
