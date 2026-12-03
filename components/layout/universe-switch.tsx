"use client";

import { Building2, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Universe } from "@/lib/universe";
import { cn } from "@/lib/utils";

/**
 * Sélecteur d'univers [ Sourcing | Entreprises ], toujours visible.
 * Il occupe la place de la grande barre de recherche des sites de distribution :
 * même champ bordé, deux moitiés ; l'univers actif passe en noir.
 */
export function UniverseSwitch({
  current,
  onNavigate,
  className,
}: {
  current: Universe;
  onNavigate?: () => void;
  className?: string;
}) {
  const t = useTranslations();
  const items = [
    { key: "sourcing" as const, href: "/sourcing" as const, label: t("common.sourcing"), sub: t("common.forRetailers"), Icon: Store },
    { key: "entreprises" as const, href: "/entreprises" as const, label: t("common.entreprises"), sub: t("common.forCompanies"), Icon: Building2 },
  ];

  return (
    <nav aria-label={t("header.universes")} className={cn("min-w-0", className)}>
      <ul className="grid h-[2.625rem] grid-cols-2 gap-1 rounded-md bg-white p-1 shadow-[inset_0_0_0_1.5px_var(--color-trait-fort)]">
        {items.map(({ key, href, label, sub, Icon }) => {
          const active = current === key;
          return (
            <li key={key} className="flex min-w-0">
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex w-full min-w-0 items-center justify-center gap-2 rounded-[7px] px-3 text-[0.84375rem] font-semibold transition-colors duration-200",
                  active ? "bg-encre text-white" : "text-encre hover:bg-gris",
                )}
              >
                <Icon aria-hidden="true" className={cn("size-4 shrink-0", active ? "text-white" : "text-encre-2")} />
                <span className="truncate">{label}</span>
                <span
                  className={cn(
                    "hidden truncate font-normal xl:inline",
                    active ? "text-white/70" : "text-encre-2",
                  )}
                >
                  · {sub}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
