import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Connexion } from "@/components/gestion/connexion";
import { Logo } from "@/components/layout/logo";
import { titre } from "@/components/offres/cadre";
import { estConnecte } from "@/lib/offres/acces";

export const instant = false;

/** Seule page de /gestion ouverte sans session. */
export default function ConnexionPage({ searchParams }: PageProps<"/gestion/connexion">) {
  return (
    <main className="mx-auto w-full max-w-[400px] px-5 pb-16 pt-[max(48px,12svh)]">
      <Logo className="h-14" priority />
      <h1 className={`${titre} mt-10`}>Espace offres</h1>
      <Suspense>
        <Formulaire searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Formulaire({ searchParams }: Pick<PageProps<"/gestion/connexion">, "searchParams">) {
  const { suite } = await searchParams;
  // Seulement une page de /gestion : jamais une adresse extérieure.
  const vers = typeof suite === "string" && /^\/gestion(\/(?!connexion)[\w-]+)*$/.test(suite) ? suite : "/gestion";
  if (await estConnecte()) redirect(vers as "/gestion");
  return <Connexion suite={vers} />;
}
