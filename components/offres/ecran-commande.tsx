"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { controlClass, labelClass } from "@/components/ui/form-styles";
import { MODES_PROPOSES, type ModePropose, type Totaux } from "@/lib/offres/calcul";
import { modeEnPhrase, siretLisible } from "@/lib/offres/format";
import { coordonneesSchema, erreursDe, type Champ, type Coordonnees, type Erreurs } from "@/lib/offres/schema";
import type { ProduitOffre, TypeCommande } from "@/lib/offres/types";
import { cn } from "@/lib/utils";
import { conteneur, lien, LienTelephone, titre } from "./cadre";
import { Recapitulatif } from "./recapitulatif";

export type EtatEnvoi = "repos" | "envoi" | "echec";
type ChampTexte = Exclude<Champ, "facturationDifferente">;
type Definition = { cle: ChampTexte; libelle: string; moitie?: boolean; facultatif?: boolean } & Pick<
  ComponentProps<"input">,
  "type" | "inputMode" | "autoComplete" | "maxLength"
>;

const CHAMPS: Definition[] = [
  { cle: "magasin", libelle: "Magasin", autoComplete: "off", maxLength: 160 },
  { cle: "societe", libelle: "Société", autoComplete: "organization", maxLength: 160, moitie: true },
  { cle: "siret", libelle: "SIRET", inputMode: "numeric", autoComplete: "off", maxLength: 20, moitie: true },
  { cle: "contact", libelle: "Nom du contact", autoComplete: "name", maxLength: 120 },
  { cle: "portable", libelle: "Téléphone portable", type: "tel", autoComplete: "tel", maxLength: 40, moitie: true },
  { cle: "telephone", libelle: "Téléphone du magasin", type: "tel", autoComplete: "off", maxLength: 40, moitie: true, facultatif: true },
  { cle: "email", libelle: "E-mail", type: "email", inputMode: "email", autoComplete: "email", maxLength: 254 },
  { cle: "adresse", libelle: "Adresse de livraison", autoComplete: "shipping street-address", maxLength: 300 },
  { cle: "codePostal", libelle: "Code postal", inputMode: "numeric", autoComplete: "shipping postal-code", maxLength: 10, moitie: true },
  { cle: "ville", libelle: "Ville", autoComplete: "shipping address-level2", maxLength: 120, moitie: true },
];
const FACTURATION: Definition[] = [
  { cle: "facturationAdresse", libelle: "Adresse de facturation", autoComplete: "billing street-address", maxLength: 300 },
  { cle: "facturationCodePostal", libelle: "Code postal de facturation", inputMode: "numeric", autoComplete: "billing postal-code", maxLength: 10, moitie: true },
  { cle: "facturationVille", libelle: "Ville de facturation", autoComplete: "billing address-level2", maxLength: 120, moitie: true },
];

