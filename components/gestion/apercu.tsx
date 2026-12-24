"use client";

import { EcranOffres } from "@/components/offres/ecran-offres";
import { calculerTotaux } from "@/lib/offres/calcul";
import type { ProduitOffre } from "@/lib/offres/types";

const rien = () => {};

/** La page des magasins, telle quelle, en lecture seule. */
export function Apercu({ produits }: { produits: ProduitOffre[] }) {
  return (
    <main className="contents">
      <EcranOffres produits={produits} cartonsDe={() => 0} onQuantite={rien} totaux={calculerTotaux([])} avis="" onContinuer={rien} apercu />
    </main>
  );
}
