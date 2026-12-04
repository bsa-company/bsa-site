export { cn } from "cn";

/**
 * Nombre formaté selon la langue (« 1 200 », "1,200"). Le séparateur de milliers français d'Intl est l'espace
 * fine insécable (U+202F), absente des polices du site : elle est remplacée par l'espace insécable (U+00A0).
 */
export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value).replace(/ /g, " ");
}
