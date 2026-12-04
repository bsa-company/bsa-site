"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { AlertCircle, ArrowRight, CircleCheck, LoaderCircle, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import type { DevisResult, SendOptions } from "@/lib/devis/submit";
import { site } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * États d'envoi communs aux 3 formulaires (session 4) : envoi (bouton désactivé, roue, « Envoi… »), succès (la carte
 * est remplacée par un message), erreur (message en #B42318 + « Réessayer », réponses conservées), zone `aria-live`.
 */
export type SubmitState = "idle" | "sending" | "sent" | "error";

export function useFormSubmission() {
  const startedAt = useRef(0);
  const [state, setState] = useState<SubmitState>("idle");
  const [channel, setChannel] = useState<"mailto" | "serveur">("serveur");
  const [honeypot, setHoneypot] = useState("");

  // Moment de l'affichage du formulaire (anti-spam : 3 s au minimum avant l'envoi).
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const run = useCallback(
    async (send: (options: Pick<SendOptions, "startedAt" | "honeypot">) => Promise<DevisResult>) => {
      setState("sending");
      const result = await send({ startedAt: startedAt.current || Date.now(), honeypot });
      if (result.ok) {
        setChannel(result.channel);
        setState("sent");
      } else setState("error");
    },
    [honeypot],
  );

  const again = useCallback(() => {
    startedAt.current = Date.now();
    setState("idle");
  }, []);

  return { state, channel, honeypot, setHoneypot, run, again };
}

/** Champ piège : invisible, hors du parcours clavier et des lecteurs d'écran. Un robot le remplit. */
export function HoneypotField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const t = useTranslations("formulaires");
  return (
    <div aria-hidden="true" className="sr-only">
      <label>
        {t("honeypot")}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={value} onChange={(event) => onChange(event.target.value)} />
      </label>
    </div>
  );
}

/** Bouton d'envoi : désactivé pendant l'envoi, roue de chargement et « Envoi… ». */
export function SubmitButton({
  sending,
  label,
  variant = "principal",
  icon = "arrow",
  className,
}: {
  sending: boolean;
  label: string;
  variant?: "principal" | "principalSombre";
  icon?: "arrow" | "none";
  className?: string;
}) {
  const t = useTranslations("formulaires");
  return (
    <button
      type="submit"
      disabled={sending}
      aria-disabled={sending || undefined}
      className={cn(buttonVariants({ variant }), "disabled:cursor-wait disabled:opacity-80", className)}
    >
      {sending ? (
        <>
          <LoaderCircle aria-hidden="true" className="animate-spin" />
          {t("sending")}
        </>
      ) : (
        <>
          {label}
          {icon === "arrow" && <ArrowRight aria-hidden="true" className="arrow-slide" />}
        </>
      )}
    </button>
  );
}

/** Zone annoncée par les lecteurs d'écran (toujours présente dans le DOM, pour que chaque changement soit lu). */
export function LiveRegion({ state, kind, channel }: { state: SubmitState; kind: "devis" | "oneshot"; channel: "mailto" | "serveur" }) {
  const t = useTranslations("formulaires");
  const message =
    state === "sending"
      ? t("live.sending")
      : state === "sent"
        ? channel === "mailto"
          ? t("live.mailto")
          : kind === "oneshot"
            ? t("oneshotSuccess.title")
            : t("success.title")
        : state === "error"
          ? t("live.error")
          : "";
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {message}
    </p>
  );
}

/** Message de succès qui remplace le formulaire. Le titre reçoit le focus. */
export function FormSuccess({
  title,
  text,
  againLabel,
  onAgain,
  dark = false,
  children,
}: {
  title: string;
  text: ReactNode;
  againLabel: string;
  onAgain: () => void;
  dark?: boolean;
  children?: ReactNode;
}) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div data-form-state="succes" className="flex flex-col items-start">
      <span
        aria-hidden="true"
        className={cn(
          "grid size-14 place-items-center rounded-full",
          dark ? "bg-white/10 text-white" : "bg-succes/10 text-succes",
        )}
      >
        <CircleCheck className="size-7" strokeWidth={1.75} />
      </span>
      <h3 ref={titleRef} tabIndex={-1} className="type-h3 mt-5 outline-none">
        {title}
      </h3>
      <p className={cn("mt-2", dark ? "text-gris-400" : "text-gris-600")}>{text}</p>
      {children}
      <button
        type="button"
        onClick={onAgain}
        className={cn(buttonVariants({ variant: dark ? "secondaireSombre" : "secondaire" }), "mt-6 w-full md:w-auto")}
      >
        {againLabel}
      </button>
    </div>
  );
}

/** Erreur d'envoi : message en #B42318 (sur fond blanc, lisible aussi dans le bloc noir), bouton « Réessayer ». */
export function FormError({ phone, onRetry, sending }: { phone: string; onRetry: () => void; sending: boolean }) {
  const t = useTranslations("formulaires");
  return (
    <div data-form-state="erreur" className="mt-6 rounded-field border border-erreur/30 bg-white p-4">
      <p className="flex items-start gap-2 type-small font-semibold text-erreur">
        <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>
          {t.rich("error", {
            email: site.email,
            phone,
            mail: (chunks) => (
              <a href={`mailto:${site.email}`} className="underline underline-offset-2">
                {chunks}
              </a>
            ),
            tel: (chunks) => (
              <a href={site.phone.href} className="whitespace-nowrap underline underline-offset-2">
                {chunks}
              </a>
            ),
          })}
        </span>
      </p>
      <button
        type="button"
        onClick={onRetry}
        disabled={sending}
        className={cn(buttonVariants({ variant: "secondaire", size: "compact" }), "mt-3 w-full md:w-auto")}
      >
        <RotateCcw aria-hidden="true" />
        {t("retry")}
      </button>
    </div>
  );
}
