import { SITE_POLES, SITE_REQUEST_TYPES, HEADCOUNT_RANGES, type SiteRequestType } from "@/lib/bsa/contract";

/**
 * Formulaire unique de demande (cahier des pages, partie B) : champs par type, règles de validation et messages,
 * communs au navigateur (validation à la sortie de chaque champ touché, puis à l'envoi) et à la route serveur
 * /api/demande (mêmes règles, mêmes messages, dans la langue de la page). Les limites sont celles du contrat
 * (lib/bsa/contract.ts) : la plateforme ne refuse donc jamais une demande que ce formulaire accepte.
 */

export type RequestType = SiteRequestType;
export const REQUEST_TYPES = SITE_REQUEST_TYPES;
/** Types proposés par le sélecteur « Votre demande » de /entreprises (B1). */
export const SELECTOR_TYPES = ["devis", "catalogue", "echantillons", "rappel", "question"] as const satisfies readonly RequestType[];
export const HEADCOUNTS = HEADCOUNT_RANGES;
export const POLES = SITE_POLES;
export type Headcount = (typeof HEADCOUNTS)[number];
export type PoleValue = (typeof POLES)[number];

/** Champs dans l'ordre d'affichage (B3). `logo` est le fichier joint. */
export const FIELD_ORDER = [
  "name",
  "company",
  "role",
  "email",
  "phone",
  "companySite",
  "headcount",
  "poles",
  "products",
  "shippingAddress",
  "moment",
  "addresses",
  "date",
  "message",
  "logo",
] as const;
export type Field = (typeof FIELD_ORDER)[number];
export type TextField = Exclude<Field, "poles" | "logo">;

type Need = "O" | "F";
const O: Need = "O";
const F: Need = "F";

/** Champs par type (B3) : O = obligatoire, F = facultatif, absent = retiré du DOM et non envoyé. */
export const FIELDS_BY_TYPE: Record<RequestType, Partial<Record<Field, Need>>> = {
  devis: { name: O, company: O, role: F, email: O, phone: F, companySite: F, headcount: O, poles: O, products: F, addresses: F, date: F, message: F, logo: F },
  catalogue: { name: O, company: O, email: O, companySite: O, logo: F },
  echantillons: { name: O, company: O, role: F, email: O, phone: F, products: F, shippingAddress: O, message: F, logo: F },
  rappel: { name: O, company: F, email: O, phone: O, moment: F, message: F },
  objet_sur_mesure: { name: O, company: O, role: F, email: O, phone: F, companySite: F, products: F, addresses: F, date: F, message: O, logo: F },
  dossier_fournisseur: { name: O, company: O, role: F, email: O, phone: F, message: F },
  acces_espace: { email: O },
  question: { name: F, company: F, email: O, message: O },
};

export function fieldsOf(type: RequestType): Field[] {
  return FIELD_ORDER.filter((field) => FIELDS_BY_TYPE[type][field]);
}

/** Obligatoire pour ce type ? (« Site web » d'une demande de catalogue : obligatoire sauf si un logo est joint.) */
export function isRequired(type: RequestType, field: Field, hasLogo = false): boolean {
  if (type === "catalogue" && field === "companySite") return !hasLogo;
  return FIELDS_BY_TYPE[type][field] === O;
}

/** Longueurs maximales (contrat). `message` : 2 000 moins les lignes du pack de secours (B5). */
export const MAX: Record<TextField, number> = {
  name: 120,
  company: 160,
  role: 120,
  email: 200,
  phone: 30,
  companySite: 200,
  headcount: 20,
  products: 1000,
  shippingAddress: 400,
  moment: 80,
  addresses: 10,
  date: 10,
  message: 2000,
};
export const MESSAGE_MAX = 2000;

/** Regex du contrat (lib/bsa/contract.ts). */
export const PHONE_RE = /^[+0-9][0-9 .()-]{7,20}$/;
export const WEBSITE_RE = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/\S*)?$/i;
/** Même expression que `z.string().email()` de zod 3 (contrat). */
export const EMAIL_RE = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9-]*\.)+[A-Z]{2,}$/i;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export type Values = Record<TextField, string> & { poles: PoleValue[] };

