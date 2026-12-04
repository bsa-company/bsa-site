"use client";

import { Suspense, useCallback, useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ChevronDown } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  FormError,
  FormSuccess,
  HoneypotField,
  LiveRegion,
  SubmitButton,
  useFormSubmission,
} from "@/components/forms/form-feedback";
import { choicePillClass, controlClass, labelClass } from "@/components/ui/form-styles";
import {
  DEVIS_FIELDS,
  EMPTY_DEVIS,
  validateDevis,
  validateField,
  type DevisErrorKey,
  type DevisField,
  type DevisValues,
} from "@/lib/devis/schema";
import { submitDevis } from "@/lib/devis/submit";
import { DEMANDE_TYPES, RAYONS, RAYON_KEYS } from "@/lib/rayons";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

const KEEP_AFTER_SUCCESS = ["name", "company", "retailer", "email", "phone"] as const;

/** Lit `?rayon=` et `?type=` (lien depuis une page rayon ou une carte) pour pré-remplir le formulaire. */
function UrlPreset({ onPreset }: { onPreset: (rayon: string | null, type: string | null) => void }) {
  const params = useSearchParams();
  const rayon = params.get("rayon");
  const type = params.get("type");
  useEffect(() => {
    if (rayon || type) onPreset(rayon, type);
  }, [rayon, type, onPreset]);
  return null;
}

/**
 * Formulaire de devis Sourcing, sans compte (partie D8).
 * Validation au moment où l'on quitte un champ (schéma zod de lib/devis/schema.ts), puis à l'envoi.
 * L'envoi passe par `submitDevis` (lib/devis/submit.ts) : Google Sheet (mode serveur, session 4) ou e-mail pré-rempli
 * (mode de secours, tant que les variables Apps Script ne sont pas définies).
 */
