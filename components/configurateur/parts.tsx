"use client";

import { useId, useRef, type ReactNode } from "react";
import { ImagePlus, Lock, Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonVariants } from "@/components/ui/button";
import { choicePillClass } from "@/components/ui/form-styles";
import { QUANTITE_MAX } from "@/lib/configurateur/produits";
import { LOGO_ACCEPT, type LogoError } from "@/lib/configurateur/logo";
import { cn } from "@/lib/utils";

/**
 * Bloc de réglages du configurateur : séparé du suivant par 1 px gris 200. Desktop (≥ 1024 px) : toujours ouvert,
 * titre simple. Mobile : accordéon (bouton + / ×, hauteur en 250 ms, contenu `inert` quand il est fermé).
 */
export function SettingsBlock({
  title,
  open,
  onToggle,
  desktop,
  collapsible = true,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  desktop: boolean;
  collapsible?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  const expanded = !collapsible || open;
  return (
    <section aria-labelledby={`${id}-titre`} className="border-b border-gris-200 last:border-b-0">
      <h2 id={`${id}-titre`} className="font-display text-[1.0625rem] font-semibold leading-6 md:text-[1.1875rem]">
        {collapsible ? (
          <>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={`${id}-contenu`}
              onClick={onToggle}
              className="flex min-h-16 w-full items-center justify-between gap-6 py-4 text-left lg:hidden"
            >
              {title}
              <Plus
                aria-hidden="true"
                strokeWidth={2}
                className={cn("size-5 shrink-0 transition-transform duration-250 ease-(--ease-bsa)", open && "rotate-45")}
              />
            </button>
            <span className="hidden pt-6 lg:block">{title}</span>
          </>
        ) : (
          <span className="block pt-6">{title}</span>
        )}
      </h2>
      <div
        id={`${id}-contenu`}
        inert={!desktop && !expanded}
        className={cn(
          "grid transition-[grid-template-rows] duration-250 ease-(--ease-bsa) lg:grid-rows-[1fr]",
          expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        {/* Marge de 4 px : les anneaux de focus ne sont pas rognés par l'accordéon. */}
        <div className="-mx-1 overflow-hidden px-1 lg:mx-0 lg:overflow-visible lg:px-0">
          <div className={cn("pb-6 lg:pt-4", !collapsible && "pt-4")}>{children}</div>
        </div>
      </div>
    </section>
  );
}

/** Pastilles de choix unique (couleur, emplacement), en boutons radio natifs. */
export function ChoicePills<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="sr-only">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label key={option.value} className="relative">
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="peer sr-only"
            />
            <span className={cn(choicePillClass, "border-gris-300 hover:border-noir")}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Interrupteur (role="switch"). */
export function Switch({
  checked,
  onChange,
  label,
  hint,
  disabled = false,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  hint?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex items-start gap-3">
      <button
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        aria-describedby={hint ? `${id}-aide` : undefined}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className="group -my-2.5 flex h-11 shrink-0 items-center rounded-pill disabled:cursor-not-allowed disabled:opacity-40"
      >
        <span
          aria-hidden="true"
          className={cn(
            "flex h-6 w-11 items-center rounded-pill border p-0.5 transition-colors duration-200 ease-(--ease-bsa)",
            checked ? "border-noir bg-noir" : "border-gris-300 bg-gris-200",
          )}
        >
          <span
            className={cn(
              "size-[18px] rounded-full bg-white transition-transform duration-200 ease-(--ease-bsa)",
              checked && "translate-x-5",
            )}
          />
        </span>
      </button>
      <span>
        <label htmlFor={id} className="block cursor-pointer text-[0.9375rem] font-semibold leading-6">
          {label}
        </label>
        {hint && (
          <span id={`${id}-aide`} className="mt-0.5 block text-[0.8125rem] leading-5 text-gris-600">
            {hint}
          </span>
        )}
      </span>
    </div>
  );
}

/**
 * Zone de dépôt du logo : bordure pointillée 1,5 px gris 300, arrondi 16 px, 160 px de haut ; noire au survol et
 * pendant un glisser-déposer. Clic, Entrée ou Espace : choix du fichier. Une fois le logo chargé : miniature, nom du
 * fichier, « Remplacer » et « Retirer ». Dessous, la mention de confidentialité (13 px, gris 600, cadenas).
 */
export function LogoDropzone({
  logo,
  dragging,
  loading,
  error,
  onFile,
  onRemove,
}: {
  logo: { name: string; thumbnail: string } | null;
  dragging: boolean;
  loading: boolean;
  error: LogoError | null;
  onFile: (file: File) => void;
  onRemove: () => void;
}) {
  const t = useTranslations("configurateur");
  const inputRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const pick = () => inputRef.current?.click();

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept={LOGO_ACCEPT}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = "";
        }}
      />
      {logo ? (
        <div
          className={cn(
            "flex items-center gap-4 rounded-card border-[1.5px] border-dashed p-4 transition-colors duration-200 ease-(--ease-bsa)",
            dragging ? "border-noir bg-gris-100" : "border-gris-300",
          )}
        >
          <span className="grain relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-box bg-gris-100 p-2">
            {/* Miniature locale (URL blob), jamais envoyée. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo.thumbnail} alt={t("drop.thumbnail")} className="relative max-h-full max-w-full object-contain" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.9375rem] font-semibold" title={logo.name}>
              {dragging ? t("drop.active") : logo.name}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button type="button" onClick={pick} className={buttonVariants({ variant: "secondaire", size: "compact" })}>
                {t("drop.replace")}
              </button>
              <button
                type="button"
                onClick={onRemove}
                className="inline-flex h-11 items-center px-2 text-[0.9375rem] font-semibold underline underline-offset-4 hover:text-gris-600"
              >
                {t("drop.remove")}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={pick}
          aria-describedby={`${id}-formats ${id}-confidentialite`}
          aria-busy={loading || undefined}
          className={cn(
            "flex h-40 w-full flex-col items-center justify-center gap-2 rounded-card border-[1.5px] border-dashed bg-white px-6 text-center transition-colors duration-200 ease-(--ease-bsa)",
            dragging ? "border-noir bg-gris-100" : "border-gris-300 hover:border-noir",
          )}
        >
          <ImagePlus aria-hidden="true" className="size-7" strokeWidth={1.5} />
          <span className="text-[0.9375rem] font-semibold">
            {loading ? t("drop.loading") : dragging ? t("drop.active") : t("drop.title")}
          </span>
          <span className="type-small text-gris-600">{t("drop.hint")}</span>
          <span id={`${id}-formats`} className="text-[0.8125rem] leading-5 text-gris-600">
            {t("drop.formats")}
          </span>
        </button>
      )}
      {error && (
        <p role="alert" className="mt-3 type-small font-semibold text-erreur">
          {t(`errors.${error}`)}
        </p>
      )}
      <p id={`${id}-confidentialite`} className="mt-3 flex items-center gap-2 text-[0.8125rem] leading-5 text-gris-600">
        <Lock aria-hidden="true" className="size-3.5 shrink-0" />
        {t("drop.privacy")}
      </p>
    </div>
  );
}

/** Champ quantité (− / +, de 0 à 99 999). */
export function QuantityStepper({
  value,
  onChange,
  label,
  decreaseLabel,
  increaseLabel,
}: {
  value: number;
  onChange: (value: number) => void;
  label: string;
  decreaseLabel: string;
  increaseLabel: string;
}) {
  const clamp = (next: number) => Math.min(QUANTITE_MAX, Math.max(0, Math.round(next) || 0));
  const button = "flex size-11 shrink-0 items-center justify-center rounded-field border border-gris-300 bg-white transition-colors duration-200 hover:border-noir disabled:opacity-40 disabled:hover:border-gris-300";
  return (
    <div className="flex items-center gap-1">
      <button type="button" aria-label={decreaseLabel} disabled={value <= 0} onClick={() => onChange(clamp(value - 1))} className={button}>
        <Minus aria-hidden="true" className="size-4" />
      </button>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        aria-label={label}
        value={String(value)}
        onChange={(event) => onChange(clamp(Number(event.target.value.replace(/\D/g, ""))))}
        onFocus={(event) => event.target.select()}
        className="h-11 w-full min-w-0 rounded-field border border-gris-300 bg-white px-1 text-center text-base font-semibold tabular-nums focus:border-noir focus:outline-none focus:ring-3 focus:ring-noir/10"
      />
      <button type="button" aria-label={increaseLabel} disabled={value >= QUANTITE_MAX} onClick={() => onChange(clamp(value + 1))} className={button}>
        <Plus aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
