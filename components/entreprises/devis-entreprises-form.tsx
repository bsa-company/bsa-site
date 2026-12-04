"use client";

import { Suspense, useCallback, useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, ChevronDown, CircleCheck, Paperclip, Stamp } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { choicePillClass, controlClass, labelClass } from "@/components/ui/form-styles";
import { decodePack } from "@/lib/configurateur/pack";
import {
  DEVIS_ENTREPRISES_FIELDS,
  EMPTY_DEVIS_ENTREPRISES,
  HEADCOUNTS,
  validateDevisEntreprises,
  validateEntreprisesField,
  type DevisEntreprisesErrorKey,
  type DevisEntreprisesField,
  type DevisEntreprisesValues,
} from "@/lib/devis/entreprises-schema";
import { submitDevisEntreprises } from "@/lib/devis/submit";
import { POLE_KEYS, type PoleKey } from "@/lib/rayons";
import { site } from "@/lib/site";
import { cn, formatNumber } from "@/lib/utils";

/** Erreurs communes aux deux formulaires (`devis.errors`), les autres dans `devisEntreprises.errors`. */
const SHARED_ERRORS = new Set<DevisEntreprisesErrorKey>(["required", "email", "phone", "tooLong"]);

/** Lit `?pole=` (page pôle) et `?pack=` (configurateur) pour pré-remplir le formulaire. */
function UrlPreset({ onPreset }: { onPreset: (pole: string | null, pack: string | null) => void }) {
  const params = useSearchParams();
  const pole = params.get("pole");
  const pack = params.get("pack");
  useEffect(() => {
    if (pole || pack) onPreset(pole, pack);
  }, [pole, pack, onPreset]);
  return null;
}

/**
 * Formulaire de devis Entreprises (/entreprises#devis), sans compte. Même fonctionnement que le devis Sourcing :
 * validation au moment où l'on quitte un champ (lib/devis/entreprises-schema.ts), puis à l'envoi ; envoi isolé
 * dans `submitDevisEntreprises` (e-mail pré-rempli aujourd'hui, Supabase et envoi du logo à la session 4).
 * Pré-remplissage : pôle coché depuis une page pôle, produits et quantités depuis le configurateur.
 */
