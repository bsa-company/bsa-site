"use client";

import NextLink from "next/link";
import { AnimatePresence, LazyMotion, domAnimation, m, useReducedMotion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { useHomeAnchor } from "@/components/layout/use-home-anchor";
import { LinkedInIcon } from "@/components/ui/brand-icons";
import { buttonVariants } from "@/components/ui/button";
import { phoneDisplay, site } from "@/lib/site";
import { cn } from "@/lib/utils";

/*
 * Menu plein écran (mobile et tablette).
 * Adapté du composant 21st.dev « Immersive Full Screen Navigation » (Hyperiux) :
 * même ouverture en clip-path et mêmes apparitions décalées, réécrites avec Motion
 * et reprises dans la DA BSA : le panneau descend comme un rideau d'entrepôt.
 */

const EASE_PORTE = [0.7, 0, 0.2, 1] as const;
const EASE_SORTIE = [0.16, 1, 0.3, 1] as const;

/* Survol lettre à lettre (repris du composant 21st.dev). */
function SplitLabel({ label }: { label: string }) {
  return (
    <>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="relative inline-block overflow-hidden whitespace-nowrap align-bottom leading-[1.08]">
        {[...label].map((char, index) => (
          <span
            key={index}
            className="relative inline-block whitespace-pre transition-transform duration-500 ease-(--ease-porte) group-hover/item:-translate-y-[1.08em] group-focus-visible/item:-translate-y-[1.08em] motion-reduce:transition-none"
            style={{ textShadow: "0 1.08em currentColor", transitionDelay: `${index * 14}ms` }}
          >
            {char}
          </span>
        ))}
      </span>
    </>
  );
}

export function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations();
  const locale = useLocale();
  const reduce = useReducedMotion();
  const pathname = usePathname();
  const homeAnchor = useHomeAnchor();
  const AnchorLink = pathname === "/" ? "a" : NextLink;

  const item = {
    hidden: { opacity: 0, y: reduce ? 0 : 28 },
    show: (index: number) => ({
      opacity: 1,
      y: 0,
      transition: { duration: reduce ? 0.2 : 0.8, ease: EASE_SORTIE, delay: reduce ? 0 : 0.32 + index * 0.06 },
    }),
  };

  const universes = [
    { href: "/sourcing" as const, label: t("common.sourcing"), audience: t("common.forRetailers") },
    { href: "/entreprises" as const, label: t("common.entreprises"), audience: t("common.forCompanies") },
  ];

  return (
    <LazyMotion features={domAnimation} strict>
      <AnimatePresence>
        {open && (
          <m.div
            id="menu-plein-ecran"
            key="menu"
            data-theme="nuit"
            data-lenis-prevent
            className="fixed inset-0 z-40 overflow-y-auto overscroll-contain lg:hidden"
            initial={reduce ? { opacity: 0 } : { clipPath: "inset(0% 0% 100% 0%)" }}
            animate={
              reduce
                ? { opacity: 1, transition: { duration: 0.2 } }
                : { clipPath: "inset(0% 0% 0% 0%)", transition: { duration: 0.9, ease: EASE_PORTE } }
            }
            exit={
              reduce
                ? { opacity: 0, transition: { duration: 0.2 } }
                : { clipPath: "inset(0% 0% 100% 0%)", transition: { duration: 0.7, ease: EASE_PORTE } }
            }
          >
            {/* Lames du rideau : rappel discret des nervures de conteneur */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-[0.035]"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(180deg, transparent 0 46px, rgb(255 255 255 / 0.9) 46px 47px)",
              }}
            />
            <div className="container-bsa relative flex min-h-full flex-col gap-10 pb-10 pt-[calc(var(--header-h)+2.5rem)]">
              <nav aria-label={t("header.nav")}>
                <m.p custom={0} variants={item} initial="hidden" animate="show" className="type-small text-fg-muted">
                  {t("menu.universes")}
                </m.p>
                <ul className="mt-3 border-t border-line">
                  {universes.map((universe, index) => (
                    <m.li
                      key={universe.href}
                      custom={index + 1}
                      variants={item}
                      initial="hidden"
                      animate="show"
                      className="border-b border-line"
                    >
                      <Link
                        href={universe.href}
                        onClick={onClose}
                        aria-current={pathname === universe.href ? "page" : undefined}
                        className="group/item flex items-end justify-between gap-4 py-5"
                      >
                        <span className="shrink-0 font-display text-[clamp(2.25rem,10vw,4rem)] leading-none">
                          <SplitLabel label={universe.label} />
                        </span>
                        <span className="pb-1.5 text-right type-small text-fg-muted">{universe.audience}</span>
                      </Link>
                    </m.li>
                  ))}
                </ul>

                <ul className="mt-8 flex flex-col gap-3 type-lead">
                  {[
                    { label: t("menu.home"), href: "/", anchor: false },
                    { label: t("header.group"), href: homeAnchor("groupe"), anchor: true },
                    { label: t("header.contact"), href: homeAnchor("contact"), anchor: true },
                  ].map((link, index) => (
                    <m.li key={link.label} custom={index + 3} variants={item} initial="hidden" animate="show">
                      {link.anchor ? (
                        <AnchorLink href={link.href} onClick={onClose} className="link-trace">
                          {link.label}
                        </AnchorLink>
                      ) : (
                        <Link href="/" onClick={onClose} className="link-trace">
                          {link.label}
                        </Link>
                      )}
                    </m.li>
                  ))}
                </ul>
              </nav>

              <m.div
                custom={6}
                variants={item}
                initial="hidden"
                animate="show"
                className="flex flex-wrap items-center justify-between gap-4"
              >
                <AnchorLink
                  href={homeAnchor("contact")}
                  onClick={onClose}
                  className={buttonVariants({ variant: "solid", size: "lg" })}
                >
                  {t("common.quote")}
                </AnchorLink>
                <LocaleSwitch className="type-small" />
              </m.div>

              <m.address
                custom={7}
                variants={item}
                initial="hidden"
                animate="show"
                className="mt-auto grid gap-1 border-t border-line pt-6 type-small not-italic text-fg-muted"
              >
                <p className="mb-1 text-fg">{t("menu.reach")}</p>
                <a href={site.phone.href} className="w-fit text-fg">
                  {phoneDisplay(locale)}
                </a>
                <a href={`mailto:${site.email}`} className="w-fit text-fg">
                  {site.email}
                </a>
                <span>{t("common.hours")}</span>
                <a
                  href={site.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn("mt-3 inline-flex w-fit items-center gap-2 text-fg")}
                >
                  <LinkedInIcon className="size-4" />
                  {t("common.linkedinLabel")}
                </a>
              </m.address>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </LazyMotion>
  );
}
