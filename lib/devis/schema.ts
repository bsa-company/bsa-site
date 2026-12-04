import { z } from "zod";
import { DEMANDE_TYPES, RAYON_KEYS, type RayonKey } from "@/lib/rayons";

/**
 * Schéma de la demande de devis Sourcing (partie D8).
 * Partagé entre le navigateur (validation au moment où l'on quitte un champ) et le serveur
 * (route /api/formulaires, session 4) : même schéma, aucune règle à réécrire.
 * Les messages sont des clés de traduction (`devis.errors.<clé>`).
 */
const optionalText = (max: number) => z.string().trim().max(max, { error: "tooLong" });

export const devisSchema = z.object({
  name: z.string().trim().min(1, { error: "required" }).max(120, { error: "tooLong" }),
  company: z.string().trim().min(1, { error: "required" }).max(160, { error: "tooLong" }),
  retailer: optionalText(160),
  email: z
    .string()
    .trim()
    .min(1, { error: "required" })
    .max(254, { error: "tooLong" })
    .pipe(z.email({ error: "email" })),
  phone: optionalText(40).refine((value) => value === "" || /^\+?[\d\s().-]{6,}$/.test(value), {
    error: "phone",
  }),
  rayon: z.enum(RAYON_KEYS as [RayonKey, ...RayonKey[]], { error: "rayon" }),
  type: z.enum(DEMANDE_TYPES, { error: "type" }),
  volumes: optionalText(200),
  // 2 000 caractères au maximum : un e-mail pré-rempli trop long n'est pas ouvert par certaines messageries.
  message: z.string().trim().min(10, { error: "message" }).max(2000, { error: "tooLong" }),
});

/** Valeurs du formulaire (chaînes brutes, avant validation). */
export type DevisValues = Record<keyof z.input<typeof devisSchema>, string>;
/** Demande validée. */
export type Devis = z.output<typeof devisSchema>;
export type DevisField = keyof DevisValues;
export type DevisErrorKey = "required" | "email" | "phone" | "rayon" | "type" | "message" | "tooLong";

export const DEVIS_FIELDS = Object.keys(devisSchema.shape) as DevisField[];

export const EMPTY_DEVIS: DevisValues = {
  name: "",
  company: "",
  retailer: "",
  email: "",
  phone: "",
  rayon: "",
  type: "",
  volumes: "",
  message: "",
};

/** Valide un seul champ (au moment où l'on quitte le champ). */
export function validateField(field: DevisField, value: string): DevisErrorKey | null {
  const result = devisSchema.shape[field].safeParse(value);
  return result.success ? null : ((result.error.issues[0]?.message as DevisErrorKey) ?? "required");
}

/** Valide toute la demande (à l'envoi). */
export function validateDevis(
  values: DevisValues,
): { ok: true; data: Devis } | { ok: false; errors: Partial<Record<DevisField, DevisErrorKey>> } {
  const result = devisSchema.safeParse(values);
  if (result.success) return { ok: true, data: result.data };
  const errors: Partial<Record<DevisField, DevisErrorKey>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as DevisField;
    if (!errors[field]) errors[field] = issue.message as DevisErrorKey;
  }
  return { ok: false, errors };
}
