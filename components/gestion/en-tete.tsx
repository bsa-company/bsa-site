"use client";

import { LogOut } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Logo } from "@/components/layout/logo";
import { conteneur } from "@/components/offres/cadre";
import { cn } from "@/lib/utils";
import { ecrire, noterATraiter, useATraiter } from "./client";
import { allerA, Lien } from "./lien";

/** Navigation par vrais chargements de page : chaque écran montre l'état du Google Sheet, jamais une copie gardée. */
export function EnTeteGestion({ aTraiter }: { aTraiter?: number }) {
  const chemin = usePathname();
  const nombre = useATraiter();
  useEffect(() => {
    if (aTraiter !== undefined) noterATraiter(aTraiter);
  }, [aTraiter]);
  const surCommandes = chemin.startsWith("/gestion/commandes");
  const onglet = (href: string, actif: boolean, contenu: React.ReactNode) => (
    <Lien
      href={href}
      aria-current={actif ? "page" : undefined}
      className={cn(
        "flex h-14 items-center gap-1.5 border-y-[3px] border-transparent font-semibold",
        actif ? "border-b-noir" : "text-gris-600 hover:text-noir",
      )}
    >
      {contenu}
    </Lien>
  );
  return (
    <header className="sticky top-0 z-20 border-b border-gris-200 bg-white">
      <div className={cn(conteneur, "flex h-14 items-center gap-5 md:gap-8")}>
        <Logo className="h-8 shrink-0" priority />
        <nav aria-label="Espace offres" className="flex gap-5 md:gap-8">
          {onglet("/gestion", !surCommandes, "Offres")}
          {onglet(
            "/gestion/commandes",
            surCommandes,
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
        </nav>
        <button
          type="button"
          data-depart
          onClick={async () => {
            await ecrire("/api/gestion/deconnexion", {});
            allerA("/gestion/connexion");
          }}
          className="-mr-3 ml-auto flex h-11 min-w-11 items-center justify-center gap-2 rounded-field px-3 type-small font-semibold hover:bg-gris-100"
        >
          <LogOut aria-hidden="true" className="size-5 md:size-4" />
          <span className="max-md:sr-only">Se déconnecter</span>
        </button>
      </div>
    </header>
  );
}
