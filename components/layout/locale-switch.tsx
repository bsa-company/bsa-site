"use client";

import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { getPathname, usePathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { equivalentHref } from "@/lib/universe";
import { cn } from "@/lib/utils";

/**
 * Choix FR / EN, en pastille. Lien direct vers la même page dans l'autre langue
 * (`/entreprises` ↔ `/en/business`, `/sourcing/epicerie-salee` ↔ `/en/sourcing/savoury-grocery`,
 * `/entreprises/fournitures` ↔ `/en/business/office-supplies`).
 * Chaque choix fait 44 × 44 px au minimum (règle A9).
 */
export function LocaleSwitch({ className, tone = "clair" }: { className?: string; tone?: "clair" | "sombre" }) {
  const t = useTranslations("header");
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const params = useParams<{ rayon?: string; pole?: string; famille?: string; objet?: string }>();

  return (
    <div
      role="group"
      aria-label={t("language")}
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-pill border p-0.5 text-[0.8125rem] font-semibold",
        tone === "clair" ? "border-gris-300 bg-white" : "border-gris-800 bg-anthracite",
        className,
      )}
    >
      {routing.locales.map((code) =>
        code === locale ? (
          <span
            key={code}
            aria-current="true"
            className={cn(
              "flex size-11 items-center justify-center rounded-pill",
              tone === "clair" ? "bg-noir text-white" : "bg-white text-noir",
            )}
          >
            {code.toUpperCase()}
          </span>
        ) : (
          <a
            key={code}
            href={getPathname({ locale: code, href: equivalentHref(pathname, locale, code, params) })}
            hrefLang={code}
            lang={code}
            className={cn(
              "flex size-11 items-center justify-center rounded-pill transition-colors",
              tone === "clair" ? "text-gris-600 hover:text-noir" : "text-gris-400 hover:text-white",
            )}
          >
            {code.toUpperCase()}
            <span className="sr-only"> ({t("switchLocale")})</span>
          </a>
        ),
      )}
    </div>
  );
}
