"use client";

import { useEffect, useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { calculerTotaux } from "@/lib/offres/calcul";
import type { Session } from "@/lib/offres/session";
import { cn } from "@/lib/utils";
import { colonne, conteneur, lien, LienEmail, LienTelephone, titre } from "./cadre";
import { Recapitulatif } from "./recapitulatif";

/** Le mail part après l'enregistrement : quelques questions espacées, puis on n'en parle plus. */
const ATTENTES_MS = [3000, 5000, 8000, 12_000, 20_000];

/** Vrai si le mail n'a pas pu partir : on ne laisse pas le magasin l'attendre. */
function useMailEnEchec(numero: string, jeton: string): boolean {
  const [echec, setEchec] = useState(false);
  useEffect(() => {
    let minuteur = 0;
    let essai = 0;
    const demander = () => {
      minuteur = window.setTimeout(async () => {
        const mail = await fetch(`/api/offres/bon/${numero}/etat?j=${jeton}`)
          .then((reponse) => reponse.json())
          .then((corps) => corps.mail as string | undefined)
          .catch(() => "");
        if (mail === "Échec") setEchec(true);
        else if (mail !== "Envoyé" && ++essai < ATTENTES_MS.length) demander();
      }, ATTENTES_MS[essai]);
    };
    demander();
    return () => window.clearTimeout(minuteur);
  }, [numero, jeton]);
  return echec;
}

/** Écran 3 : affiché seulement après la réponse positive du serveur. */
export function EcranMerci({ commande, onRetour }: { commande: NonNullable<Session["merci"]>; onRetour: () => void }) {
  const { numero, jeton, type } = commande;
  const echec = useMailEnEchec(numero, jeton);
  const aSigner = type === "Bon à signer";
  return (
    <div className={cn(conteneur, "pb-16 pt-8 md:pt-12")}>
      <div className={colonne}>
        <h1 tabIndex={-1} className={titre}>
          {aSigner ? "Votre bon de commande est prêt" : "Merci, votre commande est enregistrée"}
        </h1>
        <p className="mt-4 text-[1.125rem] font-semibold">{aSigner ? "Bon de commande" : "Commande"} {numero}</p>
        {commande.differente && (
          <p className="mt-2">
            Votre premier envoi avait bien été reçu&nbsp;: voici ce qui est enregistré. Pour le modifier, appelez le{" "}
            <LienTelephone />.
          </p>
        )}
        {aSigner && (
          <p className="mt-2">
            Signez-le et renvoyez-le à <LienEmail />. La commande sera validée à sa réception.
          </p>
        )}
        <a
          href={`/api/offres/bon/${numero}?j=${jeton}`}
          className={cn(buttonVariants({ variant: aSigner ? "principal" : "secondaire" }), "mt-5 h-[52px] w-full sm:w-auto md:h-[52px]")}
        >
          Télécharger le bon de commande
        </a>
        <p role="status" className="mt-2 min-h-6 type-small text-gris-600">
          {echec
            ? "Le mail n'a pas pu partir. Téléchargez votre bon de commande ici."
            : "Vous allez recevoir votre bon de commande par mail."}
        </p>
        <p className="mt-2 text-gris-600">
          {!aSigner && <>Raphael Ayache vous confirme la livraison rapidement. </>}Une question&nbsp;? <LienTelephone /> ou{" "}
          <LienEmail />
        </p>
        <h2 className="sr-only">Récapitulatif</h2>
        <div className="mt-8 border-t border-gris-200">
          <Recapitulatif lignes={commande.lignes} totaux={calculerTotaux(commande.lignes)} />
        </div>
        <button type="button" onClick={onRetour} className={cn("mt-6 min-h-11 font-semibold", lien)}>
          Revenir aux offres
        </button>
      </div>
    </div>
  );
}
