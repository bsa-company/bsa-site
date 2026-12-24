import { connection } from "next/server";
import { Suspense } from "react";
import { Boutique } from "@/components/offres/boutique";
import { Chargement, EnTete, OffreTerminee, PageReservee } from "@/components/offres/cadre";
import { OffresIndisponibles } from "@/components/offres/reessayer";
import { lireMagasin, lireOffre } from "@/lib/offres/donnees";
import { CODE_RE, type Magasin, type Offre } from "@/lib/offres/types";

/** /offres?o=ID_OFFRE&m=CODE_MAGASIN : lien personnel reçu par un magasin. */
export default function OffresPage({ searchParams }: PageProps<"/offres">) {
  return (
    <Suspense fallback={<Chargement />}>
      <Contenu searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * Le suivi des clics de Brevo et les messageries réécrivent les liens : paramètres ajoutés, répétés, « & » resté en
 * « &amp; », espace en trop. Un code vide ou une balise non remplacée mène à la page « réservée », jamais à une erreur.
 */
function lireParametre(recus: Record<string, string | string[] | undefined>, nom: string): string {
  const valeur = recus[nom] ?? recus[`amp;${nom}`];
  return ((Array.isArray(valeur) ? valeur.find(Boolean) : valeur) ?? "").trim();
}

async function Contenu({ searchParams }: Pick<PageProps<"/offres">, "searchParams">) {
  const recus = await searchParams;
  const [o, m] = [lireParametre(recus, "o"), lireParametre(recus, "m")];
  const reservee = (
    <>
      <EnTete />
      <PageReservee />
    </>
  );
  if (!CODE_RE.test(o) || !CODE_RE.test(m)) return reservee;

  // Rien n'est préparé d'avance : le script n'est appelé que pour une vraie visite.
  await connection();
  let offre: Offre | null;
  let magasin: Magasin | null;
  let perime: boolean;
  try {
    const lus = await Promise.all([lireOffre(o), lireMagasin(m)]);
    [offre, magasin] = [lus[0].valeur, lus[1].valeur];
    perime = lus.some((lu) => lu.perime);
  } catch {
    return (
      <>
        <EnTete />
        <OffresIndisponibles />
      </>
    );
  }
  // Sans magasin reconnu, rien de l'offre ne part vers le navigateur.
  if (!offre || !magasin) return reservee;
  return (
    <>
      <EnTete magasin={magasin.magasin} />
      {offre.statut === "Fermée" ? (
        <OffreTerminee />
      ) : offre.produits.length === 0 ? (
        <OffresIndisponibles />
      ) : (
        <Boutique idOffre={o} codeMagasin={m} produitsRecus={offre.produits} magasin={magasin} perime={perime} />
      )}
    </>
  );
}
