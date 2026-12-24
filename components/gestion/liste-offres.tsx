"use client";

import { Check } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { couleurPrix, lien, titre } from "@/components/offres/cadre";
import { euros, libellePaiement, pluriel } from "@/lib/offres/format";
import type { ProduitGestion } from "@/lib/offres/types";
import { cn } from "@/lib/utils";
import { Attente, conteneur, Neuf } from "./cadre";
import { archiver, cocher, toutEnregistre, useDonnees, useListes } from "./donnees";
import { Lien } from "./lien";
import { Recharger } from "./recharger";

const lienAction = cn("inline-flex min-h-11 items-center type-small font-semibold", lien);

/**
 * Vignette carrée ; cadre gris si la photo manque. Par la route de gestion : un produit qui vient d'être saisi s'affiche
 * avant d'être enregistré, et l'adresse publique répondrait encore 404 (la photo restait alors absente jusqu'au rechargement).
 */
export function Vignette({ id }: { id: string | null }) {
  const [absente, setAbsente] = useState(false);
  return (
    <span className="relative block size-16 shrink-0 overflow-hidden rounded-[8px] bg-[#f7f7f6]">
      {id && !absente && (
        <Image src={`/api/gestion/photo/${id}?l=160`} alt="" fill sizes="64px" unoptimized className="object-contain" onError={() => setAbsente(true)} />
      )}
    </span>
  );
}

