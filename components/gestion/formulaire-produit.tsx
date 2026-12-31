"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { controlClass, labelClass } from "@/components/ui/form-styles";
import { lien, titre } from "@/components/offres/cadre";
import { ecartConseille, TAUX_TVA, type TauxTva } from "@/lib/offres/calcul";
import { euros, pourcentage } from "@/lib/offres/format";
import { erreursDeSaisie, LIMITES, nombresDe, produitDe, SAISIE_VIDE, saisieDe, type ErreursSaisie, type Saisie } from "@/lib/offres/schema-gestion";
import { cn } from "@/lib/utils";
import { garderBrouillon, lireBrouillon } from "./brouillons";
import { Attente, conteneur, Neuf } from "./cadre";
import { ChampFiche } from "./champ-fiche";
import { ChampPhoto } from "./champ-photo";
import { useNavigateur } from "./client";
import { enAttenteDe, enregistrerProduit, oublierEchec, useDonnees, useListes } from "./donnees";
import { Fenetre } from "./fenetre";
import { useGarde } from "./garde";
import { Lien } from "./lien";
import { Introuvable, Recharger } from "./recharger";

type ChampTexte = "nom" | "prixPiece" | "piecesParCarton" | "minimum" | "prixConseille";

/** Identifiant choisi ici, une fois : un double appui ou un envoi rejoué ne crée qu'un produit. */
const nouvelIdentifiant = () => {
  const signes = "abcdefghijkmnpqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (octet) => signes[octet % 32]).join("");
};

/** Le brouillon de l'onglet n'est lu que dans le navigateur : le serveur rend le squelette. */
export function NouveauProduit() {
  useListes(null);
  return useNavigateur() ? (
    <Neuf>
      <Formulaire id={null} connu={SAISIE_VIDE} />
    </Neuf>
  ) : (
    <SqueletteFormulaire titrePage="Ajouter un produit" />
  );
}

export function ModifierProduit() {
  const { id } = useParams<{ id: string }>();
  useListes("gestion");
  const navigateur = useNavigateur();
  const { produits, pannes } = useDonnees();
  const produit = produits?.find((p) => p.id === id);
  // Ajout refusé par le réseau : le Google Sheet ne connaît pas ce produit, sa saisie est dans l'onglet.
  const [jamaisEnregistre] = useState(() => (typeof window === "undefined" ? false : Boolean(lireBrouillon(id, SAISIE_VIDE)?.nouveau)));
  if (navigateur && (produit || (produits && jamaisEnregistre))) {
    return (
      <Neuf key={id}>
        <Formulaire id={id} connu={produit ? saisieDe(produit) : SAISIE_VIDE} ajout={!produit} />
      </Neuf>
    );
  }
  if (produits) return <Introuvable>Ce produit est introuvable.</Introuvable>;
  return pannes.gestion ? <Recharger /> : <SqueletteFormulaire titrePage="Modifier le produit" />;
}

const Retour = () => (
  <Lien href="/gestion" className={cn("inline-flex min-h-11 items-center type-small font-semibold", lien)}>
    Retour à la liste
  </Lien>
);

export function SqueletteFormulaire({ titrePage }: { titrePage: string }) {
  const champ = (
    <div>
      <Attente className="mb-2 h-5 w-32" />
      <Attente className="h-12 w-full rounded-field" />
      <div className="h-6" />
    </div>
  );
  return (
    <main className={cn(conteneur, "pb-12 pt-6 md:pt-10")} aria-busy="true">
      <div className="mx-auto max-w-[720px]">
        <Retour />
        <h1 className={cn(titre, "mt-1")}>{titrePage}</h1>
        <p role="status" className="sr-only">
          Chargement du formulaire
        </p>
        <div aria-hidden="true" className="mt-6">
          <p className="mb-4 type-small text-gris-600">Les champs marqués * sont obligatoires.</p>
          <p className={labelClass}>Photo principale&nbsp;*</p>
          <div className="aspect-[4/3] w-full rounded-card bg-[#f7f7f6]" />
          <div className="h-6" />
          <div className="mt-3">{champ}</div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {champ}
            {champ}
            {champ}
            {champ}
          </div>
        </div>
      </div>
    </main>
  );
}

