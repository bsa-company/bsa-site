import { z } from "zod";
import { POLE_KEYS, type PoleKey } from "@/lib/rayons";

/**
 * Schéma de la demande de devis Entreprises (session 3), même principe que lib/devis/schema.ts :
 * partagé entre le navigateur et, à la session 4, le serveur (Supabase). Messages = clés de traduction
 * (`devis.errors.<clé>` pour les erreurs communes, `devisEntreprises.errors.<clé>` pour les autres).
 */
export const HEADCOUNTS = ["lt50", "50-250", "250-1000", "1000-5000", "gt5000"] as const;
export type Headcount = (typeof HEADCOUNTS)[number];

const optionalText = (max: number) => z.string().trim().max(max, { error: "tooLong" });

const fields = z.object({
  name: z.string().trim().min(1, { error: "required" }).max(120, { error: "tooLong" }),
  company: z.string().trim().min(1, { error: "required" }).max(160, { error: "tooLong" }),
  role: optionalText(120),
  email: z
    .string()
    .trim()
    .min(1, { error: "required" })
    .max(254, { error: "tooLong" })
    .pipe(z.email({ error: "email" })),
  phone: optionalText(40).refine((value) => value === "" || /^\+?[\d\s().-]{6,}$/.test(value), {
    error: "phone",
  }),
  headcount: z.enum(HEADCOUNTS, { error: "headcount" }),
  poles: z.array(z.enum(POLE_KEYS as [PoleKey, ...PoleKey[]])).min(1, { error: "poles" }),
  // Longueurs limitées : un e-mail pré-rempli trop long n'est pas ouvert par certaines messageries.
  products: optionalText(1000),
  // Date souhaitée (session 4), facultative : valeur d'un champ `type="date"` (AAAA-MM-JJ).
  date: z
    .string()
    .trim()
    .refine((value) => value === "" || isIsoDate(value), { error: "date" }),
  message: optionalText(1500),
});

/** AAAA-MM-JJ et date réelle (pas de 31 février). */
export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** Le besoin doit être décrit : produits souhaités ou message (10 caractères au minimum à eux deux). */
export const devisEntreprisesSchema = fields.refine((data) => (data.products + data.message).trim().length >= 10, {
  path: ["message"],
  error: "need",
});

export type DevisEntreprisesValues = Omit<Record<keyof z.input<typeof fields>, string>, "poles"> & { poles: PoleKey[] };
export type DevisEntreprises = z.output<typeof devisEntreprisesSchema>;
export type DevisEntreprisesField = keyof DevisEntreprisesValues;
export type DevisEntreprisesErrorKey =
  | "required"
  | "email"
  | "phone"
  | "tooLong"
  | "headcount"
  | "poles"
  | "date"
  | "need";

export const DEVIS_ENTREPRISES_FIELDS = Object.keys(fields.shape) as DevisEntreprisesField[];

export const EMPTY_DEVIS_ENTREPRISES: DevisEntreprisesValues = {
  name: "",
  company: "",
  role: "",
  email: "",
  phone: "",
  headcount: "",
  poles: [],
  products: "",
  date: "",
  message: "",
};

/** Valide un seul champ (au moment où l'on quitte le champ). */
export function validateEntreprisesField(
  field: DevisEntreprisesField,
  value: DevisEntreprisesValues[DevisEntreprisesField],
): DevisEntreprisesErrorKey | null {
  const result = fields.shape[field].safeParse(value);
  return result.success ? null : ((result.error.issues[0]?.message as DevisEntreprisesErrorKey) ?? "required");
}

/** Valide toute la demande (à l'envoi). */
export function validateDevisEntreprises(
  values: DevisEntreprisesValues,
):
  | { ok: true; data: DevisEntreprises }
  | { ok: false; errors: Partial<Record<DevisEntreprisesField, DevisEntreprisesErrorKey>> } {
  const result = devisEntreprisesSchema.safeParse(values);
  if (result.success) return { ok: true, data: result.data };
  const errors: Partial<Record<DevisEntreprisesField, DevisEntreprisesErrorKey>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as DevisEntreprisesField;
    if (!errors[field]) errors[field] = issue.message as DevisEntreprisesErrorKey;
  }
  // zod ne lance pas l'affinement d'objet tant qu'un champ est invalide : on signale le besoin manquant dès le début.
  if (!errors.message && (values.products + values.message).trim().length < 10) errors.message = "need";
  return { ok: false, errors };
}
