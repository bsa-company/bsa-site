import { z } from "zod";

/**
 * Inscription aux opportunités One Shot (session 4) : e-mail obligatoire, consentement obligatoire.
 * Messages = clés de traduction (`devis.errors.<clé>` pour les erreurs communes, `oneShotForm.errors.consent`).
 */
const optionalText = (max: number) => z.string().trim().max(max, { error: "tooLong" });

export const oneShotSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, { error: "required" })
    .max(254, { error: "tooLong" })
    .pipe(z.email({ error: "email" })),
  name: optionalText(120),
  company: optionalText(160),
  retailer: optionalText(160),
  consent: z.literal(true, { error: "consent" }),
});

export type OneShotValues = { email: string; name: string; company: string; retailer: string; consent: boolean };
export type OneShot = z.output<typeof oneShotSchema>;
export type OneShotField = keyof OneShotValues;
export type OneShotErrorKey = "required" | "email" | "tooLong" | "consent";

export const ONESHOT_FIELDS = Object.keys(oneShotSchema.shape) as OneShotField[];

export const EMPTY_ONESHOT: OneShotValues = { email: "", name: "", company: "", retailer: "", consent: false };

export function validateOneShotField(field: OneShotField, value: string | boolean): OneShotErrorKey | null {
  const result = oneShotSchema.shape[field].safeParse(value);
  return result.success ? null : ((result.error.issues[0]?.message as OneShotErrorKey) ?? "required");
}

export function validateOneShot(
  values: OneShotValues,
): { ok: true; data: OneShot } | { ok: false; errors: Partial<Record<OneShotField, OneShotErrorKey>> } {
  const result = oneShotSchema.safeParse(values);
  if (result.success) return { ok: true, data: result.data };
  const errors: Partial<Record<OneShotField, OneShotErrorKey>> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] as OneShotField;
    if (!errors[field]) errors[field] = issue.message as OneShotErrorKey;
  }
  return { ok: false, errors };
}
