"use client";

import { useId, useState, type FormEvent } from "react";
import { AlertCircle } from "lucide-react";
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
import { controlClass } from "@/components/ui/form-styles";
import { submitOneShot } from "@/lib/devis/submit";
import {
  EMPTY_ONESHOT,
  ONESHOT_FIELDS,
  validateOneShot,
  validateOneShotField,
  type OneShotErrorKey,
  type OneShotField,
  type OneShotValues,
} from "@/lib/formulaires/oneshot-schema";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

type TextField = Exclude<OneShotField, "consent">;
const TEXT_FIELDS: { field: TextField; required: boolean; type?: string; autoComplete?: string }[] = [
  { field: "email", required: true, type: "email", autoComplete: "email" },
  { field: "name", required: false, autoComplete: "name" },
  { field: "company", required: false, autoComplete: "organization" },
  { field: "retailer", required: false },
];

/**
 * Inscription aux opportunités One Shot (session 4), dans le bloc noir de /sourcing et de la page rayon One Shot.
 * E-mail obligatoire, consentement obligatoire (lien vers la politique de confidentialité), bouton blanc « M'inscrire ».
 * Mobile : champs empilés en pleine largeur ; desktop : 2 colonnes. Messages d'erreur sur fond blanc (lisibles sur
 * le noir). Envoi : Google Sheet (onglet « One Shot ») ou, en mode de secours, e-mail pré-rempli.
 */
export function OneShotForm({ phone, serverMode }: { phone: string; serverMode: boolean }) {
  const t = useTranslations("oneShotForm");
  const td = useTranslations("devis");
  const tf = useTranslations("formulaires");
  const locale = useLocale();
  const id = useId();
  const [values, setValues] = useState<OneShotValues>(EMPTY_ONESHOT);
  const [errors, setErrors] = useState<Partial<Record<OneShotField, OneShotErrorKey>>>({});
  const submission = useFormSubmission();
  const sending = submission.state === "sending";

  const fieldId = (field: OneShotField) => `${id}-${field}`;
  const errorId = (field: OneShotField) => `${id}-${field}-erreur`;
  const setError = (field: OneShotField, error: OneShotErrorKey | null) =>
    setErrors((current) => ({ ...current, [field]: error ?? undefined }));

  const send = async () => {
    const result = validateOneShot(values);
    if (!result.ok) {
      setErrors(result.errors);
      const first = ONESHOT_FIELDS.find((field) => result.errors[field]);
      if (first) document.getElementById(fieldId(first))?.focus();
      return;
    }
    const context = {
      locale,
      labels: {
        subject: t("mail.subject"),
        intro: t("mail.intro"),
        fields: { email: t("fields.email"), name: t("fields.name"), company: t("fields.company"), retailer: t("fields.retailer") },
      },
    };
    await submission.run((options) => submitOneShot(result.data, context, { ...options, serverMode }));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sending) void send();
  };

  const again = () => {
    setValues(EMPTY_ONESHOT);
    setErrors({});
    submission.again();
    requestAnimationFrame(() => document.getElementById(fieldId("email"))?.focus());
  };

  const errorText = (field: OneShotField) => {
    const error = errors[field];
    if (!error) return null;
    return (
      <p id={errorId(field)} className="mt-2 flex w-fit items-start gap-1.5 rounded-[6px] bg-white px-2 py-1 type-small text-erreur">
        <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {error === "consent" ? t("errors.consent") : td(`errors.${error}`)}
      </p>
    );
  };

  return (
    <div className="@container mt-8">
      <LiveRegion state={submission.state} kind="oneshot" channel={submission.channel} />
      {submission.state === "sent" ? (
        submission.channel === "mailto" ? (
          <FormSuccess
            dark
            title={td("success.title")}
            text={td("success.text", { email: site.email })}
            againLabel={td("success.again")}
            onAgain={submission.again}
          />
        ) : (
          <FormSuccess
            dark
            title={tf("oneshotSuccess.title")}
            text={tf("oneshotSuccess.text")}
            againLabel={tf("oneshotSuccess.again")}
            onAgain={again}
          />
        )
      ) : (
        <form noValidate onSubmit={onSubmit} aria-label={t("label")} aria-busy={sending || undefined} className="max-w-3xl">
          <HoneypotField value={submission.honeypot} onChange={submission.setHoneypot} />
          <div className="grid gap-4 @lg:grid-cols-2">
            {TEXT_FIELDS.map(({ field, required, type, autoComplete }) => (
              <div key={field}>
                <label htmlFor={fieldId(field)} className="mb-2 block text-[0.875rem] font-semibold leading-5">
                  {t(`fields.${field}`)}
                  {required ? (
                    <>
                      <span aria-hidden="true"> *</span>
                      <span className="sr-only"> ({td("required")})</span>
                    </>
                  ) : (
                    <span className="font-normal text-gris-400"> ({td("optional")})</span>
                  )}
                </label>
                <input
                  id={fieldId(field)}
                  name={field}
                  type={type ?? "text"}
                  inputMode={type === "email" ? "email" : undefined}
                  autoComplete={autoComplete}
                  aria-required={required || undefined}
                  aria-invalid={Boolean(errors[field]) || undefined}
                  aria-describedby={errors[field] ? errorId(field) : undefined}
                  value={values[field]}
                  onChange={(event) => {
                    const value = event.target.value;
                    setValues((current) => ({ ...current, [field]: value }));
                    if (errors[field]) setError(field, validateOneShotField(field, value));
                  }}
                  onBlur={() => setError(field, validateOneShotField(field, values[field]))}
                  className={cn(controlClass, "h-12")}
                />
                {errorText(field)}
              </div>
            ))}
          </div>

          <div className="mt-5">
            <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[0.9375rem] leading-6">
              <input
                id={fieldId("consent")}
                type="checkbox"
                name="consent"
                aria-required
                aria-invalid={Boolean(errors.consent) || undefined}
                aria-describedby={errors.consent ? errorId("consent") : undefined}
                checked={values.consent}
                onChange={(event) => {
                  const checked = event.target.checked;
                  setValues((current) => ({ ...current, consent: checked }));
                  if (errors.consent) setError("consent", validateOneShotField("consent", checked));
                }}
                className="mt-0.5 size-5 shrink-0 cursor-pointer accent-white"
              />
              <span>
                {t.rich("consent", {
                  link: (chunks) => (
                    <Link href="/confidentialite" className="font-semibold underline underline-offset-4">
                      {chunks}
                    </Link>
                  ),
                })}
                <span aria-hidden="true"> *</span>
                <span className="sr-only"> ({td("required")})</span>
              </span>
            </label>
            {errorText("consent")}
          </div>

          <SubmitButton
            sending={sending}
            label={t("submit")}
            variant="principalSombre"
            icon="none"
            className="mt-6 w-full md:w-auto"
          />
          {submission.state === "error" && <FormError phone={phone} onRetry={() => void send()} sending={sending} />}
        </form>
      )}
    </div>
  );
}
