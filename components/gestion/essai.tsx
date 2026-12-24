"use client";

import { cn } from "@/lib/utils";
import { conteneur } from "./cadre";
import { useDonnees } from "./donnees";

/** Verrou d'envoi fermé : discret, mais toujours visible là où l'on prépare ou suit un envoi. */
export function BandeauEssai() {
  const { essai } = useDonnees();
  return (
    <aside aria-label="Mode d'envoi" className="border-b border-gris-200 bg-gris-100">
      <p className={cn(conteneur, "flex min-h-10 max-w-[1168px] items-center py-2 type-small text-gris-600")}>
        {essai === null ? <span className="sr-only">Vérification du mode d&apos;envoi</span> : essai ? "Mode essai : aucun magasin ne peut recevoir de mail." : "Envoi réel possible : les magasins recevront les mails."}
      </p>
    </aside>
  );
}
