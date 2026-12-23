import Link from "next/link";
import type { ComponentProps } from "react";

/** Lien interne de /gestion : la page suivante est préchargée et s'affiche avec les données déjà connues (donnees.ts). */
export const Lien = ({ href, ...proprietes }: Omit<ComponentProps<"a">, "href"> & { href: string }) => (
  <Link href={href as "/gestion"} {...proprietes} />
);

/** Vrai pendant un départ voulu : rien ne retient la page. */
export const depart = { voulu: false };
/** Connexion et déconnexion : vrai chargement de page, qui vide toutes les données gardées par l'onglet. */
export function allerA(adresse: string) {
  depart.voulu = true;
  window.location.href = adresse;
}