/** Écran 2 : coordonnées à gauche, récapitulatif à droite (en premier sur téléphone). */
export function EcranCommande({
  lignes,
  totaux,
  coordonnees,
  onCoordonnees,
  paiement,
  onPaiement,
  etat,
  avis,
  onCommander,
  onModifier,
}: {
  lignes: (ProduitOffre & { cartons: number })[];
  totaux: Totaux;
  coordonnees: Coordonnees;
  onCoordonnees: (valeurs: Coordonnees) => void;
  paiement: ModePropose | null;
  onPaiement: (mode: ModePropose) => void;
  etat: EtatEnvoi;
  avis: string;
  onCommander: (valeurs: Coordonnees, paiement: ModePropose, piege: string, type: TypeCommande) => void;
  onModifier: () => void;
}) {
  const [erreurs, setErreurs] = useState<Erreurs>({});
  /** Vrai après un envoi sans paiement choisi. */
  const [paiementManquant, setPaiementManquant] = useState(false);
  const erreurPaiement = paiementManquant && !paiement;
  const [piege, setPiege] = useState("");
  const formulaire = useRef<HTMLFormElement>(null);
  const alerte = useRef<HTMLDivElement>(null);
  const envoi = etat === "envoi";
  /** Bouton pressé en dernier : « Réessayer » refait la même demande. */
  const [voulu, setVoulu] = useState<TypeCommande>("En ligne");

  // Le bouton désactivé pendant l'envoi a perdu le focus : il va au message.
  useEffect(() => {
    if (etat === "echec" || avis) alerte.current?.focus();
  }, [etat, avis]);

  const changer = (champ: Champ, valeur: string | boolean) => {
    const valeurs = { ...coordonnees, [champ]: valeur };
    onCoordonnees(valeurs);
    // Une erreur affichée disparaît dès qu'elle est corrigée ; aucune nouvelle n'apparaît pendant la frappe.
    if (erreurs[champ]) setErreurs({ ...erreurs, [champ]: erreursDe(valeurs)[champ] });
  };
  const quitter = (champ: ChampTexte) => {
    setErreurs((actuelles) => ({ ...actuelles, [champ]: erreursDe(coordonnees)[champ] }));
    if (champ === "siret") onCoordonnees({ ...coordonnees, siret: siretLisible(coordonnees.siret) });
  };
  const envoyer = (type: TypeCommande) => {
    if (envoi) return;
    setVoulu(type);
    const trouvees = erreursDe(coordonnees);
    setErreurs(trouvees);
    const lues = coordonneesSchema.safeParse(coordonnees);
    setPaiementManquant(!paiement);
    if (lues.success && paiement) return onCommander(lues.data, paiement, piege, type);
    // Première erreur dans l'ordre de la page. Le groupe reçoit le focus par son premier choix, sans le cocher.
    const premier = [...CHAMPS, ...FACTURATION].find(({ cle }) => trouvees[cle])?.cle ?? (paiement ? "observations" : "paiement");
    formulaire.current?.querySelector<HTMLElement>(`[name="${premier}"]`)?.focus();
  };

  const champ = ({ cle, libelle, moitie, facultatif, ...attributs }: Definition) => (
    <div key={cle} className={cn("min-[640px]:col-span-2", moitie && "min-[640px]:col-span-1")}>
      <label htmlFor={`champ-${cle}`} className={labelClass}>
        {libelle}
        {!facultatif && <>&nbsp;*</>}
      </label>
      <input
        id={`champ-${cle}`}
        name={cle}
        value={coordonnees[cle]}
        onChange={(evenement) => changer(cle, evenement.target.value)}
        onBlur={() => quitter(cle)}
        aria-required={!facultatif}
        aria-invalid={Boolean(erreurs[cle])}
        aria-describedby={`erreur-${cle}`}
        className={cn(controlClass, "h-12")}
        {...attributs}
      />
      {/* Place réservée : une erreur qui apparaît ne déplace pas le bouton qu'on est en train de presser. */}
      <p id={`erreur-${cle}`} className="min-h-6 pt-1 type-small text-erreur">
        {erreurs[cle]}
      </p>
    </div>
  );

  return (
    <div className={cn(conteneur, "pb-16 pt-8 md:pt-12")}>
      <div className="mx-auto max-w-[1080px]">
        <h1 tabIndex={-1} className={titre}>
          Vérifiez et commandez
        </h1>
        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-16">
          <section
            aria-labelledby="titre-recapitulatif"
            className="self-start lg:sticky lg:top-6 lg:order-2 lg:max-h-[calc(100svh-48px)] lg:overflow-y-auto"
          >
            <h2 id="titre-recapitulatif" className="font-sans text-[1.125rem] font-semibold">
              Votre commande
            </h2>
            <Recapitulatif lignes={lignes} totaux={totaux} choix={paiement} />
          </section>

          <form
            ref={formulaire}
            noValidate
            aria-label="Vos coordonnées"
            onSubmit={(evenement) => {
              evenement.preventDefault();
              envoyer("En ligne");
            }}
          >
            <fieldset disabled={envoi} className="grid gap-x-4 gap-y-2 min-[640px]:grid-cols-2">
              <legend className="sr-only">Vos coordonnées</legend>
              <p className="mb-3 type-small text-gris-600 min-[640px]:col-span-2">Les champs marqués * sont obligatoires.</p>
              {CHAMPS.map(champ)}
              <label className="flex min-h-11 cursor-pointer items-center gap-3 min-[640px]:col-span-2">
                <input
                  type="checkbox"
                  name="facturationDifferente"
                  checked={coordonnees.facturationDifferente}
                  onChange={(evenement) => changer("facturationDifferente", evenement.target.checked)}
                  className="size-5 shrink-0 accent-noir"
                />
                Adresse de facturation différente
              </label>
              {coordonnees.facturationDifferente && FACTURATION.map(champ)}
              <fieldset
                role="radiogroup"
                aria-required="true"
                aria-invalid={erreurPaiement}
                aria-describedby="erreur-paiement"
                className="mt-2 min-w-0 min-[640px]:col-span-2"
              >
                <legend className={labelClass}>Mode de paiement&nbsp;*</legend>
                <div className="grid gap-2 min-[640px]:grid-cols-3">
                  {MODES_PROPOSES.map((mode) => (
                    // Le deuxième trait de la bordure est une ombre intérieure : choisir ne décale rien.
                    <label
                      key={mode}
                      className="flex min-h-12 cursor-pointer items-center gap-3 rounded-field border border-gris-400 bg-white px-4 py-2 text-noir has-checked:border-noir has-checked:shadow-[inset_0_0_0_1px_var(--color-noir)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-noir"
                    >
                      <input
                        type="radio"
                        name="paiement"
                        value={mode}
                        checked={paiement === mode}
                        onChange={() => onPaiement(mode)}
                        className="size-5 shrink-0 accent-noir outline-none"
                      />
                      {modeEnPhrase(mode).replace("à", "À")}
                    </label>
                  ))}
                </div>
                <p id="erreur-paiement" className="min-h-6 pt-1 type-small text-erreur">
                  {erreurPaiement && "Choisissez un mode de paiement."}
                </p>
              </fieldset>
              <div className="min-[640px]:col-span-2">
                <label htmlFor="champ-observations" className={labelClass}>
                  Observations
                </label>
                <textarea
                  id="champ-observations"
                  name="observations"
                  rows={3}
                  maxLength={500}
                  value={coordonnees.observations}
                  onChange={(evenement) => changer("observations", evenement.target.value)}
                  aria-describedby="aide-observations"
                  className={cn(controlClass, "block min-h-24 py-3")}
                />
                <p id="aide-observations" className="pt-1 type-small text-gris-600">
                  500 caractères maximum
                </p>
              </div>
              {/* Champ piège, comme sur les autres formulaires du site : invisible, un robot le remplit. */}
              <div aria-hidden="true" className="sr-only">
                <label>
                  Ne pas remplir
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" value={piege} onChange={(evenement) => setPiege(evenement.target.value)} />
                </label>
              </div>
            </fieldset>

            <div ref={alerte} tabIndex={-1} role="alert" className="outline-none">
              {avis && <p className="mt-6 rounded-field border border-noir p-4 font-semibold">{avis}</p>}
              {etat === "echec" && (
                <div className="mt-6 rounded-field border border-erreur p-4">
                  <p className="font-semibold text-erreur">
                    La commande n&apos;a pas pu être confirmée. Réessayez, ou appelez le <LienTelephone />
                  </p>
                  <Button type="button" variant="secondaire" className="mt-3" onClick={() => envoyer(voulu)}>
                    Réessayer
                  </Button>
                </div>
              )}
            </div>

            <p className="mt-6 type-small">
              En cliquant sur Commander, vous passez une commande ferme au nom de votre société.{" "}
              <a href="/confidentialite" target="_blank" rel="noopener noreferrer" className={lien}>
                Confidentialité
              </a>
            </p>
            <Button type="submit" disabled={envoi} className="mt-3 h-[52px] w-full md:h-[52px]">
              {envoi && voulu === "En ligne" ? "Envoi en cours…" : "Commander"}
            </Button>
            <Button
              type="button"
              variant="secondaire"
              disabled={envoi}
              onClick={() => envoyer("Bon à signer")}
              className="mt-3 h-auto min-h-[52px] w-full whitespace-normal bg-white py-2 leading-5 md:h-auto"
            >
              {envoi && voulu === "Bon à signer" ? "Envoi en cours…" : "Je préfère un bon de commande à signer"}
            </Button>
            <p className="mt-2 type-small text-gris-600">
              Avec le bon à signer, votre commande n&apos;est validée qu&apos;à la réception du bon signé.
            </p>
            <p role="status" className="sr-only">
              {envoi ? "Envoi en cours" : ""}
            </p>
            <button type="button" onClick={onModifier} disabled={envoi} className={cn("mt-3 min-h-11 font-semibold", lien)}>
              Modifier les quantités
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
