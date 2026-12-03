"use client";

import { useLocale, useTranslations } from "next-intl";
import { getPathname, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { knownPathname } from "@/lib/universe";
import { cn } from "@/lib/utils";

/**
 * Choix FR / EN, en pastille. Lien direct vers la même page dans l'autre langue
 * (`/entreprises` ↔ `/en/business`).
 */
export function LocaleSwitch({ className, tone = "clair" }: { className?: string; tone?: "clair" | "sombre" }) {
  const t = useTranslations("header");
  const locale = useLocale();
  const pathname = knownPathname(usePathname());

  return (
    <div
      role="group"
      aria-label={t("language")}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-sm p-0.5 text-[0.78125rem] font-semibold",
        tone === "clair" ? "bg-white shadow-[inset_0_0_0_1.5px_var(--color-trait)]" : "bg-white/5 shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.18)]",
        className,
      )}
    >
      {routing.locales.map((code) =>
        code === locale ? (
          <span
            key={code}
            aria-current="true"
            className={cn("rounded-[6px] px-2 py-1", tone === "clair" ? "bg-encre text-white" : "bg-white text-encre")}
          >
            {code.toUpperCase()}
          </span>
        ) : (
          <a
            key={code}
            href={getPathname({ locale: code, href: pathname })}
            hrefLang={code}
            lang={code}
            className={cn(
              "rounded-[6px] px-2 py-1 transition-colors",
              tone === "clair" ? "text-encre-2 hover:text-encre" : "text-white/70 hover:text-white",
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
