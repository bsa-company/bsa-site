"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PhotoSlot } from "@/components/visuals/photo-slot";
import { POLES, RAYONS } from "@/lib/rayons";
import { cn } from "@/lib/utils";

/**
 * Panneaux des méga-menus (pleine largeur, sous la 2e ligne de menu).
 * Sourcing : les 10 rayons en vignettes photo. Entreprises : les 3 pôles.
 */
export function MegaPanel({
  id,
  which,
  open,
  onNavigate,
}: {
  id: string;
  which: "sourcing" | "entreprises";
  open: boolean;
  onNavigate: () => void;
}) {
  const t = useTranslations();
  const isSourcing = which === "sourcing";
  const mega = isSourcing ? "header.megaSourcing" : "header.megaEntreprises";

  return (
    <div
      id={id}
      hidden={!open}
      className={cn(
        "absolute inset-x-0 top-full z-40 border-t border-line bg-papier shadow-menu",
        "motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-top-1 motion-safe:duration-200",
      )}
    >
      <div className="container-bsa flex items-baseline justify-between pb-4 pt-6">
        <p className="font-display text-[2rem] font-extrabold leading-none tracking-[-0.03em]">
          {t(isSourcing ? "common.sourcing" : "common.entreprises")}
          <sup className="ml-1.5 align-super text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-encre-2">
            {t(`${mega}.sup`)}
          </sup>
        </p>
        <Link
          href={isSourcing ? "/sourcing" : "/entreprises"}
          onClick={onNavigate}
          className="inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold hover:underline"
        >
          {t(`${mega}.all`)}
          <ArrowRight aria-hidden="true" className="size-3.5" />
        </Link>
      </div>

      <div className="container-bsa pb-6">
        <ul
          className={cn(
            "grid overflow-hidden rounded-xl",
            isSourcing ? "grid-cols-5 gap-px bg-trait" : "grid-cols-3 gap-px bg-trait",
          )}
        >
          {isSourcing
            ? RAYONS.map((rayon, index) => (
                <li key={rayon.key}>
                  <Link
                    href="/sourcing"
                    onClick={onNavigate}
                    className="group relative flex h-[7.5rem] flex-col justify-between overflow-hidden p-4 text-white"
                  >
                    <PhotoSlot
                      slot={`rayon-${rayon.key}`}
                      tone={rayon.tone}
                      imageClassName="transition-transform duration-500 ease-(--ease-carte) group-hover:scale-105"
                    />
                    <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
                    <span className="relative text-[0.6875rem] font-semibold tracking-[0.12em] text-white/85">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="relative font-display text-[1.1875rem] font-extrabold leading-tight tracking-[-0.015em]">
                      {t(`rayons.${rayon.key}`)}
                    </span>
                  </Link>
                </li>
              ))
            : POLES.map((pole) => (
                <li key={pole.key}>
                  <Link
                    href="/entreprises"
                    onClick={onNavigate}
                    className="group relative flex h-[10rem] flex-col justify-between overflow-hidden p-5 text-white"
                  >
                    <PhotoSlot
                      slot={`entreprises-${pole.key}`}
                      tone={pole.tone}
                      imageClassName="transition-transform duration-500 ease-(--ease-carte) group-hover:scale-105"
                    />
                    <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
                    <span className="relative w-fit rounded-[6px] bg-white px-2 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.1em] text-encre">
                      {t(`poles.${pole.key}.tag`)}
                    </span>
                    <span className="relative">
                      <span className="block font-display text-[1.375rem] font-extrabold leading-tight tracking-[-0.02em]">
                        {t(`poles.${pole.key}.title`)}
                      </span>
                      <span className="mt-1 block max-w-[40ch] text-[0.8125rem] text-white/85">
                        {t(`poles.${pole.key}.text`)}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
        </ul>
      </div>

      <div className="bg-gris">
        <div className="container-bsa flex justify-between gap-6 py-3 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-encre-2">
          <span>{t(`${mega}.footLeft`)}</span>
          <span>{t(`${mega}.footRight`)}</span>
        </div>
      </div>
    </div>
  );
}
