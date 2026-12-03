"use client";

import NextLink from "next/link";
import { ArrowRight, Phone } from "lucide-react";
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { useHomeAnchor } from "@/components/layout/use-home-anchor";
import { LinkedInIcon } from "@/components/ui/brand-icons";
import { buttonVariants } from "@/components/ui/button";
import { PhotoSlot } from "@/components/visuals/photo-slot";
import { HERO_TONES, RAYONS } from "@/lib/rayons";
import { phoneDisplay, site } from "@/lib/site";
import { cn } from "@/lib/utils";

/*
 * Menu mobile (< 1024 px). Panneau blanc sous l'en-tête collant : les deux univers en grandes
 * vignettes, les rayons en pastilles, la navigation, puis devis, téléphone et langue.
 * Ouverture par clip-path (reprise du composant 21st.dev « Immersive Full Screen Navigation »),
 * réécrite avec Motion. Chargé seulement à la première ouverture.
 */

const EASE = [0.65, 0, 0.25, 1] as const;

export function MobileMenu({ open, onClose, top }: { open: boolean; onClose: () => void; top: number }) {
  const t = useTranslations();
  const locale = useLocale();
  const reduce = useReducedMotion();
  const pathname = usePathname();
  const homeAnchor = useHomeAnchor();
  const AnchorLink = pathname === "/" ? "a" : NextLink;

  const universes = [
    { href: "/sourcing" as const, label: t("common.sourcing"), sub: t("common.forRetailers"), tone: HERO_TONES.sourcing },
    { href: "/entreprises" as const, label: t("common.entreprises"), sub: t("common.forCompanies"), tone: HERO_TONES.entreprises },
  ];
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
            className="fixed inset-x-0 bottom-0 z-40 overflow-y-auto overscroll-contain bg-papier lg:hidden"
            initial={reduce ? { opacity: 0 } : { clipPath: "inset(0% 0% 100% 0%)" }}
            animate={reduce ? { opacity: 1 } : { clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 0.55, ease: EASE } }}
            exit={reduce ? { opacity: 0 } : { clipPath: "inset(0% 0% 100% 0%)", transition: { duration: 0.4, ease: EASE } }}
          >
            <div className="container-bsa flex min-h-full flex-col gap-8 pb-10 pt-5">
              <nav aria-label={t("header.nav")} className="grid gap-8">
                <div>
                  <p className="eyebrow text-encre-2">{t("menu.universes")}</p>
                  <ul className="mt-3 grid gap-2.5">
                    {universes.map((universe) => (
                      <li key={universe.href}>
                        <Link
                          href={universe.href}
                          onClick={onClose}
                          aria-current={pathname === universe.href ? "page" : undefined}
                          className="relative flex h-24 items-end justify-between overflow-hidden rounded-xl p-4 text-white"
                        >
                          <PhotoSlot slot={`menu-${universe.href.slice(1)}`} tone={universe.tone} />
                          <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
                          <span className="relative">
                            <span className="block font-display text-2xl font-extrabold leading-none tracking-[-0.02em]">
                              {universe.label}
                            </span>
                            <span className="mt-1 block text-[0.8125rem] text-white/85">{universe.sub}</span>
                          </span>
                          <ArrowRight aria-hidden="true" className="relative size-5" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {RAYONS.map((rayon) => (
                      <li key={rayon.key}>
                        <Link href="/sourcing" onClick={onClose} className="pill">
                          {t(`rayons.${rayon.key}`)}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>

                <ul className="grid border-t border-line">
                  {anchors.map((anchor) => (
                    <li key={anchor.id} className="border-b border-line">
                      <AnchorLink
                        href={homeAnchor(anchor.id)}
                        onClick={onClose}
                        className="flex items-center justify-between py-3.5 font-display text-[1.375rem] font-extrabold tracking-[-0.02em]"
                      >
                        {anchor.label}
                        <ArrowRight aria-hidden="true" className="size-4 text-encre-2" />
                      </AnchorLink>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="grid gap-2.5">
                <AnchorLink
                  href={homeAnchor("contact")}
                  onClick={onClose}
                  className={cn(buttonVariants({ variant: "noir", size: "lg" }), "w-full")}
                >
                  {t("common.quote")}
                </AnchorLink>
                <a href={site.phone.href} className={cn(buttonVariants({ variant: "contour", size: "lg" }), "w-full")}>
                  <Phone aria-hidden="true" />
                  {phoneDisplay(locale)}
                </a>
              </div>

              <div className="mt-auto flex items-end justify-between gap-4 border-t border-line pt-5">
                <address className="grid gap-1 type-small not-italic text-encre-2">
                  <a href={`mailto:${site.email}`} className="text-encre">
                    {site.email}
                  </a>
                  <span>{t("common.hours")}</span>
                  <a
                    href={site.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-2 text-encre"
                  >
                    <LinkedInIcon className="size-4" />
                    {t("common.linkedinLabel")}
                  </a>
                </address>
                <LocaleSwitch />
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}
