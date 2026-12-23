"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { conteneur, couleurPrix, lien, titre } from "@/components/offres/cadre";
import { euros, libellePaiement, pluriel } from "@/lib/offres/format";
import type { ProduitGestion } from "@/lib/offres/types";
import { cn } from "@/lib/utils";
import { ecrire } from "./client";
import { allerA, Lien } from "./lien";

const ROUTE = "/api/gestion/produits";
const lienAction = cn("inline-flex min-h-11 items-center type-small font-semibold", lien);
const PAUSE = "Vérifiez la connexion et réessayez.";

/** Vignette carrée ; cadre gris si la photo manque. */
export function Vignette({ id }: { id: string | null }) {
  const [absente, setAbsente] = useState(false);
  return (
    <span className="relative block size-16 shrink-0 overflow-hidden rounded-[8px] bg-[#f7f7f6]">
      {id && !absente && (
        <Image src={`/api/offres/photo/${id}?l=160`} alt="" fill sizes="64px" unoptimized className="object-contain" onError={() => setAbsente(true)} />
      )}
    </span>
  );
}

export function ListeOffres({ recus, illisibles }: { recus: ProduitGestion[]; illisibles: number }) {
  const [produits, setProduits] = useState(recus);
  const [message, setMessage] = useState("");
  const [archivesVisibles, setArchivesVisibles] = useState(false);
  const [annulable, setAnnulable] = useState<ProduitGestion | null>(null);
  const [depart, setDepart] = useState(false);
  /** Les écritures partent l'une après l'autre, dans l'ordre des clics. */
  const file = useRef<Promise<boolean>>(Promise.resolve(true));
  /** Dernier état confirmé par le Google Sheet : celui auquel une case revient en cas d'échec. */
  const confirmes = useRef(new Map(recus.map((p) => [p.id, { selectionne: p.selectionne, archive: p.archive }])));
  const enAttente = useRef(new Map<string, number>());

  useEffect(() => {
    if (!annulable) return;
    const minuteur = window.setTimeout(() => setAnnulable(null), 8000);
    return () => window.clearTimeout(minuteur);
  }, [annulable]);

  const actifs = produits.filter((p) => !p.archive);
  const archives = produits.filter((p) => p.archive);
  const choisis = actifs.filter((p) => p.selectionne).length;

  const changer = (ids: string[], etat: Partial<Pick<ProduitGestion, "selectionne" | "archive">>, corps: object, echec: string) => {
    setMessage("");
    setProduits((tous) => tous.map((p) => (ids.includes(p.id) ? { ...p, ...etat } : p)));
    ids.forEach((id) => enAttente.current.set(id, (enAttente.current.get(id) ?? 0) + 1));
    file.current = file.current.then(async (avant) => {
      const reponse = await ecrire(ROUTE, corps);
      const restes = new Set<string>();
      for (const id of ids) {
        const reste = enAttente.current.get(id)! - 1;
        enAttente.current.set(id, reste);
        if (reste > 0) restes.add(id);
        if (reponse.ok) confirmes.current.set(id, { ...confirmes.current.get(id)!, ...etat });
      }
      if (!reponse.ok) {
        // Un clic plus récent sur le même produit décidera de son état.
        setProduits((tous) => tous.map((p) => (ids.includes(p.id) && !restes.has(p.id) ? { ...p, ...confirmes.current.get(p.id)! } : p)));
        setMessage(`${echec} ${PAUSE}`);
      }
      return avant && reponse.ok;
    });
  };
  const cocher = (ids: string[], selectionne: boolean) =>
    changer(ids, { selectionne }, { action: "cocher", ids, selectionne }, "Le choix n'a pas été enregistré.");
  const archiver = (produit: ProduitGestion, archive: boolean) => {
    changer([produit.id], { archive }, { action: "archiver", id: produit.id, archive }, archive ? "Le produit n'a pas été archivé." : "Le produit n'a pas été restauré.");
    setAnnulable(archive ? produit : null);
  };
  const preparer = async () => {
    setDepart(true);
    file.current = file.current.then((ok) => ok);
    if (await file.current) return allerA("/gestion/envoi");
    // Un choix n'est pas enregistré : on reste ici, avec le message.
    file.current = Promise.resolve(true);
    setDepart(false);
  };

  return (
    <>
      <main className={cn(conteneur, "pb-28 pt-8 md:pt-12")}>
        <div className="max-w-[760px]">
          <h1 className={titre}>Offre de la semaine</h1>
          {actifs.length > 0 ? (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-6">
              <p aria-live="polite" className="text-gris-600">
                {pluriel(choisis, "produit")} {choisis > 1 ? "sélectionnés" : "sélectionné"} sur {actifs.length}
              </p>
              <button type="button" className={lienAction} onClick={() => cocher(actifs.map((p) => p.id), choisis < actifs.length)}>
                {choisis < actifs.length ? "Tout cocher" : "Tout décocher"}
              </button>
            </div>
          ) : (
            <p className="mt-4 text-[1.125rem] font-semibold">Ajoutez votre premier produit</p>
          )}
          {illisibles > 0 && (
            <p className="mt-3 rounded-field border border-gris-300 p-4 type-small">
              {pluriel(illisibles, "ligne")} de l&apos;onglet Produits {illisibles > 1 ? "sont incomplètes" : "est incomplète"} dans le Google Sheet et
              n&apos;apparaît pas ici.
            </p>
          )}
          <p role="alert" className={cn(message && "mt-3 rounded-field border border-erreur p-4 font-semibold text-erreur")}>
            {message}
          </p>

          <ul className="mt-4 divide-y divide-gris-200 border-y border-gris-200 empty:border-0">
            {actifs.map((produit) => (
              <li key={produit.id} className="flex items-start gap-2 py-3">
                <label className="-ml-2 grid size-11 shrink-0 cursor-pointer place-items-center self-start pt-2.5">
                  <input
                    type="checkbox"
                    checked={produit.selectionne}
                    onChange={(evenement) => cocher([produit.id], evenement.target.checked)}
                    aria-label={`Dans l'offre : ${produit.nom}`}
                    className="peer sr-only"
                  />
                  <span
                    aria-hidden="true"
                    className="grid size-7 place-items-center rounded-[7px] border-2 border-noir bg-white text-white transition-colors duration-150 peer-checked:bg-noir peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-noir"
                  >
                    <Check className="size-5" strokeWidth={3} />
                  </span>
                </label>
                <div className="min-w-0 flex-1">
                  {/* Décoché : 55 % d'opacité, texte noir pur, encore lisible (4,7:1). Les actions gardent leur contraste. */}
                  <div className={cn("flex gap-3 transition-opacity duration-150", !produit.selectionne && "text-[#000] opacity-55")}>
                    <Vignette id={produit.photo} />
                    <div className="min-w-0">
                      <h2 className="font-sans text-base font-semibold leading-6 break-words">{produit.nom}</h2>
                      <p className={cn("mt-0.5 type-small", produit.selectionne && "text-gris-600")}>
                        <span className={cn("whitespace-nowrap", produit.selectionne && couleurPrix)}>{euros(produit.prixPiece)}&nbsp;HT</span> · carton
                        de {produit.piecesParCarton} · {libellePaiement(produit.paiement).replace("P", "p")}
                      </p>
                    </div>
                  </div>
                  <p className="flex flex-wrap gap-x-4 pl-[76px]">
                    <Lien href={`/gestion/produit/${produit.id}`} aria-label={`Modifier : ${produit.nom}`} className={lienAction}>
                      Modifier
                    </Lien>
                    <a
                      href={`/api/gestion/fiche/${produit.id}`}
                      target="_blank"
                      rel="noopener"
                      aria-label={`Voir la fiche : ${produit.nom}`}
                      className={lienAction}
                    >
                      Voir la fiche
                    </a>
                    <button type="button" onClick={() => archiver(produit, true)} aria-label={`Archiver : ${produit.nom}`} className={lienAction}>
                      Archiver
                    </button>
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <Lien href="/gestion/produit" className={cn(buttonVariants({ variant: "secondaire" }), "mt-6 h-[52px] w-full sm:w-auto md:h-[52px]")}>
            Ajouter un produit
          </Lien>

          {archives.length > 0 && (
            <section className="mt-8" aria-label="Produits archivés">
              <button type="button" aria-expanded={archivesVisibles} onClick={() => setArchivesVisibles(!archivesVisibles)} className={lienAction}>
                {archivesVisibles ? "Masquer les produits archivés" : `Voir les produits archivés (${archives.length})`}
              </button>
              {archivesVisibles && (
                <ul className="mt-2 divide-y divide-gris-200 border-y border-gris-200">
                  {archives.map((produit) => (
                    <li key={produit.id} className="flex items-center gap-3 py-3">
                      <Vignette id={produit.photo} />
                      <p className="min-w-0 flex-1 font-semibold break-words">{produit.nom}</p>
                      <button type="button" onClick={() => archiver(produit, false)} aria-label={`Restaurer : ${produit.nom}`} className={lienAction}>
                        Restaurer
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      </main>

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(92px+env(safe-area-inset-bottom))] z-20 flex justify-center px-4">
        {annulable && (
          <div className="pointer-events-auto flex max-w-full items-center gap-4 rounded-field bg-noir py-1 pl-4 pr-1 text-white">
            <p className="min-w-0 truncate type-small">«&nbsp;{annulable.nom}&nbsp;» est archivé.</p>
            <button
              type="button"
              onClick={() => archiver(annulable, false)}
              className="min-h-11 shrink-0 rounded-[8px] px-3 font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
            >
              Annuler
            </button>
          </div>
        )}
      </div>

      <div data-barre className="fixed inset-x-0 bottom-0 z-10 border-t border-noir bg-white pb-[env(safe-area-inset-bottom)]">
        <div className={cn(conteneur, "flex h-20 items-center")}>
          <Button onClick={preparer} disabled={choisis === 0 || depart} className="h-[52px] w-full md:h-[52px] md:w-auto">
            {depart ? "Préparation…" : `Préparer l'envoi (${pluriel(choisis, "produit")})`}
          </Button>
        </div>
      </div>
    </>
  );
}
