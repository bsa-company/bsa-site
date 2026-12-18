"use client";

import NextLink from "next/link";
import { useId, useState, type ReactNode } from "react";
import { ArrowRight, ChevronDown, Phone, UserRound } from "lucide-react";
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { UniverseSwitch } from "@/components/layout/universe-switch";
import { useHomeAnchor } from "@/components/layout/use-home-anchor";
import { buttonVariants } from "@/components/ui/button";
import { SelectionCounter } from "@/components/goodies/selection-counter";
import { ESPACE_CLIENT_URL } from "@/lib/goodies/config";
import { ENTREPRISES_MENU } from "@/lib/goodies/menu";
import { RAYONS, rayonHref } from "@/lib/rayons";
import { phoneDisplay, site } from "@/lib/site";
import type { Universe } from "@/lib/universe";
import { cn } from "@/lib/utils";

/*
 * Menu mobile plein écran (< 1024 px, règle A7), sous l'en-tête :
 * - en haut : sélecteur [Sourcing | Entreprises] et FR/EN ;
 * - les rubriques en accordéon (Sourcing, Entreprises), puis les liens de l'accueil ;
 * - en bas : téléphone et « Demander un devis ».
 * Ouverture par clip-path (Motion), chargé seulement à la première ouverture.
 */

const EASE = [0.2, 0.8, 0.2, 1] as const;

const rowClass = "flex min-h-14 w-full items-center justify-between gap-4 font-display text-[1.375rem] font-bold";
const subLinkClass = "flex min-h-12 items-center gap-3 border-t border-gris-200 text-[0.9375rem] font-semibold";

function Section({
  label,
  defaultOpen,
  children,
}: {
  label: string;
  defaultOpen: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <li className="border-b border-gris-200">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((value) => !value)}
        className={rowClass}
      >
        {label}
        <ChevronDown
          aria-hidden="true"
          className={cn("size-5 transition-transform duration-250 ease-(--ease-bsa)", open && "rotate-180")}
        />
      </button>
      <div
        id={id}
        inert={!open}
        className={cn(
          "grid transition-[grid-template-rows] duration-250 ease-(--ease-bsa)",
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
        )}
      >
        <div className="overflow-hidden">
          <ul className="pb-3">{children}</ul>
        </div>
      </div>
    </li>
  );
}

/** Entrée « Ma sélection ({n}) » du menu mobile : présente seulement à partir d'un objet. */
function SelectionEntry({ onClose }: { onClose: () => void }) {
  return (
    <li className="empty:hidden">
      <SelectionCounter onNavigate={onClose} className={subLinkClass} />
    </li>
  );
}

export function MobileMenu({
  open,
  onClose,
  top,
  universe,
  quote,
}: {
  open: boolean;
  onClose: () => void;
  top: number;
  universe: Universe;
  quote: ReactNode;
}) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const reduce = useReducedMotion();
  const pathname = usePathname();
  const homeAnchor = useHomeAnchor();
  const AnchorLink = pathname === "/" ? "a" : NextLink;

  const anchors = [
    { id: "etapes", label: t("header.how") },
    { id: "groupe", label: t("header.group") },
    { id: "faq", label: t("header.faq") },
    { id: "contact", label: t("header.contact") },
  ];

  return (
    <LazyMotion features={domAnimation} strict>
      <AnimatePresence>
        {open && (
          <m.div
            id="menu-mobile"
            key="menu"
            data-theme="clair"
            data-lenis-prevent
            style={{ top }}
            className="fixed inset-x-0 bottom-0 z-40 overflow-y-auto overscroll-contain bg-blanc-casse lg:hidden"
            initial={reduce ? { opacity: 0 } : { clipPath: "inset(0% 0% 100% 0%)" }}
            animate={reduce ? { opacity: 1 } : { clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 0.45, ease: EASE } }}
            exit={reduce ? { opacity: 0 } : { clipPath: "inset(0% 0% 100% 0%)", transition: { duration: 0.3, ease: EASE } }}
          >
            <div className="container-bsa flex min-h-full flex-col gap-6 pb-8 pt-5">
              <div className="flex items-center gap-3">
                <UniverseSwitch current={universe} onNavigate={onClose} className="min-w-0 flex-1" />
                <LocaleSwitch />
              </div>

              <nav aria-label={t("header.nav")}>
                <ul className="border-t border-gris-200">
                  <Section label={t("common.sourcing")} defaultOpen={universe !== "entreprises"}>
                    <li>
                      <Link href="/sourcing" onClick={onClose} className={subLinkClass}>
                        {t("header.megaSourcing.all")}
                        <ArrowRight aria-hidden="true" className="ml-auto size-4" />
                      </Link>
                    </li>
                    {RAYONS.map((rayon) => (
                      <li key={rayon.key}>
                        <Link href={rayonHref(rayon, locale)} onClick={onClose} className={subLinkClass}>
                          <rayon.icon aria-hidden="true" className="size-4 text-gris-600" strokeWidth={1.75} />
                          {t(`rayons.${rayon.key}`)}
                        </Link>
                      </li>
                    ))}
                  </Section>
                  <Section label={t("common.entreprises")} defaultOpen={universe === "entreprises"}>
                    {/* Session 12 (A6, C0) : « Ma sélection ({n}) » en tête de la liste, « Espace client » en bas. */}
                    <SelectionEntry onClose={onClose} />
                    <li>
                      <Link href="/entreprises" onClick={onClose} className={subLinkClass}>
                        {t("header.megaEntreprises.all")}
                        <ArrowRight aria-hidden="true" className="ml-auto size-4" />
                      </Link>
                    </li>
                    {ENTREPRISES_MENU.filter((entry) => entry.key !== "all").map((entry) => (
                      <li key={entry.key}>
                        <Link href={entry.href(locale)} onClick={onClose} className={subLinkClass}>
                          <entry.icon aria-hidden="true" className="size-4 text-gris-600" strokeWidth={1.75} />
                          {t(`header.megaEntreprises.links.${entry.label}`)}
                        </Link>
                      </li>
                    ))}
                    {ESPACE_CLIENT_URL && (
                      <li>
                        <a href={`${ESPACE_CLIENT_URL}/connexion`} className={subLinkClass}>
                          <UserRound aria-hidden="true" className="size-4 text-gris-600" strokeWidth={1.75} />
                          {t("header.clientArea")}
                        </a>
                      </li>
                    )}
                  </Section>
                  {anchors.map((anchor) => (
                    <li key={anchor.id} className="border-b border-gris-200">
                      <AnchorLink href={homeAnchor(anchor.id)} onClick={onClose} className={rowClass}>
                        {anchor.label}
                        <ArrowRight aria-hidden="true" className="size-5 text-gris-600" />
                      </AnchorLink>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="mt-auto grid gap-3">
                <a href={site.phone.href} className={cn(buttonVariants({ variant: "secondaire" }), "w-full")}>
                  <Phone aria-hidden="true" />
                  {phoneDisplay(locale)}
                </a>
                {quote}
                <p className="mt-2 text-center type-small text-gris-600">{t("common.hours")}</p>
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}
