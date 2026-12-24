import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Connexion } from "@/components/gestion/connexion";
import { Logo } from "@/components/layout/logo";
import { titre } from "@/components/offres/cadre";
import { estConnecte } from "@/lib/offres/acces";

/** Seule page de /gestion ouverte sans session. Colonne de 400 px, au centre de l'écran. */
export default function ConnexionPage() {
  return (
    <main className="m-auto w-full max-w-[440px] px-5 py-12">
      <Logo className="h-14" priority />
      <h1 className={`${titre} mt-10`}>Espace offres</h1>
      <Connexion />
      <Suspense fallback={null}>
        <DejaConnecte />
      </Suspense>
    </main>
  );
}

async function DejaConnecte() {
  if (await estConnecte()) redirect("/gestion");
  return null;
}
