import { montantLigne, type Delai, type LigneACalculer, type ModePaiement, type Totaux } from "@/lib/offres/calcul";
import { euros, livraisonFranco, modeEnPhrase, pluriel, pourcentage } from "@/lib/offres/format";

type Ligne = LigneACalculer & Partial<Delai> & { id: string; nom: string };

const rangee = "flex items-baseline justify-between gap-4";
const montant = "shrink-0 whitespace-nowrap tabular-nums";

/**
 * Produits et leur délai, total HT, TVA par taux, total TTC, paiement. `choix` : commande en cours, null tant que rien n'est
 * choisi. Sans lui, le paiement enregistré, avec un sous-total TTC par mode s'il y en a plusieurs (commandes plus anciennes).
 */
export function Recapitulatif({ lignes, totaux, choix }: { lignes: Ligne[]; totaux: Totaux; choix?: ModePaiement | null }) {
  const mode = choix === undefined ? totaux.paiements[0]?.mode : choix;
  return (
    <>
      <ul className="divide-y divide-gris-200">
        {lignes.map((ligne) => (
          <li key={ligne.id} className={`${rangee} py-3`}>
            <div className="min-w-0">
              <p className="break-words leading-6">{ligne.nom}</p>
              <p className="type-small text-gris-600">{pluriel(ligne.cartons, "carton")}</p>
              <p className="type-small text-gris-600">{livraisonFranco(ligne)}</p>
            </div>
            <p className={montant}>{euros(montantLigne(ligne))}</p>
          </li>
        ))}
      </ul>
      <dl className="grid gap-1 border-t border-noir pt-3">
        <div className={rangee}>
          <dt>Total HT</dt>
          <dd className={montant}>{euros(totaux.ht)}</dd>
        </div>
        {totaux.tva.map((part) => (
          <div key={part.taux} className={`${rangee} text-gris-600`}>
            <dt>TVA {pourcentage(part.taux)}</dt>
            <dd className={montant}>{euros(part.montant)}</dd>
          </div>
        ))}
        <div className={`${rangee} mt-1 text-[1.25rem] font-semibold leading-7`}>
          <dt>Total TTC</dt>
          <dd className={montant}>{euros(totaux.ttc)}</dd>
        </div>
      </dl>
      {choix === undefined && totaux.paiements.length > 1 ? (
        <div className="mt-4 border-t border-gris-200 pt-3">
          <h3 className="font-sans font-semibold">Paiement</h3>
          <dl className="mt-1 grid gap-1">
            {totaux.paiements.map((part) => (
              <div key={part.mode} className={rangee}>
                <dt>{part.mode}</dt>
                <dd className={montant}>{euros(part.ttc)}&nbsp;TTC</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <p aria-live="polite" className="mt-4 border-t border-gris-200 pt-3">
          Paiement&nbsp;: <span className={mode ? "font-semibold" : "text-gris-600"}>{mode ? modeEnPhrase(mode) : "à choisir"}</span>
        </p>
      )}
    </>
  );
}
