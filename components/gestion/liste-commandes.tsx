"use client";

import { Search } from "lucide-react";
import { useState } from "react";
import { controlClass } from "@/components/ui/form-styles";
import { titre } from "@/components/offres/cadre";
import { euros, heure, jour, pluriel } from "@/lib/offres/format";
import { estATraiter, type ResumeCommande } from "@/lib/offres/types";
import { cn } from "@/lib/utils";
import { Attente, conteneur } from "./cadre";
import { useDonnees, useListes } from "./donnees";
import { Lien } from "./lien";
import { Recharger } from "./recharger";
import { Statut } from "./statut";

const FILTRES = {
  "À traiter": (c: ResumeCommande) => estATraiter(c.statut),
  Confirmées: (c: ResumeCommande) => c.statut === "Confirmée",
  Toutes: () => true,
};
type Filtre = keyof typeof FILTRES;
const simplifier = (texte: string) => texte.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const rangee = "grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 py-4 lg:grid-cols-[132px_minmax(0,1fr)_84px_116px_140px_184px] lg:items-center";

export function ListeCommandes() {
  useListes("commandes");
  const { commandes, pannes } = useDonnees();
  const [filtre, setFiltre] = useState<Filtre>("À traiter");
  const [recherche, setRecherche] = useState("");
  if (!commandes && pannes.commandes) return <Recharger />;
  const mots = simplifier(recherche).split(/\s+/).filter(Boolean);
  const visibles = (commandes ?? []).filter(
    (c) => FILTRES[filtre](c) && mots.every((mot) => simplifier(`${c.numero} ${c.magasin}`).includes(mot)),
  );
  return (
    <main className={cn(conteneur, "pb-16 pt-8 md:pt-12")} aria-busy={!commandes}>
      <h1 className={titre}>Commandes</h1>
      <div className="mt-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <fieldset>
          <legend className="sr-only">Afficher</legend>
          <div className="flex gap-2">
            {(Object.keys(FILTRES) as Filtre[]).map((nom) => (
              <label key={nom} className="cursor-pointer">
                <input type="radio" name="filtre" checked={filtre === nom} onChange={() => setFiltre(nom)} className="peer sr-only" />
                <span className="flex h-11 items-center rounded-pill border border-gris-400 px-4 text-[0.9375rem] font-semibold peer-checked:border-noir peer-checked:bg-noir peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-noir">
                  {nom}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <label className="relative block md:w-80">
          <span className="sr-only">Rechercher un numéro ou un magasin</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-gris-600" />
          <input
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Numéro ou magasin"
            autoComplete="off"
            className={cn(controlClass, "h-12 pl-11 placeholder:text-gris-600")}
          />
        </label>
      </div>
      <p role="status" className="mt-4 min-h-5 type-small text-gris-600">
        {!commandes ? "Chargement des commandes…" : pannes.commandes ? "La liste n'a pas pu être actualisée. Nouvel essai dans une minute." : pluriel(visibles.length, "commande")}
      </p>
      {!commandes ? (
        <ul aria-hidden="true" className="mt-2 divide-y divide-gris-200 border-y border-gris-200">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className={rangee}>
              <span>
                <Attente className="h-5 w-32" />
              </span>
              <span className="col-span-2 lg:col-span-1">
                <Attente className="h-5 w-3/5" />
              </span>
              <Attente className="h-4 w-16 max-lg:order-1" />
              <Attente className="h-5 w-24 justify-self-end max-lg:order-2" />
              <Attente className="h-4 w-28 max-lg:order-4" />
              <Attente className="h-4 w-24 max-lg:order-3" />
            </li>
          ))}
        </ul>
      ) : visibles.length > 0 ? (
        <ul className="mt-2 divide-y divide-gris-200 border-y border-gris-200">
          {visibles.map((c) => (
            <li key={c.numero}>
              <Lien
                href={`/gestion/commandes/${c.numero}`}
                className={cn(rangee, "hover:bg-gris-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-noir")}
              >
                <span className="font-semibold tabular-nums">{c.numero}</span>
                <span className="col-span-2 min-w-0 break-words lg:col-span-1">
                  {c.magasin}
                  <span className="text-gris-600">{c.ville && `, ${c.ville}`}</span>
                </span>
                <span className="type-small text-gris-600 max-lg:order-1">{pluriel(c.cartons, "carton")}</span>
                <span className="whitespace-nowrap text-right font-semibold tabular-nums max-lg:order-2">{euros(c.totalHt)}&nbsp;HT</span>
                <span className="whitespace-nowrap type-small text-gris-600 max-lg:order-4 max-lg:self-center max-lg:text-right">
                  {jour(c.date)} {heure(c.date)}
                </span>
                <span className="max-lg:order-3">
                  <Statut statut={c.statut} />
                </span>
              </Lien>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-[1.125rem] font-semibold">
          {mots.length ? "Aucune commande ne correspond." : filtre === "À traiter" ? "Aucune commande à traiter." : "Aucune commande."}
        </p>
      )}
    </main>
  );
}