export const EMPTY_VALUES: Values = {
  name: "",
  company: "",
  role: "",
  email: "",
  phone: "",
  companySite: "",
  headcount: "",
  poles: [],
  products: "",
  shippingAddress: "",
  moment: "",
  addresses: "",
  date: "",
  message: "",
};

/** Clé du message d'erreur (messages `demande.errors.*`) et paramètre éventuel (`max` : nombre de caractères). */
export type ErrorKey =
  | "nameRequired"
  | "companyRequired"
  | "emailRequired"
  | "emailFormat"
  | "phoneFormat"
  | "phoneRequired"
  | "siteFormat"
  | "siteOrLogo"
  | "headcount"
  | "poles"
  | "need"
  | "addresses"
  | "dateInvalid"
  | "datePast"
  | "shippingRequired"
  | "messageSurMesure"
  | "messageQuestion"
  | "max"
  | "logoTooLarge"
  | "logoFormat"
  | "summary";
export type FieldError = { key: ErrorKey; max?: number };

export type Context = {
  /** Un logo est joint (fichier choisi ou logo du configurateur). */
  hasLogo: boolean;
  /** Un résumé (sélection, pack ou objet) accompagne la demande (règle devis). */
  hasSummary: boolean;
  /** Longueur des lignes du pack de secours écrites en tête du message (B5). */
  packLinesLength: number;
  /** Date du jour à Paris (AAAA-MM-JJ), pour refuser une date passée ; calculée à la validation si absente. */
  today?: string;
};

