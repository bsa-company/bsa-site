"use client";

import { useLocale, useTranslations } from "next-intl";
import { getPathname, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { knownPathname } from "@/lib/universe";
import { cn } from "@/lib/utils";

/**
 * Choix FR / EN. Lien direct vers la même page dans l'autre langue
 * (`/entreprises` ↔ `/en/business`). Changer de langue recharge la page :
 * c'est voulu, la langue est portée par le segment racine.
 */
export function LocaleSwitch({ className }: { className?: string }) {
  const t = useTranslations("header");
  const locale = useLocale();
  const pathname = knownPathname(usePathname());

  return (
    <div role="group" aria-label={t("language")} className={cn("flex items-center", className)}>
      {routing.locales.map((code, index) => (
        <span key={code} className="flex items-center">
          {index > 0 && (
            <span aria-hidden="true" className="mx-1 h-3 w-px bg-current opacity-30" />
          )}
          {code === locale ? (
            <span aria-current="true" className="tag-mark px-1 text-fg">
              {code.toUpperCase()}
            </span>
          ) : (
            <a
              href={getPathname({ locale: code, href: pathname })}
              hrefLang={code}
              lang={code}
              className="tag-mark px-1 text-fg-muted transition-colors hover:text-fg"
            >
              {code.toUpperCase()}
              <span className="sr-only"> ({t("switchLocale")})</span>
            </a>
          )}
        </span>
      ))}
    </div>
  );
}
