"use client";

import dynamic from "next/dynamic";
import NextLink from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, Phone, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { Logo } from "@/components/layout/logo";
import { MegaPanel } from "@/components/layout/mega-menu";
import { UniverseSwitch } from "@/components/layout/universe-switch";
import { useFocusTrap } from "@/components/layout/use-focus-trap";
import { useHomeAnchor } from "@/components/layout/use-home-anchor";
import { useLenis } from "@/components/motion/smooth-scroll";
import { buttonVariants } from "@/components/ui/button";
import { phoneDisplay, site } from "@/lib/site";
import { universeOf } from "@/lib/universe";
import { cn } from "@/lib/utils";

/* Menu mobile chargé à la demande (et Motion avec lui) : rien dans le JavaScript initial. */
const loadMobileMenu = () => import("@/components/layout/mobile-menu");
const MobileMenu = dynamic(() => loadMobileMenu().then((module) => module.MobileMenu), { ssr: false });

type MegaId = "sourcing" | "entreprises";

export function SiteHeader() {
  const t = useTranslations();
  const locale = useLocale();
  const pathname = usePathname();
  const universe = universeOf(pathname);
  const homeAnchor = useHomeAnchor();
  const lenis = useLenis();
  const AnchorLink = pathname === "/" ? "a" : NextLink;

  /* ---------- Menu mobile ---------- */
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuMounted, setMenuMounted] = useState(false);
  const [menuTop, setMenuTop] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  useFocusTrap({ active: menuOpen, containerRef: rootRef, onEscape: closeMenu });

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

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 64rem)");
    const onChange = () => mq.matches && setMenuOpen(false);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const toggleMenu = () => {
    setMenuMounted(true);
    setMenuTop(Math.max(0, headerRef.current?.getBoundingClientRect().bottom ?? 0));
    setMenuOpen((open) => !open);
  };

  /* ---------- Méga-menus (desktop) : survol avec temporisation, clic, Échap ---------- */
  const [mega, setMega] = useState<MegaId | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const navRef = useRef<HTMLDivElement>(null);
  const closeMega = useCallback(() => setMega(null), []);

  const openSoon = (id: MegaId) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMega(id), 90);
  };
  const closeSoon = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMega(null), 160);
  };

  useEffect(() => {
    if (!mega) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setMega(null);
    const onDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setMega(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [mega]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const megaItems: { id: MegaId; href: "/sourcing" | "/entreprises"; label: string }[] = [
    { id: "sourcing", href: "/sourcing", label: t("common.sourcing") },
    { id: "entreprises", href: "/entreprises", label: t("common.entreprises") },
  ];
  const anchors = [
    { id: "etapes", label: t("header.how") },
    { id: "groupe", label: t("header.group") },
    { id: "faq", label: t("header.faq") },
    { id: "contact", label: t("header.contact") },
  ];

  return (
    <div ref={rootRef} className="contents">
      {/* ---------- Rangée collante ---------- */}
      <header ref={headerRef} data-theme="clair" className="sticky top-0 z-50 border-b border-line bg-papier">
        <div className="container-bsa flex h-(--header-h) items-center gap-3 lg:gap-5">
          <button
            type="button"
            onClick={toggleMenu}
            onPointerEnter={() => void loadMobileMenu()}
            onTouchStart={() => void loadMobileMenu()}
            onFocus={() => void loadMobileMenu()}
            aria-expanded={menuOpen}
            aria-controls="menu-mobile"
            aria-label={menuOpen ? t("header.closeMenu") : t("header.openMenu")}
            className="-ml-2 flex size-10 items-center justify-center rounded-md text-encre lg:hidden"
          >
            {menuOpen ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-6" aria-hidden="true" />}
          </button>

          <Link href="/" onClick={closeMenu} aria-label={t("common.homeLink")} className="shrink-0">
            <Logo priority alt="" className="w-[4.5rem] lg:w-[5.5rem]" />
          </Link>

          <UniverseSwitch current={universe} onNavigate={closeMenu} className="hidden flex-1 lg:block lg:max-w-[35rem]" />

          <div className="ml-auto flex items-center gap-2 lg:gap-3">
            <a
              href={site.phone.href}
              aria-label={`${t("common.call")} : ${phoneDisplay(locale)}`}
              className={cn(buttonVariants({ variant: "contour", size: "md" }), "w-10 px-0 xl:w-auto xl:px-4")}
            >
              <Phone aria-hidden="true" />
              <span className="hidden xl:inline">{phoneDisplay(locale)}</span>
            </a>
            <AnchorLink
              href={homeAnchor("contact")}
              onClick={closeMenu}
              className={cn(buttonVariants({ variant: "noir", size: "md" }), "px-3.5 lg:px-5")}
            >
              <span className="sm:hidden">{t("header.quoteShort")}</span>
              <span className="hidden sm:inline">{t("common.quote")}</span>
            </AnchorLink>
          </div>
        </div>

        {/* Mobile : le sélecteur d'univers occupe la 2e ligne collante */}
        <div className="container-bsa pb-2.5 lg:hidden">
          <UniverseSwitch current={universe} onNavigate={closeMenu} />
        </div>
      </header>

      {/* ---------- 2e ligne de menu (desktop, non collante) ---------- */}
      <div
        ref={navRef}
        data-theme="clair"
        className="relative z-40 hidden border-b border-line bg-papier lg:block"
        onPointerLeave={closeSoon}
      >
        <div className="container-bsa flex h-[3.9375rem] items-center justify-between gap-6">
          <nav aria-label={t("header.nav")}>
            <ul className="flex items-center gap-6 xl:gap-7">
              {megaItems.map((item) => (
                <li key={item.id} className="flex items-center" onPointerEnter={() => openSoon(item.id)}>
                  <Link
                    href={item.href}
                    onClick={closeMega}
                    aria-current={universe === item.id ? "page" : undefined}
                    className="font-display text-[1.1875rem] font-extrabold tracking-[-0.015em] transition-colors hover:text-encre-2"
                  >
                    {item.label}
                  </Link>
                  <button
                    type="button"
                    aria-expanded={mega === item.id}
                    aria-controls={`mega-${item.id}`}
                    aria-label={t("header.openMega", { name: item.label })}
                    onClick={() => setMega((current) => (current === item.id ? null : item.id))}
                    className="ml-1 flex size-7 items-center justify-center rounded-[6px] hover:bg-gris"
                  >
                    <ChevronDown
                      aria-hidden="true"
                      className={cn("size-4 transition-transform duration-200", mega === item.id && "rotate-180")}
                      strokeWidth={2.6}
                    />
                  </button>
                </li>
              ))}
              {anchors.map((anchor) => (
                <li key={anchor.id} onPointerEnter={closeSoon}>
                  <AnchorLink
                    href={homeAnchor(anchor.id)}
                    className="font-display text-[1.1875rem] font-extrabold tracking-[-0.015em] transition-colors hover:text-encre-2"
                  >
                    {anchor.label}
                  </AnchorLink>
                </li>
              ))}
            </ul>
          </nav>

          <div className="flex items-center gap-2">
            <AnchorLink href={homeAnchor("contact")} className="pill">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-encre" />
              {t("header.quick")}
            </AnchorLink>
            <LocaleSwitch />
          </div>
        </div>

        {megaItems.map((item) => (
          <MegaPanel key={item.id} id={`mega-${item.id}`} which={item.id} open={mega === item.id} onNavigate={closeMega} />
        ))}
      </div>

      {menuMounted && <MobileMenu open={menuOpen} onClose={closeMenu} top={menuTop} />}
    </div>
  );
}
