"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { margeParPiece, prixCarton, type Totaux } from "@/lib/offres/calcul";
import { euros, livraisonFranco, phraseLivraison, pluriel } from "@/lib/offres/format";
import type { ProduitOffre } from "@/lib/offres/types";
import { cn } from "@/lib/utils";
import { conteneur, couleurPrix, grille, lien, titre, TitreOffres } from "./cadre";
import { Photo } from "./photo";
import { Selecteur } from "./selecteur";

/** Écran 1 : les produits, puis la barre du total. */
export function EcranOffres({
  produits,
  cartonsDe,
  onQuantite,
  totaux,
  avis,
  onContinuer,
  apercu = false,
}: {
  produits: ProduitOffre[];
  cartonsDe: (id: string) => number;
  onQuantite: (id: string, cartons: number) => void;
  totaux: Totaux;
  avis: string;
  onContinuer: () => void;
  /** Aperçu depuis /gestion : lecture seule, aucune commande possible. */
  apercu?: boolean;
}) {
  const [detail, setDetail] = useState<ProduitOffre | null>(null);
  return (
    <>
      <div className={cn(conteneur, "pb-12 pt-8 md:pt-12")}>
        <TitreOffres livraison={phraseLivraison(produits)}>
          <h1 tabIndex={-1} className={titre}>
            Les offres de la semaine
          </h1>
        </TitreOffres>
        {avis && (
          <p role="alert" className="mt-4 font-semibold">
            {avis}
          </p>
        )}
        <ul className={grille}>
          {produits.map((produit, i) => {
            const cartons = cartonsDe(produit.id);
            return (
              // Deux rangées partagées avec les voisines : les sélecteurs restent alignés, un message ne les déplace pas.
              <li key={produit.id} className="row-span-2 grid grid-rows-subgrid gap-y-3">
                <article className="flex flex-col items-start">
                  <Photo
                    id={produit.photo}
                    nom={produit.nom}
                    sizes="(min-width: 1024px) 384px, (min-width: 640px) 50vw, 100vw"
                    prioritaire={i < 3}
                  />
                  <h2 className="mt-4 line-clamp-2 font-sans text-[1.125rem] font-semibold leading-6">{produit.nom}</h2>
                  <Prix produit={produit} />
                  <div className="flex flex-wrap gap-x-5">
                  <button
                    type="button"
                    className={cn("min-h-11 type-small font-semibold", lien)}
                    aria-label={`Voir le détail : ${produit.nom}`}
                    aria-haspopup="dialog"
                    onClick={(evenement) => {
                      // Safari ne donne pas le focus au bouton touché. Avec le focus, la fenêtre le lui rend elle-même en se
                      // fermant. Ne pas le faire dans onClose : il arrive après, et volerait le focus déjà parti ailleurs.
                      evenement.currentTarget.focus({ preventScroll: true });
                      setDetail(produit);
                    }}
                  >
                    Voir le détail
                  </button>
                  {produit.ficheTechnique && (
                    <a
                      href={`/api/${apercu ? "gestion" : "offres"}/fiche-technique/${produit.ficheTechnique}`}
                      target="_blank"
                      rel="noopener"
                      aria-label={`Voir la fiche technique (PDF) : ${produit.nom}, nouvel onglet`}
                      className={cn("inline-flex min-h-11 items-center type-small font-semibold", lien)}
                    >
                      Voir la fiche technique (PDF)
                    </a>
                  )}
                  </div>
                </article>
                <div inert={apercu} className={cn(apercu && "opacity-50")}>
                  <Selecteur
                    nom={produit.nom}
                    minimum={produit.minimum}
                    cartons={cartons}
                    onChange={(suivant) => onQuantite(produit.id, suivant)}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <section
        data-barre
        aria-label="Votre commande"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-noir bg-white pb-[env(safe-area-inset-bottom)]"
      >
        <div className={cn(conteneur, "flex h-20 items-center justify-between gap-4")}>
          <p aria-live="polite" aria-atomic="true" className="min-w-0">
            <span className="block type-small">{pluriel(totaux.cartons, "carton")}</span>
            <span className="block whitespace-nowrap text-[1.375rem] font-semibold leading-7 tabular-nums">{euros(totaux.ht)} HT</span>
          </p>
          <Button onClick={onContinuer} disabled={apercu || totaux.cartons === 0}>
            Continuer
          </Button>
        </div>
      </section>

      <Detail produit={detail} onFermer={() => setDetail(null)} />
    </>
  );
}

function Prix({ produit }: { produit: ProduitOffre }) {
  const marge = margeParPiece(produit);
  return (
    <>
      <p className="mt-1">
        <span className={cn("text-[1.625rem] font-semibold leading-8 tabular-nums", couleurPrix)}>{euros(produit.prixPiece)}</span>{" "}
        <span className="type-small text-gris-600">HT la pièce</span>
      </p>
      <p className="mt-1 type-small">
        Carton de {pluriel(produit.piecesParCarton, "pièce")}&nbsp;: {euros(prixCarton(produit))}&nbsp;HT
      </p>
      <p className="mt-1 type-small">
        Minimum {pluriel(produit.minimum, "carton")} · {livraisonFranco(produit)}
      </p>
      {produit.prixConseille && (
        <p className="mt-1 type-small">
          Prix de vente conseillé {euros(produit.prixConseille)}&nbsp;TTC
          {marge && <> · votre marge {euros(marge)}&nbsp;HT par pièce</>}
        </p>
      )}
    </>
  );
}

/**
 * Fenêtre native : Échap, focus gardé dedans puis rendu au lien. Elle s'ouvre en haut, le focus sur le titre (un focus
 * laissé au navigateur irait sur « Fermer » et ferait défiler) ; « Fermer » reste sous la partie qui défile.
 */
function Detail({ produit, onFermer }: { produit: ProduitOffre | null; onFermer: () => void }) {
  const fenetre = useRef<HTMLDialogElement>(null);
  const contenu = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!produit) return;
    fenetre.current?.showModal();
    contenu.current?.querySelector("h2")?.focus({ preventScroll: true });
    contenu.current?.scrollTo(0, 0);
  }, [produit]);
  const blocs = produit
    ? [
        ["Description", produit.description],
        ["Caractéristiques", produit.caracteristiques],
        ["Conditionnement", produit.conditionnement],
      ].filter(([, texte]) => texte)
    : [];
  return (
    <dialog
      ref={fenetre}
      aria-labelledby="titre-detail"
      onClose={onFermer}
      onClick={(evenement) => evenement.target === evenement.currentTarget && fenetre.current?.close()}
      className="m-auto max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] max-w-[640px] flex-col overflow-hidden rounded-card open:flex bg-white text-noir transition-opacity duration-150 backdrop:bg-noir/60 starting:open:opacity-0"
    >
      {produit && (
        <>
        <div ref={contenu} className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 md:p-6">
          <Photo
            id={produit.photo}
            nom={produit.nom}
            sizes="(min-width: 768px) 592px, 100vw"
            prioritaire
            className="max-h-[calc(100dvh-164px)]"
          />
          <h2 id="titre-detail" tabIndex={-1} className="mt-5 outline-none text-[1.375rem] font-bold leading-7">
            {produit.nom}
          </h2>
          <Prix produit={produit} />
          {blocs.map(([intitule, texte]) => (
            <section key={intitule} className="mt-5">
              <h3 className="font-sans font-semibold">{intitule}</h3>
              <p className="mt-1 whitespace-pre-line text-gris-600">{texte}</p>
            </section>
          ))}
        </div>
        <div className="shrink-0 border-t border-gris-200 bg-white p-4 md:px-6">
          <Button variant="secondaire" className="w-full" onClick={() => fenetre.current?.close()}>
            Fermer
          </Button>
        </div>
        </>
      )}
    </dialog>
  );
}
