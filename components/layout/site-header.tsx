"use client";

import dynamic from "next/dynamic";
import NextLink from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { Logo } from "@/components/layout/logo";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { UniverseSwitch } from "@/components/layout/universe-switch";
import { useFocusTrap } from "@/components/layout/use-focus-trap";
import { useHomeAnchor } from "@/components/layout/use-home-anchor";
import { useLenis } from "@/components/motion/smooth-scroll";
import { buttonVariants } from "@/components/ui/button";
import { universeOf, universeTheme } from "@/lib/universe";
import { cn } from "@/lib/utils";

/* Le menu plein écran (et Motion) n'est chargé qu'à la première ouverture :
   rien de tout cela dans le JavaScript initial de la page. */
const loadMobileMenu = () => import("@/components/layout/mobile-menu");
const MobileMenu = dynamic(() => loadMobileMenu().then((module) => module.MobileMenu), { ssr: false });

export function SiteHeader() {
  const t = useTranslations();
  const pathname = usePathname();
  const universe = universeOf(pathname);
  const homeAnchor = useHomeAnchor();
  const lenis = useLenis();

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuMounted, setMenuMounted] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  const theme = menuOpen ? "nuit" : universeTheme[universe];
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useFocusTrap({ active: menuOpen, containerRef: rootRef, onEscape: closeMenu });

  // Verrouille le défilement de la page sous le menu.
  useEffect(() => {
    const root = document.documentElement;
    if (menuOpen) {
      lenis?.stop();
      root.style.overflow = "hidden";
    } else {
      lenis?.start();
      root.style.overflow = "";
    }
    return () => {
      root.style.overflow = "";
    };
  }, [menuOpen, lenis]);

  // Le menu plein écran n'existe que sous 1024 px : on le ferme si l'écran s'élargit.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 64rem)");
    const onChange = () => mq.matches && setMenuOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const AnchorLink = pathname === "/" ? "a" : NextLink;

  return (
    <div ref={rootRef} data-menu-open={menuOpen || undefined}>
      <header
        data-theme={theme}
        className="fixed inset-x-0 top-0 z-50 border-b border-line bg-[color-mix(in_oklab,var(--bg)_84%,transparent)] backdrop-blur-xl backdrop-saturate-150 transition-colors duration-500"
      >
        <div className="container-bsa grid h-(--header-h) grid-cols-[1fr_auto_1fr] items-center gap-3">
          {/* Logo */}
          <Link
            href="/"
            onClick={closeMenu}
            aria-label={t("common.homeLink")}
            className="-m-2 justify-self-start p-2"
          >
            <Logo
              tone={theme === "nuit" ? "blanc" : "couleur"}
              priority
              alt=""
              className="w-12 lg:w-15"
            />
          </Link>

          {/* Sélecteur d'univers : toujours visible */}
          <UniverseSwitch current={universe} onNavigate={closeMenu} />

          {/* Navigation (desktop) */}
          <div className="flex items-center justify-self-end gap-6">
            <nav aria-label={t("header.nav")} className="hidden lg:block">
              <ul className="flex items-center gap-6 type-small">
                <li>
                  <AnchorLink href={homeAnchor("groupe")} className="link-trace text-fg">
                    {t("header.group")}
                  </AnchorLink>
                </li>
                <li>
                  <AnchorLink href={homeAnchor("contact")} className="link-trace text-fg">
                    {t("header.contact")}
                  </AnchorLink>
                </li>
              </ul>
            </nav>
            <LocaleSwitch className="hidden lg:flex" />
            <AnchorLink
              href={homeAnchor("contact")}
              className={cn(buttonVariants({ variant: "solid", size: "sm" }), "hidden lg:inline-flex")}
            >
              {t("common.quote")}
            </AnchorLink>

            {/* Bouton du menu (mobile / tablette) */}
            <button
              ref={toggleRef}
              type="button"
              onClick={() => {
                setMenuMounted(true);
                setMenuOpen((open) => !open);
              }}
              onPointerEnter={() => void loadMobileMenu()}
              onTouchStart={() => void loadMobileMenu()}
              onFocus={() => void loadMobileMenu()}
              aria-expanded={menuOpen}
              aria-controls="menu-plein-ecran"
              aria-label={menuOpen ? t("header.closeMenu") : t("header.openMenu")}
              className="-mr-2 flex size-11 items-center justify-center text-fg lg:hidden"
            >
              <span aria-hidden="true" className="relative block h-3 w-6">
                <span
                  className={cn(
                    "absolute left-0 top-0 h-[1.5px] w-full bg-current transition-transform duration-500 ease-(--ease-porte)",
                    menuOpen && "translate-y-[5.25px] rotate-45",
                  )}
                />
                <span
                  className={cn(
                    "absolute bottom-0 left-0 h-[1.5px] w-full bg-current transition-transform duration-500 ease-(--ease-porte)",
                    menuOpen && "-translate-y-[5.25px] -rotate-45",
                  )}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      {menuMounted && <MobileMenu open={menuOpen} onClose={closeMenu} />}
    </div>
  );
}
