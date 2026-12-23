import type { ModePaiement, TauxTva } from "./calcul";

/** Mise en forme des textes de /offres. Espace insécable U+00A0 partout (l'espace fine n'existe pas dans les polices). */
const NBSP = "\u00a0";

const milliers = (entier: number) => String(entier).replace(/\B(?=(\d{3})+$)/g, NBSP);

/** 109056 → « 1 090,56 € » (sans passer par un nombre décimal). */
export function euros(centimes: number): string {
  const absolu = Math.abs(centimes);
  const signe = centimes < 0 ? "-" : "";
  return `${signe}${milliers(Math.trunc(absolu / 100))},${String(absolu % 100).padStart(2, "0")}${NBSP}€`;
}

export const pluriel = (nombre: number, mot: string) => `${milliers(nombre)}${NBSP}${mot}${nombre > 1 ? "s" : ""}`;

/** 55 → « 5,5 % ». */
export const pourcentage = (taux: TauxTva) => `${String(taux / 10).replace(".", ",")}${NBSP}%`;

/** « À 30 jours » → « Paiement à 30 jours ». */
export const libellePaiement = (mode: ModePaiement) => `Paiement ${mode.replace("À", "à").replace(/(\d+) /, `$1${NBSP}`)}`;

/** 12345678900012 → « 123 456 789 00012 » (toute autre saisie est rendue telle quelle). */
export function siretLisible(siret: string): string {
  const chiffres = siret.replace(/\s/g, "");
  return /^\d{14}$/.test(chiffres) ? chiffres.replace(/(\d{3})(\d{3})(\d{3})(\d{5})/, "$1 $2 $3 $4") : siret;
}
