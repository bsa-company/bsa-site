import { calculerTotaux } from "@/lib/offres/calcul";
import type { Session } from "@/lib/offres/session";
import { cn } from "@/lib/utils";
import { conteneur, lien, LienEmail, LienTelephone, titre } from "./cadre";
import { Recapitulatif } from "./recapitulatif";

/** Écran 3 : affiché seulement après la réponse positive du serveur. */
export function EcranMerci({ commande, onRetour }: { commande: NonNullable<Session["merci"]>; onRetour: () => void }) {
  return (
    <div className={cn(conteneur, "pb-16 pt-8 md:pt-12")}>
      <div className="max-w-[640px]">
        <h1 tabIndex={-1} className={titre}>
          Merci, votre commande est enregistrée
        </h1>
        <p className="mt-4 text-[1.125rem] font-semibold">Commande {commande.numero}</p>
        {commande.differente && (
          <p className="mt-2">
            Votre premier envoi avait bien été reçu&nbsp;: voici les quantités enregistrées. Pour les modifier, appelez le{" "}
            <LienTelephone />.
          </p>
        )}
        <p className="mt-2 text-gris-600">
          Raphael Ayache vous confirme la livraison rapidement. Une question&nbsp;? <LienTelephone /> ou <LienEmail />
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
