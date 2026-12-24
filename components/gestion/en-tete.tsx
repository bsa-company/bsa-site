"use client";

import { LogOut } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { cn } from "@/lib/utils";
import { conteneur } from "./cadre";
import { ecrire, useATraiter } from "./client";
import { toutEnregistre } from "./donnees";
import { allerA, Lien } from "./lien";

export type Onglet = "offres" | "commandes" | "envois" | "magasins";

/** Quatre onglets : sur téléphone, ils passent sous le logo. */
export function EnTeteGestion({ onglet: courant }: { onglet: Onglet }) {
  const nombre = useATraiter();
  const onglet = (nom: Onglet, href: string, contenu: React.ReactNode, actif = courant === nom) => (
    <Lien
      href={href}
      aria-current={actif ? "page" : undefined}
      className={cn(
        "flex h-12 min-w-11 items-center justify-center gap-1.5 whitespace-nowrap max-md:text-[0.9375rem] md:h-14 border-y-[3px] border-transparent font-semibold",
        actif ? "border-b-noir" : "text-gris-600 hover:text-noir",
      )}
    >
      {contenu}
    </Lien>
  );
  return (
    <header className="sticky top-0 z-20 border-b border-gris-200 bg-white">
      <div className={cn(conteneur, "flex flex-wrap items-center md:h-14 md:flex-nowrap md:gap-8")}>
        <Logo className="my-3 h-8 shrink-0 md:my-0" priority />
        <nav aria-label="Espace offres" className="flex gap-4 max-md:order-last max-md:w-full max-md:justify-between md:gap-8">
          {onglet("offres", "/gestion", "Offres")}
          {onglet(
            "commandes",
            "/gestion/commandes",
            <>
              Commandes
              {nombre > 0 && (
                <span className="grid h-6 min-w-6 place-items-center rounded-pill bg-noir px-1.5 text-[0.8125rem] leading-none text-white tabular-nums">
                  {nombre}
                  <span className="sr-only"> à traiter</span>
                </span>
              )}
            </>,
          )}
          {onglet("envois", "/gestion/envois", "Envois")}
          {onglet("magasins", "/gestion/magasins", "Magasins")}
        </nav>
        <button
          type="button"
          data-depart
          onClick={async () => {
            await toutEnregistre();
            await ecrire("/api/gestion/deconnexion", {});
            allerA("/gestion/connexion");
          }}
          className="-mr-3 ml-auto flex h-11 min-w-11 items-center justify-center gap-2 rounded-field px-3 type-small font-semibold hover:bg-gris-100"
        >
          <LogOut aria-hidden="true" className="size-5 lg:size-4" />
          <span className="max-lg:sr-only">Se déconnecter</span>
        </button>
      </div>
    </header>
  );
}