/** `ajout` : produit que le Google Sheet ne connaît pas encore. */
function Formulaire({ id: idConnu, connu, ajout = idConnu === null }: { id: string | null; connu: Saisie; ajout?: boolean }) {
  const routeur = useRouter();
  const [enregistre, setEnregistre] = useState(connu);
  const [depart] = useState(() => lireBrouillon(idConnu, enregistre));
  const [id] = useState(() => idConnu ?? depart?.id ?? nouvelIdentifiant());
  const [saisie, setSaisie] = useState<Saisie>(depart?.saisie ?? enregistre);
  const [retrouve, setRetrouve] = useState(Boolean(depart));
  const [erreurs, setErreurs] = useState<ErreursSaisie>({});
  const [occupees, setOccupees] = useState<Record<string, boolean>>({});
  const [envoi, setEnvoi] = useState(false);
  const [message, setMessage] = useState("");
  /** Produit confié à la file d'écriture : ce formulaire ne touche plus à sa copie de secours. */
  const enCours = useRef(false);
  const formulaire = useRef<HTMLFormElement>(null);
  const fiche = useRef<HTMLFormElement>(null);

  const modifie = JSON.stringify(saisie) !== JSON.stringify(enregistre);
  // Version plus récente reçue pendant qu'on regarde : elle remplace une saisie intacte, jamais une saisie commencée.
  if (JSON.stringify(connu) !== JSON.stringify(enregistre) && !envoi) {
    setEnregistre(connu);
    if (!modifie) setSaisie(connu);
  }
  useEffect(() => {
    if (enCours.current) return;
    if (modifie) garderBrouillon(idConnu, { id, saisie, nouveau: ajout });
    // Un enregistrement encore en route garde sa copie de secours.
    else if (!enAttenteDe(id)) garderBrouillon(idConnu, null);
  }, [idConnu, id, saisie, modifie, ajout]);
  const garde = useGarde(modifie && !envoi, () => garderBrouillon(idConnu, null));

  // Une photo envoyée arrive après d'autres frappes : toujours partir de la saisie du moment.
  const changer = (modification: Partial<Saisie> | ((actuelle: Saisie) => Partial<Saisie>)) => {
    setMessage("");
    setSaisie((actuelle) => ({ ...actuelle, ...(typeof modification === "function" ? modification(actuelle) : modification) }));
  };
  const visibles = Object.fromEntries(Object.entries(erreursDeSaisie(saisie)).filter(([champ]) => champ in erreurs)) as ErreursSaisie;
  const occuper = (cle: string) => (occupe: boolean) => setOccupees((toutes) => ({ ...toutes, [cle]: occupe }));

  /** Produit vérifié, ou null après avoir montré la première erreur. */
  const verifier = () => {
    const trouvees = erreursDeSaisie(saisie);
    setErreurs(trouvees);
    if (Object.values(occupees).some(Boolean)) {
      setMessage(occupees.fiche ? "Attendez la fin de l'envoi de la fiche technique." : "Attendez la fin de l'envoi de la photo.");
      return null;
    }
    const produit = produitDe(id, saisie);
    if (produit) return produit;
    const ordre = ["photo", "nom", "prixPiece", "piecesParCarton", "minimum", "livraison", "prixConseille"] as const;
    const premier = ordre.find((champ) => trouvees[champ]);
    if (premier) formulaire.current?.querySelector<HTMLElement>(`[data-champ="${premier}"]`)?.focus();
    else setMessage("Un texte est trop long. Raccourcissez-le, puis réessayez.");
    return null;
  };
  /** La liste montre le produit tout de suite. L'écriture suit ; si elle échoue, la liste propose de reprendre la saisie. */
  const enregistrer = () => {
    if (enCours.current) return;
    const produit = verifier();
    if (!produit) return;
    enCours.current = true;
    setEnvoi(true);
    garderBrouillon(idConnu, null);
    garderBrouillon(id, { id, saisie, nouveau: ajout });
    enregistrerProduit(produit, ajout);
    routeur.replace("/gestion");
  };
  const voirLaFiche = () => {
    const produit = verifier();
    if (!produit || !fiche.current) return;
    (fiche.current.elements.namedItem("produit") as HTMLInputElement).value = JSON.stringify(produit);
    fiche.current.submit();
  };

  const lus = nombresDe(saisie);
  const carton = lus.prixPiece && lus.piecesParCarton ? lus.prixPiece * lus.piecesParCarton : null;
  const marge = lus.prixPiece ? ecartConseille({ prixPiece: lus.prixPiece, tva: saisie.tva, prixConseille: lus.prixConseille }) : null;

  const texte = (cle: ChampTexte, libelle: ReactNode, attributs: ComponentProps<"input"> = {}) => (
    <div>
      <label htmlFor={`champ-${cle}`} className={labelClass}>
        {libelle}
      </label>
      <input
        id={`champ-${cle}`}
        data-champ={cle}
        value={saisie[cle]}
        onChange={(evenement) => changer({ [cle]: evenement.target.value })}
        onBlur={() => saisie[cle].trim() && setErreurs((e) => ({ ...e, [cle]: "" }))}
        autoComplete="off"
        aria-invalid={Boolean(visibles[cle])}
        aria-describedby={`erreur-${cle}`}
        className={cn(controlClass, "h-12")}
        {...attributs}
      />
      <p id={`erreur-${cle}`} className="min-h-6 pt-1 type-small text-erreur">
        {visibles[cle]}
      </p>
    </div>
  );
  const jours = (cle: "livraisonMin" | "livraisonMax", libelle: string) => (
    <input
      id={`champ-${cle}`}
      data-champ={cle === "livraisonMin" ? "livraison" : undefined}
      aria-label={libelle}
      inputMode="numeric"
      maxLength={3}
      autoComplete="off"
      value={saisie[cle]}
      onChange={(evenement) => changer({ [cle]: evenement.target.value })}
      aria-required="true"
      aria-invalid={Boolean(visibles.livraison)}
      aria-describedby="erreur-livraison"
      className={cn(controlClass, "h-12 w-24")}
    />
  );
  const zone = (cle: "description" | "caracteristiques" | "conditionnement", libelle: string, aide: string, max: number, lignes: number) => (
    <div>
      <label htmlFor={`champ-${cle}`} className={labelClass}>
        {libelle}
      </label>
      <textarea
        id={`champ-${cle}`}
        rows={lignes}
        maxLength={max}
        value={saisie[cle]}
        onChange={(evenement) => changer({ [cle]: evenement.target.value })}
        aria-describedby={`aide-${cle}`}
        className={cn(controlClass, "block py-3")}
      />
      <p id={`aide-${cle}`} className="pt-1 type-small text-gris-600">
        {aide}
      </p>
    </div>
  );

  return (
    <main className={cn(conteneur, "pb-12 pt-6 md:pt-10")}>
      <div className="mx-auto max-w-[720px]">
        <Retour />
        <h1 className={cn(titre, "mt-1")}>{ajout ? "Ajouter un produit" : "Modifier le produit"}</h1>
        {retrouve && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 rounded-field bg-gris-100 px-4 py-1">
            <p className="py-2 type-small">Votre saisie non enregistrée a été retrouvée.</p>
            <button
              type="button"
              className={cn("min-h-11 type-small font-semibold", lien)}
              onClick={() => {
                setSaisie(enregistre);
                setErreurs({});
                setRetrouve(false);
                oublierEchec(id);
              }}
            >
              L&apos;effacer
            </button>
          </div>
        )}
        <form
          ref={formulaire}
          noValidate
          className="mt-6"
          onSubmit={(evenement) => {
            evenement.preventDefault();
            enregistrer();
          }}
        >
          <p className="mb-4 type-small text-gris-600">Les champs marqués * sont obligatoires.</p>
          <p className={labelClass} id="titre-photo">
            Photo principale&nbsp;*
          </p>
          <ChampPhoto
            key={retrouve ? "retrouve" : "propre"}
            id="photo-principale"
            nom="photo"
            libelle="Ajouter une photo"
            photo={saisie.photo}
            erreur={visibles.photo}
            onPhoto={(photo) => changer({ photo })}
            onOccupe={occuper("principale")}
          />
          <div className="mt-3">{texte("nom", <>Nom du produit&nbsp;*</>, { maxLength: LIMITES.nom })}</div>
          <div className="grid grid-cols-2 items-end gap-x-4 gap-y-2">
            {texte("prixPiece", <>Prix HT la pièce&nbsp;(€)&nbsp;*</>, { inputMode: "decimal", maxLength: 12 })}
            {texte("piecesParCarton", <>Pièces par carton&nbsp;*</>, { inputMode: "numeric", maxLength: 7 })}
            {texte("minimum", <>Minimum (cartons)&nbsp;*</>, { inputMode: "numeric", maxLength: 5 })}
            <div>
              <label htmlFor="champ-tva" className={labelClass}>
                TVA&nbsp;*
              </label>
              <select
                id="champ-tva"
                value={saisie.tva}
                onChange={(evenement) => changer({ tva: Number(evenement.target.value) as TauxTva })}
                className={cn(controlClass, "h-12")}
              >
                {TAUX_TVA.map((taux) => (
                  <option key={taux} value={taux}>
                    {pourcentage(taux)}
                  </option>
                ))}
              </select>
              <p className="min-h-6" />
            </div>
          </div>
          <fieldset
            className="mt-2 min-w-0"
            onBlur={(evenement) => {
              // En passant d'un champ à l'autre, la saisie n'est pas finie.
              if (!evenement.currentTarget.contains(evenement.relatedTarget)) setErreurs((e) => ({ ...e, livraison: "" }));
            }}
          >
            <legend className={labelClass}>Délai de livraison&nbsp;*</legend>
            <div className="flex items-center gap-3">
              <span>De</span>
              {jours("livraisonMin", "Délai de livraison, de (jours)")}
              <span>à</span>
              {jours("livraisonMax", "Délai de livraison, à (jours)")}
              <span>jours</span>
            </div>
            <p id="erreur-livraison" className="min-h-6 pt-1 type-small text-erreur">
              {visibles.livraison}
            </p>
          </fieldset>
          <p aria-live="polite" className="rounded-field bg-gris-100 p-4">
            {carton ? (
              <>
                Le carton&nbsp;: <strong className="whitespace-nowrap font-semibold">{euros(carton)}&nbsp;HT</strong>.
                {lus.minimum && (
                  <>
                    {" "}
                    Commande minimum&nbsp;: <strong className="whitespace-nowrap font-semibold">{euros(carton * lus.minimum)}&nbsp;HT</strong>.
                  </>
                )}
              </>
            ) : (
              "Le prix du carton s'affichera ici."
            )}
          </p>
          <div className="mt-5">{texte("prixConseille", "Prix de vente conseillé TTC (€), facultatif", { inputMode: "decimal", maxLength: 12 })}</div>
          <p aria-live="polite" className={cn("type-small", marge !== null && "mb-4 rounded-field p-4", marge !== null && (marge < 0 ? "border border-noir font-semibold" : "bg-gris-100"))}>
            {marge !== null &&
              (marge < 0
                ? `Attention : à ce prix conseillé, le magasin perd ${euros(-marge)} HT par pièce. Vous pouvez quand même enregistrer.`
                : `Marge du magasin : ${euros(marge)} HT par pièce`)}
          </p>

          <h2 className="mt-6 text-[1.375rem] font-bold leading-7">Pour la fiche PDF</h2>
          <div className="mt-4 grid gap-5">
            {zone("description", "Description courte", `${saisie.description.length} / ${LIMITES.description} caractères`, LIMITES.description, 2)}
            {zone("caracteristiques", "Caractéristiques", "Une par ligne", LIMITES.liste, 4)}
            {zone("conditionnement", "Conditionnement", "Une ligne par information", LIMITES.liste, 4)}
          </div>

          <h2 className="mt-8 text-[1.375rem] font-bold leading-7">Photos supplémentaires</h2>
          <p className="mt-1 type-small text-gris-600">2 maximum, pour la fiche PDF.</p>
          <div className="mt-4 grid grid-cols-2 gap-4">
            {Array.from({ length: Math.min(2, saisie.supplements.length + 1) }, (_, i) => {
              const supplement = saisie.supplements[i];
              return (
                <div key={i}>
                  <ChampPhoto
                    key={supplement ? "posee" : "libre"}
                    id={`photo-${i + 2}`}
                    nom={`photo-${i + 2}`}
                    libelle="Ajouter"
                    petite
                    photo={supplement?.photo ?? ""}
                    onOccupe={occuper(`supplement-${i}`)}
                    onPhoto={(photo) => {
                      occuper(`supplement-${i}`)(false);
                      changer(({ supplements }) => ({
                        supplements: i < supplements.length ? supplements.map((s, j) => (j === i ? { ...s, photo } : s)) : [...supplements, { photo, legende: "" }],
                      }));
                    }}
                  />
                  {supplement && (
                    <>
                      <label htmlFor={`legende-${i}`} className={cn(labelClass, "mt-1")}>
                        Légende
                      </label>
                      <input
                        id={`legende-${i}`}
                        value={supplement.legende}
                        maxLength={LIMITES.legende}
                        autoComplete="off"
                        onChange={(evenement) =>
                          changer(({ supplements }) => ({ supplements: supplements.map((s, j) => (j === i ? { ...s, legende: evenement.target.value } : s)) }))
                        }
                        className={cn(controlClass, "h-12")}
                      />
                      <button
                        type="button"
                        className={cn("min-h-11 type-small font-semibold", lien)}
                        aria-label={`Retirer la photo ${i + 2}`}
                        onClick={() => changer(({ supplements }) => ({ supplements: supplements.filter((_s, j) => j !== i) }))}
                      >
                        Retirer
                      </button>
                    </>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-6">
            <ChampFiche
              key={retrouve ? "retrouve" : "propre"}
              fiche={saisie.ficheTechnique}
              onFiche={(ficheTechnique) => changer({ ficheTechnique })}
              onOccupe={occuper("fiche")}
            />
          </div>

          <p role="alert" className={cn(message && "mt-6 rounded-field border border-erreur p-4 font-semibold text-erreur")}>
            {message}
          </p>
          <div className="mt-8 grid gap-3 md:grid-cols-2">
            <Button variant="secondaire" className="h-[52px] md:h-[52px]" onClick={voirLaFiche} type="button">
              Voir la fiche PDF
            </Button>
            <div
              data-barre-mobile
              className="max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:border-t max-md:border-noir max-md:bg-white max-md:px-4 max-md:pb-[calc(14px+env(safe-area-inset-bottom))] max-md:pt-3.5"
            >
              <Button type="submit" disabled={envoi} className="h-[52px] w-full md:h-[52px]">
                {envoi ? "Enregistrement…" : "Enregistrer"}
              </Button>
            </div>
          </div>
        </form>
        <form ref={fiche} method="post" action="/api/gestion/fiche" target="_blank" hidden>
          <input type="hidden" name="produit" defaultValue="" />
        </form>
      </div>
      {garde.ouverte && (
        <Fenetre
          titre="Quitter sans enregistrer ?"
          confirmer="Rester sur la page"
          annuler="Quitter sans enregistrer"
          onConfirmer={garde.rester}
          onFermer={garde.rester}
          onAnnuler={garde.quitter}
        >
          Vos changements seront perdus.
        </Fenetre>
      )}
    </main>
  );
}