export function ListeOffres() {
  useListes("gestion");
  const { produits, illisibles, enregistrement, echecs, pannes } = useDonnees();
  const [annulable, setAnnulable] = useState<{ produit: ProduitGestion; cle: number } | null>(null);
  const [archivesVisibles, setArchivesVisibles] = useState(false);
  if (!produits && pannes.gestion) return <Recharger />;
  const actifs = produits?.filter((p) => !p.archive) ?? null;
  const archives = produits?.filter((p) => p.archive) ?? [];
  const choisis = actifs?.filter((p) => p.selectionne).length ?? 0;

  return (
    <>
      <main className={cn(conteneur, "relative pb-28 pt-8 md:pt-12")} aria-busy={!actifs}>
        <div className="mx-auto max-w-[800px]">
          <h1 className={titre}>Offre de la semaine</h1>
          {!actifs || actifs.length > 0 ? (
            <div className="mt-2 flex min-h-11 flex-wrap items-center justify-between gap-x-6">
              {actifs ? (
                <p aria-live="polite" className="text-gris-600">
                  {pluriel(choisis, "produit")} {choisis > 1 ? "sélectionnés" : "sélectionné"} sur {actifs.length}
                </p>
              ) : (
                <p role="status">
                  <span className="sr-only">Chargement des produits</span>
                  <Attente className="h-5 w-52" />
                </p>
              )}
              {/* Téléphone : dans la marge du haut, pour ne jamais décaler la liste. */}
              <p role="status" className="type-small text-gris-600 max-md:absolute max-md:right-4 max-md:top-2 md:ml-auto">
                {enregistrement === "encours" ? "Enregistrement…" : enregistrement === "fait" ? "Enregistré" : ""}
              </p>
              {actifs && (
                <button type="button" className={lienAction} onClick={() => cocher(actifs.map((p) => p.id), choisis < actifs.length)}>
                  {choisis < actifs.length ? "Tout cocher" : "Tout décocher"}
                </button>
              )}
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
          <div role="alert">
            {echecs.map(({ texte, reprendre }) => (
              <p key={texte} className="mt-3 rounded-field border border-erreur p-4 font-semibold text-erreur">
                {texte}{" "}
                {reprendre && (
                  <Lien href={reprendre} className={cn("inline-flex min-h-11 items-center text-noir", lien)}>
                    Reprendre
                  </Lien>
                )}
              </p>
            ))}
          </div>

          <ul className="mt-4 divide-y divide-gris-200 border-y border-gris-200 empty:border-0">
            {!actifs &&
              Array.from({ length: 6 }, (_, i) => (
                <li key={i} aria-hidden="true" className="flex items-start gap-2 py-3 md:items-center">
                  <span className="-ml-2 grid size-11 shrink-0 place-items-center self-start pt-2.5 md:self-center md:pt-0">
                    <span className="size-7 rounded-[7px] border-2 border-gris-200" />
                  </span>
                  <span className="flex min-h-[108px] flex-1 gap-3 md:min-h-16">
                    <span className="size-16 shrink-0 rounded-[8px] bg-[#f7f7f6]" />
                    <span className="grid flex-1 content-start gap-2 pt-0.5">
                      <Attente className="h-5 w-3/5" />
                      <Attente className="h-4 w-2/5" />
                    </span>
                  </span>
                </li>
              ))}
            {actifs?.map((produit) => (
              <li key={produit.id} className="flex items-start gap-2 py-3 md:items-center">
                <label className="-ml-2 grid size-11 shrink-0 cursor-pointer place-items-center self-start pt-2.5 md:self-center md:pt-0">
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
                <div className="min-w-0 flex-1 md:flex md:items-center md:gap-6">
                  {/* Décoché : 55 % d'opacité, texte noir pur, encore lisible (4,7:1). Les actions gardent leur contraste. */}
                  <div className={cn("flex gap-3 transition-opacity duration-150 md:min-w-0 md:flex-1 md:items-center", !produit.selectionne && "text-[#000] opacity-55")}>
                    <Vignette key={produit.photo} id={produit.photo} />
                    <div className="min-w-0">
                      <h2 className="font-sans text-base font-semibold leading-6 break-words">{produit.nom}</h2>
                      <p className={cn("mt-0.5 type-small", produit.selectionne && "text-gris-600")}>
                        <span className={cn("whitespace-nowrap", produit.selectionne && couleurPrix)}>{euros(produit.prixPiece)}&nbsp;HT</span> · carton
                        de {produit.piecesParCarton} · {libellePaiement(produit.paiement).replace("P", "p")}
                      </p>
                    </div>
                  </div>
                  <p className="flex flex-wrap gap-x-4 pl-[76px] md:shrink-0 md:flex-nowrap md:gap-x-5 md:pl-0">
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
                    <button type="button" onClick={() => {
                        archiver(produit.id, true);
                        // La clé change même si on archive deux fois le même produit : 8 secondes à chaque fois.
                        setAnnulable({ produit, cle: Date.now() });
                      }} aria-label={`Archiver : ${produit.nom}`} className={lienAction}>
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
                      <button type="button" onClick={() => archiver(produit.id, false)} aria-label={`Restaurer : ${produit.nom}`} className={lienAction}>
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
        {annulable && <Annulable key={annulable.cle} produit={annulable.produit} onFin={() => setAnnulable(null)} />}
      </div>

      <div data-barre className="fixed inset-x-0 bottom-0 z-10 border-t border-noir bg-white pb-[env(safe-area-inset-bottom)]">
        <div className={cn(conteneur, "flex h-20 items-center justify-center")}>
          <Neuf>
            <Preparer choisis={choisis} pret={Boolean(actifs)} />
          </Neuf>
        </div>
      </div>
    </>
  );
}

function Annulable({ produit, onFin }: { produit: ProduitGestion; onFin: () => void }) {
  const [fin] = useState(() => onFin);
  useEffect(() => {
    const minuteur = window.setTimeout(fin, 8000);
    return () => window.clearTimeout(minuteur);
  }, [fin]);
  return (
    <div className="pointer-events-auto flex max-w-full items-center gap-4 rounded-field bg-noir py-1 pl-4 pr-1 text-white">
      <p className="min-w-0 truncate type-small">«&nbsp;{produit.nom}&nbsp;» est archivé.</p>
      <button
        type="button"
        onClick={() => {
          archiver(produit.id, false);
          onFin();
        }}
        className="min-h-11 shrink-0 rounded-[8px] px-3 font-semibold underline underline-offset-4 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
      >
        Annuler
      </button>
    </div>
  );
}

/** Attend la fin des enregistrements. Si l'un d'eux échoue, on reste sur la liste, avec le message. */
function Preparer({ choisis, pret }: { choisis: number; pret: boolean }) {
  const routeur = useRouter();
  const [depart, setDepart] = useState(false);
  const preparer = async () => {
    setDepart(true);
    if (await toutEnregistre()) routeur.push("/gestion/envoi" as "/gestion");
    else setDepart(false);
  };
  return (
    <Button onClick={preparer} disabled={choisis === 0 || depart} className="h-[52px] w-full md:h-[52px] md:w-[400px]">
      {depart ? "Préparation…" : pret ? `Préparer l'envoi (${pluriel(choisis, "produit")})` : "Préparer l'envoi"}
    </Button>
  );
}
