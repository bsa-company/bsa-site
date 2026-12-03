"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Universe } from "@/lib/universe";
import { cn } from "@/lib/utils";

type Props = {
  current: Universe;
  onNavigate?: () => void;
  className?: string;
};

/**
 * Sélecteur d'univers [ Sourcing | Entreprises ], toujours visible dans l'en-tête.
 * Le cadre reprend celui du logo ; l'indicateur glisse vers l'univers actif.
 */
export function UniverseSwitch({ current, onNavigate, className }: Props) {
  const t = useTranslations();
  const active = current === "groupe" ? null : current;

  return (
    <nav aria-label={t("header.universes")} className={cn("relative", className)}>
      <ul className="frame relative isolate grid grid-cols-2 rounded-xs p-[3px]">
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-y-[3px] left-[3px] -z-10 w-[calc(50%-3px)] rounded-[1px] transition-[translate,background-color,opacity] duration-500 ease-(--ease-porte)",
            active === null && "opacity-0",
            active === "entreprises" ? "translate-x-full bg-orchidee-encre" : "bg-indigo-vif",
          )}
        />
        {(["sourcing", "entreprises"] as const).map((universe) => {
          const isActive = active === universe;
          return (
            <li key={universe} className="flex">
              <Link
                href={universe === "sourcing" ? "/sourcing" : "/entreprises"}
                onClick={onNavigate}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex h-8 w-full items-center justify-center px-3 text-[0.8125rem] font-medium leading-none transition-colors duration-300 xs:px-4 lg:h-9 lg:px-5 lg:type-small",
                  isActive
                    ? "text-white"
                    : universe === "sourcing"
                      ? "text-fg hover:bg-indigo-vif/10"
                      : "text-fg hover:bg-orchidee/12",
                )}
              >
                {t(universe === "sourcing" ? "common.sourcing" : "common.entreprises")}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
