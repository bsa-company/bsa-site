"use client";

import { Fragment, useLayoutEffect, useState, type ReactNode } from "react";
import { conteneur as conteneurOffres } from "@/components/offres/cadre";
import { cn } from "@/lib/utils";

/** Contenu de 1 120 px au plus, centré, avec les marges de l'en-tête : les bords des pages larges s'alignent sur lui. */
export const conteneur = cn(conteneurOffres, "max-w-[1168px]");

/** Emplacement gris d'un texte pas encore reçu : même place que lui, rien ne saute à son arrivée. */
export const Attente = ({ className }: { className?: string }) => (
  <span aria-hidden="true" className={cn("inline-block max-w-full rounded-[6px] bg-gris-100 align-middle", className)} />
);

/**
 * Le routeur garde les pages quittées, avec leur état. Un formulaire doit au contraire repartir des données du moment : son
 * contenu est remis à neuf dès qu'on quitte la page.
 */
export function Neuf({ children }: { children: ReactNode }) {
  const [visite, setVisite] = useState(0);
  useLayoutEffect(() => () => setVisite((n) => n + 1), []);
  return <Fragment key={visite}>{children}</Fragment>;
}
