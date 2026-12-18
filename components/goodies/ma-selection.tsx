"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, ArrowRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { controlClass } from "@/components/ui/form-styles";
import { QTY_MAX, clearSelection, removeFromSelection, setSelectionQuantity, useSelection, type SelectionItem } from "@/lib/goodies/stockage";
import { cn } from "@/lib/utils";

const linkClass = "inline-flex min-h-11 items-center font-semibold text-noir underline underline-offset-4";

/** Champ « Quantité » d'une ligne : enregistré à chaque modification ; erreur hors de 1 à 1 000 000. */
function QuantityField({ item }: { item: SelectionItem }) {
  const t = useTranslations("selection");
  const id = useId();
  const [value, setValue] = useState(item.qty ? String(item.qty) : "");
  const [error, setError] = useState(false);
  return (
    <div className="w-full md:w-44">
      <label htmlFor={id} className="mb-1 block type-small font-semibold">
        {t("qty")}
      </label>
      <input
        id={id}
        type="number"
        min={1}
        max={QTY_MAX}
        step={1}
        inputMode="numeric"
        placeholder={t("qtyPlaceholder")}
        value={value}
        aria-invalid={error || undefined}
        aria-describedby={error ? `${id}-erreur` : undefined}
        onChange={(event) => {
          const text = event.target.value;
          setValue(text);
          if (!text.trim()) {
            setError(false);
            setSelectionQuantity(item.ref, null);
            return;
          }
          const n = Number(text);
          const valid = /^\d+$/.test(text.trim()) && n >= 1 && n <= QTY_MAX;
          setError(!valid);
          if (valid) setSelectionQuantity(item.ref, n);
        }}
        className={cn(controlClass, "h-12")}
      />
      {error && (
        <p id={`${id}-erreur`} className="mt-2 flex items-start gap-1.5 type-small text-erreur">
          <AlertCircle aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t("qtyError")}
        </p>
      )}
    </div>
  );
}

/**
 * Liste « Ma sélection » (cahier des pages, D4), rendue dans le navigateur à partir de `bsa:selection:v1`.
 * `publishedRefs` : références encore au catalogue (null si le catalogue est indisponible : aucune ligne marquée).
 */
export function MaSelection({ publishedRefs }: { publishedRefs: string[] | null }) {
  const t = useTranslations("selection");
  const locale = useLocale();
  const selection = useSelection();
  const [confirming, setConfirming] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (selection === "serveur") return <div className="min-h-40" />;

  const published = publishedRefs ? new Set(publishedRefs) : null;
  if (!selection || selection.length === 0) {
    return (
      <div>
        <p className="type-lead text-gris-600">{t("empty")}</p>
        <Link href="/entreprises/catalogue" className={cn(buttonVariants({ variant: "principal" }), "mt-8 w-full md:w-auto")}>
          {t("viewCatalogue")}
          <ArrowRight aria-hidden="true" className="arrow-slide" />
        </Link>
      </div>
    );
  }

  const onClear = () => {
    if (!confirming) {
      setConfirming(true);
      timer.current = window.setTimeout(() => setConfirming(false), 5000);
      return;
    }
    window.clearTimeout(timer.current);
    setConfirming(false);
    clearSelection();
  };

  return (
    <div>
      <ul className="border-t border-gris-200">
        {selection.map((item) => {
          const retired = published !== null && !published.has(item.ref);
          const name = locale === "en" ? (item.nameEn ?? item.name) : item.name;
          return (
            <li key={item.ref} className="flex flex-col gap-4 border-b border-gris-200 py-5 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-4">
                <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-[8px] bg-gris-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {item.photo160 && <img src={item.photo160} alt="" width={64} height={64} className="size-full object-cover" />}
                </span>
                <span className="min-w-0">
                  {retired ? (
                    <span className="block font-semibold">{name}</span>
                  ) : (
                    <Link
                      href={{ pathname: "/entreprises/catalogue/[famille]/[objet]", params: { famille: item.family, objet: item.slug } }}
                      className="block font-semibold text-noir underline-offset-4 hover:underline"
                    >
                      {name}
                    </Link>
                  )}
                  <span className="block type-small text-gris-600">{t("ref", { ref: item.ref })}</span>
                </span>
              </div>
              {retired ? <p className="type-small text-gris-600">{t("retired")}</p> : <QuantityField item={item} />}
              <button type="button" onClick={() => removeFromSelection(item.ref)} className={cn(linkClass, "md:self-end")}>
                {t("remove")}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 font-semibold">{t("count", { n: selection.length })}</p>
      <p className="mt-1 type-small text-gris-600">{t("noPayment")}</p>
      <div className="mt-8 flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
        <Link
          href={{ pathname: "/entreprises", query: { from: "selection", pole: "logo" }, hash: "devis" }}
          className={cn(buttonVariants({ variant: "principal" }), "w-full md:w-auto")}
        >
          {t("quote")}
          <ArrowRight aria-hidden="true" className="arrow-slide" />
        </Link>
        <Link
          href={{ pathname: "/entreprises/catalogue-a-vos-couleurs", query: { from: "selection" } }}
          className={cn(buttonVariants({ variant: "secondaire" }), "w-full md:w-auto")}
        >
          {t("catalogue")}
        </Link>
        <button type="button" onClick={onClear} aria-live="polite" className={linkClass}>
          {confirming ? t("clearConfirm") : t("clear")}
        </button>
      </div>
    </div>
  );
}
