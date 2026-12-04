"use client";

import { ArrowRight, Building2, Stamp, Store } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { buttonVariants } from "@/components/ui/button";
import { POLES, RAYONS, poleHref, rayonByKey, rayonHref } from "@/lib/rayons";
import { cn } from "@/lib/utils";

const linkClass =
  "group flex min-h-14 items-center gap-3 border-b border-gris-200 py-2 text-[0.9375rem] font-semibold transition-colors duration-200 hover:text-gris-600";
const iconBoxClass = "flex size-9 shrink-0 items-center justify-center rounded-field bg-gris-100 text-noir";

/**
 * Panneau de méga-menu (règle A7) : pleine largeur sous la 2e ligne de menu,
 * liens en 2 colonnes à gauche, une carte mise en avant à droite.
 * Positionné par rapport au bloc fixe de l'en-tête (voir site-header.tsx).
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
  const locale = useLocale() as Locale;
  const isSourcing = which === "sourcing";
  const mega = isSourcing ? "header.megaSourcing" : "header.megaEntreprises";
  const mdd = rayonByKey("mdd");

  return (
    <div
      id={id}
      hidden={!open}
      data-theme="clair"
      className="absolute inset-x-0 top-full z-40 border-b border-gris-200 bg-blanc-casse motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200"
    >
      <div className="container-bsa grid grid-cols-12 gap-8 py-10">
        <div className="col-span-8">
          <p className="eyebrow">{t(`${mega}.sup`)}</p>
          <ul className="mt-5 grid grid-cols-2 gap-x-8 border-t border-gris-200">
            <li>
              <Link href={isSourcing ? "/sourcing" : "/entreprises"} onClick={onNavigate} className={linkClass}>
                <span aria-hidden="true" className={cn(iconBoxClass, "bg-noir text-white")}>
                  {isSourcing ? <Store className="size-4" /> : <Building2 className="size-4" />}
                </span>
                {t(`${mega}.all`)}
                <ArrowRight aria-hidden="true" className="arrow-slide ml-auto size-4" />
              </Link>
            </li>
            {isSourcing
              ? RAYONS.map((rayon) => (
                  <li key={rayon.key}>
                    <Link href={rayonHref(rayon, locale)} onClick={onNavigate} className={linkClass}>
                      <span aria-hidden="true" className={iconBoxClass}>
                        <rayon.icon className="size-4" strokeWidth={1.75} />
                      </span>
                      {t(`rayons.${rayon.key}`)}
                      <ArrowRight aria-hidden="true" className="arrow-slide ml-auto size-4" />
                    </Link>
                  </li>
                ))
              : [
                  ...POLES.map((pole) => (
                    <li key={pole.key}>
                      <Link href={poleHref(pole, locale)} onClick={onNavigate} className={linkClass}>
                        <span aria-hidden="true" className={iconBoxClass}>
                          <pole.icon className="size-4" strokeWidth={1.75} />
                        </span>
                        {t(`poles.${pole.key}.nav`)}
                        <ArrowRight aria-hidden="true" className="arrow-slide ml-auto size-4" />
                      </Link>
                    </li>
                  )),
                  <li key="configurateur">
                    <Link href="/entreprises/votre-logo" onClick={onNavigate} className={linkClass}>
                      <span aria-hidden="true" className={iconBoxClass}>
                        <Stamp className="size-4" strokeWidth={1.75} />
                      </span>
                      {t("header.megaEntreprises.configurator")}
                      <ArrowRight aria-hidden="true" className="arrow-slide ml-auto size-4" />
                    </Link>
                  </li>,
                ]}
          </ul>
        </div>

        {/* Carte mise en avant */}
        <div className="col-span-4">
          <div data-theme="sombre" className="grain relative flex h-full flex-col overflow-hidden rounded-card p-8">
            <p className="eyebrow">{t(`${mega}.featuredEyebrow`)}</p>
            <p className="mt-4 font-display text-[1.75rem] font-bold leading-[2.125rem] tracking-[-0.02em]">
              {t(`${mega}.featuredTitle`)}
            </p>
            <p className="mt-3 type-small text-gris-400">{t(`${mega}.featuredText`)}</p>
            <div className="mt-auto pt-6">
              <Link
                href={isSourcing && mdd ? rayonHref(mdd, locale) : "/entreprises/votre-logo"}
                onClick={onNavigate}
                className={buttonVariants({ variant: "principalSombre" })}
              >
                {t(`${mega}.featuredCta`)}
                <ArrowRight aria-hidden="true" className="arrow-slide" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
