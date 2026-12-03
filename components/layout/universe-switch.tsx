"use client";

import { Building2, Store } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Universe } from "@/lib/universe";
import { cn } from "@/lib/utils";

/**
 * Sélecteur d'univers [ Sourcing | Entreprises ], à la place de la barre de recherche des sites
 * de distribution : champ bordé (gris 300, 10 px), deux moitiés ; l'univers actif passe en noir.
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
      <ul className="grid h-12 grid-cols-2 gap-1 rounded-field border border-gris-300 bg-white p-1">
        {items.map(({ key, href, label, sub, Icon }) => {
          const active = current === key;
          return (
            <li key={key} className="flex min-w-0">
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex w-full min-w-0 items-center justify-center gap-2 rounded-[7px] px-3 text-[0.875rem] font-semibold transition-colors duration-200",
                  active ? "bg-noir text-white" : "text-noir hover:bg-gris-100",
                )}
              >
                <Icon aria-hidden="true" className={cn("size-4 shrink-0", active ? "text-white" : "text-gris-600")} />
                <span className="truncate">{label}</span>
                <span className={cn("hidden shrink-0 font-normal xl:inline", active ? "text-gris-400" : "text-gris-600")}>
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
