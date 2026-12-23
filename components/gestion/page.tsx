import { Suspense, type ReactNode } from "react";
import { conteneur, titre } from "@/components/offres/cadre";
import { exigerSession } from "@/lib/offres/acces";
import { cn } from "@/lib/utils";
import { EnTeteGestion } from "./en-tete";
import { Recharger } from "./recharger";

/** Chaque page de gestion passe par ici : session vérifiée d'abord, puis lecture, avec un message si le script est en panne. */
export function PageGestion({ contenu }: { contenu: () => Promise<{ page: ReactNode; aTraiter?: number }> }) {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-svh place-items-center" aria-busy="true">
          <p role="status" className="text-gris-600">
            Chargement…
          </p>
        </div>
      }
    >
      <Protegee contenu={contenu} />
    </Suspense>
  );
}

async function Protegee({ contenu }: Parameters<typeof PageGestion>[0]) {
  await exigerSession();
  let lu: Awaited<ReturnType<typeof contenu>> | null = null;
  try {
    lu = await contenu();
  } catch (erreur) {
    // `redirect()` et `notFound()` passent par une erreur marquée d'un `digest` : elle continue sa route.
    if (typeof (erreur as { digest?: unknown })?.digest === "string") throw erreur;
  }
  return (
    <>
      <EnTeteGestion aTraiter={lu?.aTraiter} />
      {lu ? lu.page : <Recharger />}
    </>
  );
}

export function Introuvable({ children }: { children: ReactNode }) {
  return (
    <main className={cn(conteneur, "py-16")}>
      <h1 className={titre}>{children}</h1>
    </main>
  );
}