/** Date du jour à Paris, AAAA-MM-JJ. */
export function todayInParis(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function validDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/** Erreur d'un champ pour un type donné, ou null. */
export function validateField(type: RequestType, field: Field, values: Values, context: Context): FieldError | null {
  if (!FIELDS_BY_TYPE[type][field] || field === "logo") return null;
  const required = isRequired(type, field, context.hasLogo);
  if (field === "poles") return required && values.poles.length === 0 ? { key: "poles" } : null;
  const value = values[field].trim();
  const tooLong = (max: number) => (value.length > max ? { key: "max" as const, max } : null);

  switch (field) {
    case "name":
      if (!value) return required ? { key: "nameRequired" } : null;
      return tooLong(MAX.name);
    case "company":
      if (!value) return required ? { key: "companyRequired" } : null;
      return tooLong(MAX.company);
    case "role":
      return tooLong(MAX.role);
    case "email":
      if (!value) return { key: "emailRequired" };
      return value.length > MAX.email || !EMAIL_RE.test(value) ? { key: "emailFormat" } : null;
    case "phone":
      if (!value) return required ? { key: "phoneRequired" } : null;
      return PHONE_RE.test(value) ? null : { key: "phoneFormat" };
    case "companySite":
      if (!value) return required ? { key: type === "catalogue" ? "siteOrLogo" : "siteFormat" } : null;
      return value.length > MAX.companySite || !WEBSITE_RE.test(value) ? { key: "siteFormat" } : null;
    case "headcount":
      return required && !(HEADCOUNTS as readonly string[]).includes(value) ? { key: "headcount" } : null;
    case "products": {
      const long = tooLong(MAX.products);
      if (long) return long;
      // Règle devis (formulaire actuel) : un résumé, des produits ou un message d'au moins 10 caractères.
      if (type === "devis" && !context.hasSummary && value.length < 10 && values.message.trim().length < 10) {
        return { key: "need" };
      }
      return null;
    }
    case "shippingAddress":
      if (!value) return required ? { key: "shippingRequired" } : null;
      return tooLong(MAX.shippingAddress);
    case "moment":
      return tooLong(MAX.moment);
    case "addresses": {
      if (!value) return null;
      const number = Number(value);
      return /^\d+$/.test(value) && Number.isInteger(number) && number >= 1 && number <= 10_000 ? null : { key: "addresses" };
    }
    case "date":
      if (!value) return null;
      if (!validDate(value)) return { key: "dateInvalid" };
      return value < (context.today ?? todayInParis()) ? { key: "datePast" } : null;
    case "message": {
      if (!value && required) return { key: type === "question" ? "messageQuestion" : "messageSurMesure" };
      return tooLong(MESSAGE_MAX - context.packLinesLength);
    }
  }
  return null;
}

export function validateAll(type: RequestType, values: Values, context: Context): Partial<Record<Field, FieldError>> {
  const errors: Partial<Record<Field, FieldError>> = {};
  for (const field of fieldsOf(type)) {
    const error = validateField(type, field, values, context);
    if (error) errors[field] = error;
  }
  return errors;
}

/** Correspondance des champs du contrat vers les `name` HTML (B7). `need.items` et `need.pack` → bloc résumé. */
export const CONTRACT_TO_FIELD: Record<string, Field | "summary"> = {
  "person.name": "name",
  "person.role": "role",
  "person.email": "email",
  "person.phone": "phone",
  "company.name": "company",
  "company.website": "companySite",
  "company.headcount": "headcount",
  "need.poles": "poles",
  "need.products": "products",
  "need.addresses": "addresses",
  "need.neededBy": "date",
  "need.shippingAddress": "shippingAddress",
  "need.moment": "moment",
  "need.message": "message",
  logoKey: "logo",
  "need.items": "summary",
  "need.pack": "summary",
};

/** Libellés FR des types (objet de l'alerte, colonne « Type » du Google Sheet, B8). */
export const TYPE_LABELS_FR: Record<RequestType, string> = {
  devis: "Devis",
  catalogue: "Catalogue à vos couleurs",
  echantillons: "Échantillons",
  rappel: "Rappel",
  objet_sur_mesure: "Objet sur mesure",
  dossier_fournisseur: "Dossier fournisseur",
  acces_espace: "Accès à l'espace client",
  question: "Question",
};

/* ------------------------------------------------------------------------------------------------------------------ */
/* Résumé (B5) : pack du configurateur, sélection, objet                                                             */
/* ------------------------------------------------------------------------------------------------------------------ */

export const REF_RE = /^[A-Z0-9-]{3,40}$/;

/** Ligne de pack du contrat (`SitePack`). */
export type PackPayload = {
  objects: string[];
  logoColor: "original" | "white" | "black";
  placement: "face" | "coeur" | "dos";
  sizePct: number | null;
};
export type ItemPayload = { ref: string; qty: number | null };

/**
 * Lignes du pack de secours écrites en tête de `need.message` (B5), au format existant : « Pack du configurateur : »
 * puis « {produit} ({emplacement}) : {quantité} » ou « … : quantité à préciser », puis une ligne vide.
 * Toujours en français : elles sont lues par l'équipe BSA.
 */
export function packMessageLines(lines: { name: string; placementLabel: string; qty: number }[]): string {
  if (lines.length === 0) return "";
  const nb = "\u00a0";
  const body = lines.map(
    (line) =>
      `${line.name} (${line.placementLabel})${nb}: ${line.qty > 0 ? new Intl.NumberFormat("fr-FR").format(line.qty).replace(/\u202f/g, nb) : "quantité à préciser"}`,
  );
  return [`Pack du configurateur${nb}:`, ...body, "", ""].join("\n");
}

/** Message envoyé : lignes du pack de secours, puis le message saisi. */
export function composeMessage(packLines: string, message: string): string {
  return `${packLines}${message.trim()}`.trim();
}

/** Demande construite par la route (B7), avant validation par `SiteRequest` : valeurs concrètes, null si absentes. */
export type DemandePayload = {
  id: string;
  type: RequestType;
  sentAt: string;
  lang: "fr" | "en";
  person: { name: string | null; role: string | null; email: string; phone: string | null };
  company: { name: string | null; website: string | null; headcount: Headcount | null };
  need: {
    message: string | null;
    products: string | null;
    items: ItemPayload[];
    pack: PackPayload | null;
    poles: PoleValue[];
    neededBy: string | null;
    addresses: number | null;
    shippingAddress: string | null;
    moment: string | null;
  };
  origin: { page: string | null; landing: string | null; referrer: string | null; utm: Record<string, string> };
  logoKey: string | null;
  privacyNotice: string;
};
