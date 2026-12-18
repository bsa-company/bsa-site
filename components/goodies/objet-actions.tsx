"use client";

import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { writeObjet, type ObjetData } from "@/lib/goodies/stockage";
import { cn } from "@/lib/utils";

/**
 * Liens de la fiche objet qui transmettent l'objet au formulaire (cahier des pages, D3) : ils écrivent
 * `bsa:objet:v1` (sessionStorage) au clic, puis ouvrent le formulaire avec `?from=objet`.
 */
export function ObjetQuoteLink({ objet, children }: { objet: ObjetData; children: ReactNode }) {
  return (
    <Link
      href={{ pathname: "/entreprises", query: { from: "objet", pole: "logo" }, hash: "devis" }}
      onClick={() => writeObjet(objet)}
      className={cn(buttonVariants({ variant: "principal" }), "w-full md:w-auto")}
    >
      {children}
      <ArrowRight aria-hidden="true" className="arrow-slide" />
    </Link>
  );
}

export function ObjetCatalogueLink({ objet, children }: { objet: ObjetData; children: ReactNode }) {
  return (
    <Link
      href={{ pathname: "/entreprises/catalogue-a-vos-couleurs", query: { from: "objet" } }}
      onClick={() => writeObjet(objet)}
      className="inline-flex min-h-11 items-center font-semibold text-noir underline underline-offset-4"
    >
      {children}
    </Link>
  );
}