export function DevisEntreprisesForm({ phone }: { phone: string }) {
  const t = useTranslations("devisEntreprises");
  const td = useTranslations("devis");
  const tc = useTranslations("configurateur");
  const locale = useLocale();
  const id = useId();
  const [values, setValues] = useState<DevisEntreprisesValues>(EMPTY_DEVIS_ENTREPRISES);
  const [errors, setErrors] = useState<Partial<Record<DevisEntreprisesField, DevisEntreprisesErrorKey>>>({});
  const [summary, setSummary] = useState(false);
  const [fromConfigurator, setFromConfigurator] = useState(false);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const fieldId = (field: DevisEntreprisesField) => `${id}-${field}`;
  const errorId = (field: DevisEntreprisesField) => `${id}-${field}-erreur`;

  const applyPreset = useCallback(
    (pole: string | null, pack: string | null) => {
      const items = decodePack(pack);
      const poles = new Set<PoleKey>();
      if (pole && (POLE_KEYS as string[]).includes(pole)) poles.add(pole as PoleKey);
      if (items.length) poles.add("logo");
      const products = items
        .map((item) => {
          const values = {
            product: tc(`products.${item.product}.name`),
            placement: tc(`placements.${item.placement}`),
            quantity: formatNumber(item.quantity, locale),
          };
          return item.quantity > 0 ? t("productLine", values) : t("productLineNoQuantity", values);
        })
        .join("\n");
      setValues((current) => ({
        ...current,
        poles: poles.size ? POLE_KEYS.filter((key) => poles.has(key) || current.poles.includes(key)) : current.poles,
        products: products || current.products,
      }));
      if (poles.size) setErrors((current) => ({ ...current, poles: undefined }));
      setFromConfigurator(items.length > 0);
    },
    [locale, t, tc],
  );

  const setError = (field: DevisEntreprisesField, error: DevisEntreprisesErrorKey | null) =>
    setErrors((current) => ({ ...current, [field]: error ?? undefined }));

  const onChange = (field: Exclude<DevisEntreprisesField, "poles">) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    if (errors[field]) setError(field, validateEntreprisesField(field, value));
    // « Produits » ou « Message » rempli : l'erreur « décrivez votre besoin » disparaît.
    if (field === "products" && errors.message === "need" && value.trim().length >= 10) setError("message", null);
  };

  const onBlur = (field: Exclude<DevisEntreprisesField, "poles">) => () =>
    setError(field, validateEntreprisesField(field, values[field]));

  const togglePole = (pole: PoleKey) => {
    const poles = values.poles.includes(pole) ? values.poles.filter((key) => key !== pole) : [...values.poles, pole];
    setValues((current) => ({ ...current, poles: POLE_KEYS.filter((key) => poles.includes(key)) }));
    if (errors.poles) setError("poles", validateEntreprisesField("poles", poles));
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = validateDevisEntreprises(values);
    if (!result.ok) {
      setErrors(result.errors);
      setSummary(true);
      const first = DEVIS_ENTREPRISES_FIELDS.find((field) => result.errors[field]);
      if (first) document.getElementById(fieldId(first))?.focus();
      return;
    }
    setSummary(false);
    setStatus("sending");
    const response = await submitDevisEntreprises(result.data, {
      locale,
      labels: {
        subject: t("mail.subject", { company: result.data.company }),
        intro: t("mail.intro"),
        logo: t("mail.logo"),
        fields: Object.fromEntries(DEVIS_ENTREPRISES_FIELDS.map((field) => [field, t(`fields.${field}`)])) as Record<
          DevisEntreprisesField,
          string
        >,
        headcount: t(`headcounts.${result.data.headcount}`),
        poles: result.data.poles.map((pole) => t(`poles.${pole}`)).join(", "),
      },
    });
    setStatus(response.ok ? "sent" : "error");
  };

  const reset = () => {
    setValues(EMPTY_DEVIS_ENTREPRISES);
    setErrors({});
    setFromConfigurator(false);
    setStatus("idle");
    document.getElementById(fieldId("name"))?.focus();
  };

  const invalid = (field: DevisEntreprisesField) => Boolean(errors[field]);
  const a11y = (field: DevisEntreprisesField) => ({
    id: fieldId(field),
    name: field,
    "aria-invalid": invalid(field) || undefined,
    "aria-describedby": invalid(field) ? errorId(field) : undefined,
  });

  const errorText = (field: DevisEntreprisesField) => {
    const error = errors[field];
    if (!error) return null;
    return (
      <p id={errorId(field)} className="mt-2 flex items-start gap-1.5 type-small text-erreur">
        <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {SHARED_ERRORS.has(error)
          ? td(`errors.${error as "required" | "email" | "phone" | "tooLong"}`)
          : t(`errors.${error as "headcount" | "poles" | "need"}`)}
      </p>
    );
  };

  const requiredMark = (required: boolean) =>
    required ? (
      <>
        <span aria-hidden="true"> *</span>
        <span className="sr-only"> ({td("required")})</span>
      </>
    ) : (
      <span className="font-normal text-gris-600"> ({td("optional")})</span>
    );

  const label = (field: DevisEntreprisesField, required: boolean) => (
    <label htmlFor={fieldId(field)} className={labelClass}>
      {t(`fields.${field}`)}
      {requiredMark(required)}
    </label>
  );

  const text = (
    field: "name" | "company" | "role" | "email" | "phone",
    required: boolean,
    props: { type?: string; autoComplete?: string; placeholder?: string; inputMode?: "email" | "tel" | "text" },
  ): ReactNode => (
    <div>
      {label(field, required)}
      <input
        {...a11y(field)}
        type={props.type ?? "text"}
        autoComplete={props.autoComplete}
        inputMode={props.inputMode}
        placeholder={props.placeholder}
        aria-required={required || undefined}
        value={values[field]}
        onChange={(event) => onChange(field)(event.target.value)}
        onBlur={onBlur(field)}
        className={cn(controlClass, "h-12")}
      />
      {errorText(field)}
    </div>
  );

  const area = (field: "products" | "message", rows: number, extra?: ReactNode) => (
    <div className="md:col-span-2">
      {label(field, false)}
      {extra}
      <textarea
        {...a11y(field)}
        rows={rows}
        placeholder={t(`placeholders.${field}`)}
        value={values[field]}
        onChange={(event) => onChange(field)(event.target.value)}
        onBlur={onBlur(field)}
        className={cn(controlClass, "resize-y py-3 leading-[1.625rem]", field === "message" ? "min-h-32" : "min-h-28")}
      />
      {errorText(field)}
    </div>
  );

  return (
    <form noValidate onSubmit={onSubmit} aria-describedby={`${id}-note`}>
      <Suspense fallback={null}>
        <UrlPreset onPreset={applyPreset} />
      </Suspense>

      <p id={`${id}-note`} className="mb-6 type-small text-gris-600">
        {td("requiredNote")}
      </p>

      {summary && Object.values(errors).some(Boolean) && (
        <p
          role="alert"
          className="mb-6 flex items-start gap-2 rounded-field border border-erreur/30 bg-erreur/5 px-4 py-3 type-small font-semibold text-erreur"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {td("errors.summary")}
        </p>
      )}

      <div className="grid gap-5 md:grid-cols-2">
        {text("name", true, { autoComplete: "name" })}
        {text("company", true, { autoComplete: "organization" })}
        {text("role", false, { autoComplete: "organization-title", placeholder: t("placeholders.role") })}
        {text("email", true, { type: "email", autoComplete: "email", inputMode: "email" })}
        {text("phone", false, { type: "tel", autoComplete: "tel", inputMode: "tel" })}

        <div>
          {label("headcount", true)}
          <div className="relative">
            <select
              {...a11y("headcount")}
              aria-required
              value={values.headcount}
              onChange={(event) => {
                onChange("headcount")(event.target.value);
                setError("headcount", validateEntreprisesField("headcount", event.target.value));
              }}
              onBlur={onBlur("headcount")}
              className={cn(controlClass, "h-12 cursor-pointer appearance-none pr-11", !values.headcount && "text-gris-600")}
            >
              <option value="" disabled>
                {t("placeholders.headcount")}
              </option>
              {HEADCOUNTS.map((headcount) => (
                <option key={headcount} value={headcount}>
                  {t(`headcounts.${headcount}`)}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2" />
          </div>
          {errorText("headcount")}
        </div>

        <fieldset className="md:col-span-2" aria-describedby={invalid("poles") ? errorId("poles") : undefined}>
          <legend className={labelClass}>
            {t("fields.poles")}
            {requiredMark(true)}
          </legend>
          <div className="flex flex-wrap gap-2">
            {POLE_KEYS.map((pole, index) => (
              <label key={pole} className="relative">
                <input
                  id={index === 0 ? fieldId("poles") : undefined}
                  type="checkbox"
                  name="poles"
                  value={pole}
                  checked={values.poles.includes(pole)}
                  onChange={() => togglePole(pole)}
                  className="peer sr-only"
                />
                <span className={cn(choicePillClass, invalid("poles") ? "border-erreur" : "border-gris-300 hover:border-noir")}>
                  {t(`poles.${pole}`)}
                </span>
              </label>
            ))}
          </div>
          {errorText("poles")}
        </fieldset>

        {area(
          "products",
          4,
          fromConfigurator ? (
            <p className="mb-2 flex items-start gap-2 type-small text-gris-600">
              <Stamp aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
              {t("fromConfigurator")}
            </p>
          ) : null,
        )}
        {area("message", 4)}
      </div>

      <p className="mt-6 flex items-start gap-2 rounded-field bg-gris-100 px-4 py-3 type-small text-gris-600">
        <Paperclip aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-noir" />
        {t("logoNote")}
      </p>

      <div className="mt-8 flex flex-col gap-4">
        <button
          type="submit"
          disabled={status === "sending"}
          className={cn(buttonVariants({ variant: "principal" }), "w-full md:w-fit")}
        >
          {td("submit")}
          <ArrowRight aria-hidden="true" className="arrow-slide" />
        </button>
        <p className="type-small text-gris-600">{td("note")}</p>
      </div>

      <div role="status" aria-live="polite">
        {status === "sent" && (
          <div className="mt-6 rounded-card border border-succes/30 bg-succes/5 p-6">
            <p className="flex items-center gap-2 font-semibold text-succes">
              <CircleCheck aria-hidden="true" className="size-5 shrink-0" />
              {td("success.title")}
            </p>
            <p className="mt-2 text-gris-600">{td("success.text", { email: site.email })}</p>
            <p className="mt-2 type-small text-gris-600">{td("success.fallback", { email: site.email, phone })}</p>
            <button type="button" onClick={reset} className={cn(buttonVariants({ variant: "secondaire" }), "mt-5")}>
              {td("success.again")}
            </button>
          </div>
        )}
        {status === "error" && (
          <p className="mt-6 flex items-start gap-2 type-small font-semibold text-erreur">
            <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            {td("success.fallback", { email: site.email, phone })}
          </p>
        )}
      </div>
    </form>
  );
}
