import type { ModePaiement, TauxTva } from "./calcul";

/** Mise en forme des textes de /offres. Espace insécable U+00A0 partout (l'espace fine n'existe pas dans les polices). */
const NBSP = "\u00a0";

export const milliers = (entier: number) => String(entier).replace(/\B(?=(\d{3})+$)/g, NBSP);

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

const dateParis = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", ...options });
const JOUR = dateParis({ day: "2-digit", month: "2-digit", year: "numeric" });
const HEURE = dateParis({ hour: "2-digit", minute: "2-digit" });
/** Heure de Paris partout, quel que soit le fuseau du serveur ou du téléphone. */
const parJour = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", ...options });
  return (jour: string) => format.format(new Date(`${jour}T12:00:00Z`)).replaceAll(" ", NBSP).replace(NBSP, " ");
};
/** « 2027-01-04 » → « lundi 4 janvier ». */
export const jourLong = parJour({ weekday: "long", day: "numeric", month: "long" });
const sansMois = parJour({ weekday: "long", day: "numeric" });
/** « du lundi 4 au vendredi 8 janvier », ou « le lundi 4 janvier ». */
export const periode = (debut: string, fin: string) =>
  debut === fin ? `le ${jourLong(debut)}` : `du ${debut.slice(0, 7) === fin.slice(0, 7) ? sansMois(debut) : jourLong(debut)} au ${jourLong(fin)}`;

export const jour = (iso: string | null) => (iso ? JOUR.format(new Date(iso)) : "");
export const heure = (iso: string | null) => (iso ? HEURE.format(new Date(iso)).replace(":", `${NBSP}h${NBSP}`) : "");

/** Texte en plusieurs lignes → lignes non vides. */
export const enLignes = (texte: string) => texte.split("\n").map((ligne) => ligne.trim()).filter(Boolean);

export const nomDuBon = (numero: string) => `BSA_Bon_de_commande_${numero}.pdf`;
export const PDF_OFFRE = "BSA_Offres_de_la_semaine.pdf";
/**
 * Version de la mise en page du PDF de l'offre et de son mail. À changer quand ce que reçoit un magasin change : aucun ancien
 * PDF gardé n'est servi, et une offre déjà testée doit l'être à nouveau.
 */
export const VERSION_PDF_OFFRE = "2-bon-vierge";
