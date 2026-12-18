import type { SiteObject } from "@/lib/bsa/contract";
import { formatNumber } from "@/lib/utils";

/** Nom affiché d'un objet du catalogue : FR `name`, EN `nameEn ?? name`. */
export function objectName(object: Pick<SiteObject, "name" | "nameEn">, locale: string): string {
  return locale === "en" ? (object.nameEn ?? object.name) : object.name;
}

/** Nom affiché d'une famille. */
export function familyName(family: { name: string; nameEn: string }, locale: string): string {
  return locale === "en" ? family.nameEn : family.name;
}

/** Prix unitaire HT : `Intl.NumberFormat` fr-FR / en-GB, en euros (espace fine remplacée par une insécable). */
export function formatPrice(cents: number, locale: string): string {
  const text = new Intl.NumberFormat(locale === "en" ? "en-GB" : "fr-FR", { style: "currency", currency: "EUR" }).format(
    cents / 100,
  );
  return text.replace(/\u202f/g, "\u00a0");
}

/** Entier avec séparateur de milliers de la langue (1 000 / 1,000). */
export function formatQuantity(value: number, locale: string): string {
  return formatNumber(value, locale === "en" ? "en-GB" : "fr-FR");
}

/**
 * Insère `material` / `marking` dans une phrase : première lettre en minuscule, sauf si la deuxième lettre est une
 * majuscule (sigle : « PVC », « PET »).
 */
export function lowerFirst(value: string): string {
  if (value.length > 1 && value[1] === value[1].toUpperCase() && value[1] !== value[1].toLowerCase()) return value;
  return value.charAt(0).toLocaleLowerCase("fr-FR") + value.slice(1);
}

/** Minuscules sans accents (choix des objets d'une page d'occasion par mots clés). */
export function normalizeText(value: string): string {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