export function DevisForm({ phone, serverMode }: { phone: string; serverMode: boolean }) {
  const t = useTranslations("devis");
  const tr = useTranslations("rayons");
  const tf = useTranslations("formulaires");
  const locale = useLocale();
  const id = useId();
  const [values, setValues] = useState<DevisValues>(EMPTY_DEVIS);
  const [errors, setErrors] = useState<Partial<Record<DevisField, DevisErrorKey>>>({});
  const [summary, setSummary] = useState(false);
  const submission = useFormSubmission();
  const sending = submission.state === "sending";

  const fieldId = (field: DevisField) => `${id}-${field}`;
  const errorId = (field: DevisField) => `${id}-${field}-erreur`;

  const applyPreset = useCallback((rayon: string | null, type: string | null) => {
    const preset: Partial<DevisValues> = {};
    if (rayon && (RAYON_KEYS as string[]).includes(rayon)) preset.rayon = rayon;
    if (type && (DEMANDE_TYPES as readonly string[]).includes(type)) preset.type = type;
    setValues((current) => ({ ...current, ...preset }));
    setErrors((current) => ({
      ...current,
      ...(preset.rayon ? { rayon: undefined } : {}),
      ...(preset.type ? { type: undefined } : {}),
    }));
  }, []);

  const setError = (field: DevisField, error: DevisErrorKey | null) =>
    setErrors((current) => ({ ...current, [field]: error ?? undefined }));

  const onChange = (field: DevisField) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    // Une erreur affichée disparaît dès que le champ devient valide.
    if (errors[field]) setError(field, validateField(field, value));
  };

  const onBlur = (field: DevisField) => () => setError(field, validateField(field, values[field]));

  const send = async () => {
    const result = validateDevis(values);
    if (!result.ok) {
      setErrors(result.errors);
      setSummary(true);
      const first = DEVIS_FIELDS.find((field) => result.errors[field]);
      if (first) document.getElementById(fieldId(first))?.focus();
      return;
    }
    setSummary(false);
    const rayonLabel = tr(result.data.rayon);
    const context = {
      locale,
      labels: {
        subject: t("mail.subject", { rayon: rayonLabel }),
        intro: t("mail.intro"),
        fields: Object.fromEntries(DEVIS_FIELDS.map((field) => [field, t(`fields.${field}`)])) as Record<
          DevisField,
          string
        >,
        rayon: rayonLabel,
        type: t(`types.${result.data.type}`),
      },
    };
    await submission.run((options) => submitDevis(result.data, context, { ...options, serverMode }));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sending) void send();
  };

  /** « Envoyer une autre demande » : les coordonnées restent, la demande repart de zéro. */
  const again = () => {
    setValues((current) => ({
      ...EMPTY_DEVIS,
      ...Object.fromEntries(KEEP_AFTER_SUCCESS.map((field) => [field, current[field]])),
    }));
    setErrors({});
    submission.again();
    requestAnimationFrame(() => document.getElementById(fieldId("rayon"))?.focus());
  };

  const invalid = (field: DevisField) => Boolean(errors[field]);
  const a11y = (field: DevisField) => ({
    id: fieldId(field),
    name: field,
    "aria-invalid": invalid(field) || undefined,
    "aria-describedby": invalid(field) ? errorId(field) : undefined,
  });

  const errorText = (field: DevisField) =>
    errors[field] ? (
      <p id={errorId(field)} className="mt-2 flex items-start gap-1.5 type-small text-erreur">
        <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {t(`errors.${errors[field]}`)}
      </p>
    ) : null;

  const label = (field: DevisField, required: boolean) => (
    <label htmlFor={fieldId(field)} className={labelClass}>
      {t(`fields.${field}`)}
      {required ? (
        <>
          <span aria-hidden="true"> *</span>
          <span className="sr-only"> ({t("required")})</span>
        </>
      ) : (
        <span className="font-normal text-gris-600"> ({t("optional")})</span>
      )}
    </label>
  );

  const text = (
    field: DevisField,
    required: boolean,
    props: { type?: string; autoComplete?: string; placeholder?: string; inputMode?: "email" | "tel" | "text" },
    wide = false,
  ): ReactNode => (
    <div className={cn(wide && "md:col-span-2")}>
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

  return (
    <div>
      <Suspense fallback={null}>
        <UrlPreset onPreset={applyPreset} />
      </Suspense>
      <LiveRegion state={submission.state} kind="devis" channel={submission.channel} />

      {submission.state === "sent" ? (
        submission.channel === "mailto" ? (
          <FormSuccess
            title={t("success.title")}
            text={t("success.text", { email: site.email })}
            againLabel={t("success.again")}
            onAgain={submission.again}
          >
            <p className="mt-2 type-small text-gris-600">{t("success.fallback", { email: site.email, phone })}</p>
          </FormSuccess>
        ) : (
          <FormSuccess
            title={tf("success.title")}
            text={tf("success.text")}
            againLabel={tf("success.again")}
            onAgain={again}
          />
        )
      ) : (
        <form noValidate onSubmit={onSubmit} aria-describedby={`${id}-note`} aria-busy={sending || undefined}>
          <HoneypotField value={submission.honeypot} onChange={submission.setHoneypot} />

          <p id={`${id}-note`} className="mb-6 type-small text-gris-600">
            {t("requiredNote")}
          </p>

          {summary && Object.values(errors).some(Boolean) && (
            <p
              role="alert"
              className="mb-6 flex items-start gap-2 rounded-field border border-erreur/30 bg-erreur/5 px-4 py-3 type-small font-semibold text-erreur"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {t("errors.summary")}
            </p>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            {text("name", true, { autoComplete: "name" })}
            {text("company", true, { autoComplete: "organization" })}
            {text("retailer", false, {})}
            {text("email", true, { type: "email", autoComplete: "email", inputMode: "email" })}
            {text("phone", false, { type: "tel", autoComplete: "tel", inputMode: "tel" })}

            <div>
              {label("rayon", true)}
              <div className="relative">
                <select
                  {...a11y("rayon")}
                  aria-required
                  value={values.rayon}
                  onChange={(event) => {
                    onChange("rayon")(event.target.value);
                    setError("rayon", validateField("rayon", event.target.value));
                  }}
                  onBlur={onBlur("rayon")}
                  className={cn(
                    controlClass,
                    "h-12 cursor-pointer appearance-none pr-11",
                    !values.rayon && "text-gris-600",
                  )}
                >
                  <option value="" disabled>
                    {t("placeholders.rayon")}
                  </option>
                  {RAYONS.map((rayon) => (
                    <option key={rayon.key} value={rayon.key}>
                      {tr(rayon.key)}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  aria-hidden="true"
                  className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2"
                />
              </div>
              {errorText("rayon")}
            </div>

            <fieldset className="md:col-span-2">
              <legend id={`${id}-type-legende`} className={labelClass}>
                {t("fields.type")}
                <span aria-hidden="true"> *</span>
                <span className="sr-only"> ({t("required")})</span>
              </legend>
              <div
                role="radiogroup"
                aria-labelledby={`${id}-type-legende`}
                aria-required
                aria-invalid={invalid("type") || undefined}
                aria-describedby={invalid("type") ? errorId("type") : undefined}
                className="flex flex-wrap gap-2"
              >
                {DEMANDE_TYPES.map((type, index) => (
                  <label key={type} className="relative">
                    <input
                      id={index === 0 ? fieldId("type") : undefined}
                      type="radio"
                      name="type"
                      value={type}
                      checked={values.type === type}
                      onChange={() => {
                        onChange("type")(type);
                        setError("type", null);
                      }}
                      className="peer sr-only"
                    />
                    <span
                      className={cn(
                        choicePillClass,
                        invalid("type") ? "border-erreur" : "border-gris-300 hover:border-noir",
                      )}
                    >
                      {t(`types.${type}`)}
                    </span>
                  </label>
                ))}
              </div>
              {errorText("type")}
            </fieldset>

            {text("volumes", false, { placeholder: t("placeholders.volumes") }, true)}

            <div className="md:col-span-2">
              {label("message", true)}
              <textarea
                {...a11y("message")}
                aria-required
                rows={5}
                placeholder={t("placeholders.message")}
                value={values.message}
                onChange={(event) => onChange("message")(event.target.value)}
                onBlur={onBlur("message")}
                className={cn(controlClass, "min-h-36 resize-y py-3 leading-[1.625rem]")}
              />
              {errorText("message")}
            </div>
          </div>

          <div className="mt-8 flex flex-col gap-4">
            <SubmitButton sending={sending} label={t("submit")} className="w-full md:w-fit" />
            <p className="type-small text-gris-600">
              {serverMode
                ? tf.rich("note", {
                    link: (chunks) => (
                      <Link href="/confidentialite" className="font-semibold text-noir underline underline-offset-4">
                        {chunks}
                      </Link>
                    ),
                  })
                : t("note")}
            </p>
          </div>

          {submission.state === "error" && <FormError phone={phone} onRetry={() => void send()} sending={sending} />}
        </form>
      )}
    </div>
  );
}
