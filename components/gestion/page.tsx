import { Suspense, type ReactNode } from "react";
import { exigerSession } from "@/lib/offres/acces";
import { EnTeteGestion } from "./en-tete";

/**
 * Chaque page de gestion passe par ici. La page elle-même ne contient AUCUNE donnée : elle s'affiche tout de suite
 * (squelette, ou données déjà connues de l'onglet), et ses données viennent des routes /api/gestion/*, qui vérifient
 * chacune la session. La page la vérifie aussi, en plus du premier tri de proxy.ts.
 */
export function PageGestion({ onglet, children }: { onglet: "offres" | "commandes"; children: ReactNode }) {
  return (
    <>
      <EnTeteGestion onglet={onglet} />
      {children}
      <Suspense fallback={null}>
        <Session />
      </Suspense>
    </>
  );
}

async function Session() {
  await exigerSession();
  return null;
}
