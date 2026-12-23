"use client";

import dynamic from "next/dynamic";
import NextLink from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronDown, Menu, Phone, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { Logo } from "@/components/layout/logo";
import { MegaPanel } from "@/components/layout/mega-menu";
import { QuoteChooserButton } from "@/components/layout/quote-chooser";
import { SelectionCounter } from "@/components/goodies/selection-counter";
import { UniverseSwitch } from "@/components/layout/universe-switch";
import { useFocusTrap } from "@/components/layout/use-focus-trap";
import { useHomeAnchor } from "@/components/layout/use-home-anchor";
import { useLenis } from "@/components/motion/smooth-scroll";
import { buttonVariants } from "@/components/ui/button";
import { ESPACE_CLIENT_URL } from "@/lib/goodies/config";
import { isGoodiesPath } from "@/lib/goodies/menu";
import { devisEntreprisesHref, devisHref, poleBySlug, rayonBySlug } from "@/lib/rayons";
import { phoneDisplay, site } from "@/lib/site";
import { universeOf } from "@/lib/universe";
import { cn } from "@/lib/utils";

/* Menu mobile chargé à la demande (et Motion avec lui) : rien dans le JavaScript initial. */
const loadMobileMenu = () => import("@/components/layout/mobile-menu");
const MobileMenu = dynamic(() => loadMobileMenu().then((module) => module.MobileMenu), { ssr: false });

type MegaId = "sourcing" | "entreprises";

/** A7 : ouverture au survol après 120 ms, fermeture 200 ms après la sortie de la souris. */
const OPEN_DELAY = 120;
const CLOSE_DELAY = 200;
/** A7 : au-delà de 120 px de défilement vers le bas, l'en-tête se condense. */
const CONDENSE_AFTER = 120;

/** Pages dont le bouton « Demander un devis » ouvre la fenêtre « Vous êtes… » (session 14). */
const QUOTE_CHOOSER_PATHS = ["/", "/mentions-legales", "/confidentialite"];

const navItemClass =
  "inline-flex h-11 items-center gap-1.5 font-display text-[1.0625rem] font-bold decoration-2 underline-offset-[10px] transition-colors duration-200 hover:text-gris-600";

/**
 * En-tête (règle A7) : barre d'annonce 36 px, en-tête 72 px (60 px en mobile), 2e ligne de menu 52 px.
 * Tout le bloc est fixe ; un espaceur de même hauteur réserve sa place (aucun saut de page).
 * Au défilement vers le bas (> 120 px) : barre d'annonce et 2e ligne masquées (250 ms), en-tête à 64 px,
 * fond translucide flouté et bordure basse. Au défilement vers le haut : tout réapparaît.
 */
export function SiteHeader({ announcement }: { announcement: ReactNode }) {
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const params = useParams<{ rayon?: string; pole?: string }>();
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

  /* Lien « Demander un devis » : le formulaire de l'univers en cours (Sourcing : rayon pré-sélectionné sur une page
     rayon ; Entreprises : pôle pré-coché sur une page pôle ; partie goodies, session 12 : « Goodies et objets
     publicitaires » coché, /entreprises?pole=logo#devis) ; accueil et pages légales (session 14) : la fenêtre
     « Vous êtes… » ; ailleurs (page introuvable), le bloc contact de l'accueil. */
  const currentRayon = params.rayon ? rayonBySlug(locale, params.rayon) : undefined;
  const currentPole = params.pole ? poleBySlug(locale, params.pole) : undefined;
  const quotePole = isGoodiesPath(pathname, currentPole?.key) ? "logo" : currentPole?.key;
  const quoteLink = (className: string, children: ReactNode) =>
    universe === "sourcing" ? (
      <Link href={devisHref(currentRayon?.key)} onClick={closeMenu} className={className}>
        {children}
      </Link>
    ) : universe === "entreprises" ? (
      <Link href={devisEntreprisesHref(quotePole)} onClick={closeMenu} className={className}>
        {children}
      </Link>
    ) : QUOTE_CHOOSER_PATHS.includes(pathname) ? (
      <QuoteChooserButton onOpen={closeMenu} className={className}>
        {children}
      </QuoteChooserButton>
    ) : (
      <AnchorLink href={homeAnchor("contact")} onClick={closeMenu} className={className}>
        {children}
      </AnchorLink>
    );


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

  /* ---------- Méga-menus (desktop) : survol temporisé, clic, Entrée, Échap ---------- */
  const [mega, setMega] = useState<MegaId | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const navRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Partial<Record<MegaId, HTMLButtonElement | null>>>({});
  const closeMega = useCallback(() => setMega(null), []);

  const openSoon = (id: MegaId) => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMega(id), OPEN_DELAY);
  };
  const closeSoon = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMega(null), CLOSE_DELAY);
  };
  const toggleMega = (id: MegaId) => {
    window.clearTimeout(timer.current);
    setMega((current) => (current === id ? null : id));
  };

  useEffect(() => {
    if (!mega) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const button = buttonRefs.current[mega];
      setMega(null);
      // Rend le focus au bouton s'il était dans le panneau.
      if (button && navRef.current?.contains(document.activeElement)) button.focus();
    };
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

  /* ---------- Condensation au défilement ---------- */
  const [condensed, setCondensed] = useState(false);
  const frozen = menuOpen || mega !== null;

  useEffect(() => {
    if (frozen) return;
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      if (y <= CONDENSE_AFTER) setCondensed(false);
      else if (y > lastY + 2) setCondensed(true);
      else if (y < lastY - 2) setCondensed(false);
      lastY = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [frozen]);

  const megaItems: { id: MegaId; label: string }[] = [
    { id: "sourcing", label: t("common.sourcing") },
    { id: "entreprises", label: t("common.entreprises") },
  ];
  const anchors = [
    { id: "etapes", label: t("header.how") },
    { id: "groupe", label: t("header.group") },
    { id: "faq", label: t("header.faq") },
    { id: "contact", label: t("header.contact") },
  ];

  return (
    <div ref={rootRef}>
      {/* Réserve la hauteur de l'en-tête déplié : le bloc fixe ne décale jamais la page. */}
      <div aria-hidden="true" className="h-(--header-total)" />

      <div className="fixed inset-x-0 top-0 z-50" data-condensed={condensed || undefined}>
        {/* ---------- Barre d'annonce (36 px) ---------- */}
        <div
          inert={condensed}
          className={cn(
            "overflow-hidden transition-[height] duration-250 ease-(--ease-bsa)",
            condensed ? "h-0" : "h-(--announce-h)",
          )}
        >
          {announcement}
        </div>

        {/* ---------- En-tête : 60 px (mobile), 72 px, puis 64 px condensé ---------- */}
        <header
          ref={headerRef}
          data-theme="clair"
          className={cn(
            "border-b border-gris-200 transition-[height,background-color] duration-250 ease-(--ease-bsa)",
            condensed
              ? "h-(--header-condensed-h) bg-[rgb(250_250_248/0.85)] backdrop-blur-[12px]"
              : "h-(--header-h) bg-blanc-casse",
          )}
        >
          <div className="container-bsa flex h-full items-center gap-2 md:gap-3 lg:gap-6">
            <button
              type="button"
              onClick={toggleMenu}
              onPointerEnter={() => void loadMobileMenu()}
              onTouchStart={() => void loadMobileMenu()}
              onFocus={() => void loadMobileMenu()}
              aria-expanded={menuOpen}
              aria-controls="menu-mobile"
              aria-label={menuOpen ? t("header.closeMenu") : t("header.openMenu")}
              className="-ml-2.5 flex size-11 items-center justify-center rounded-field text-noir lg:hidden"
            >
              {menuOpen ? <X className="size-6" aria-hidden="true" /> : <Menu className="size-6" aria-hidden="true" />}
            </button>

            <Link href="/" onClick={closeMenu} aria-label={t("common.homeLink")} className="flex min-h-11 shrink-0 items-center rounded-field">
              <Logo priority alt="" className="h-[34px] md:h-10" />
            </Link>

            <UniverseSwitch current={universe} onNavigate={closeMenu} className="hidden flex-1 lg:block lg:max-w-[38rem]" />

            <div className="ml-auto flex items-center gap-3">
              {/* Session 12 (A6, C0) : « Ma sélection ({n}) » puis « Espace client », juste avant le numéro, même style. */}
              <SelectionCounter className={cn(buttonVariants({ variant: "secondaire" }), "hidden lg:inline-flex")} />
              {ESPACE_CLIENT_URL && (
                <a
                  href={`${ESPACE_CLIENT_URL}/connexion`}
                  className={cn(buttonVariants({ variant: "secondaire" }), "hidden lg:inline-flex")}
                >
                  {t("header.clientArea")}
                </a>
              )}
              <a
                href={site.phone.href}
                aria-label={`${t("common.call")} : ${phoneDisplay(locale)}`}
                className={cn(buttonVariants({ variant: "secondaire", size: "icone" }), "hidden lg:inline-flex xl:w-auto xl:px-[22px]")}
              >
                <Phone aria-hidden="true" />
                <span className="hidden xl:inline">{phoneDisplay(locale)}</span>
              </a>
              {quoteLink(
                cn(buttonVariants({ variant: "principal", size: "compact" }), "lg:h-12 lg:px-[22px]"),
                <>
                  <span className="md:hidden">{t("header.quoteShort")}</span>
                  <span className="hidden md:inline">{t("common.quote")}</span>
                </>,
              )}
            </div>
          </div>
        </header>

        {/* ---------- 2e ligne de menu (desktop, 52 px). `overflow-hidden` ne rogne pas les panneaux :
            leur bloc conteneur est le bloc fixe, pas cette ligne. ---------- */}
        <div
          ref={navRef}
          inert={condensed}
          data-theme="clair"
          className={cn(
            "hidden overflow-hidden border-gris-200 bg-blanc-casse transition-[height] duration-250 ease-(--ease-bsa) lg:block",
            condensed ? "h-0" : "h-(--subnav-h) border-b",
          )}
        >
          <div className="container-bsa flex h-(--subnav-h) items-center justify-between gap-6">
            <nav aria-label={t("header.nav")} className="h-full">
              <ul className="flex h-full items-center gap-7 xl:gap-8">
                {megaItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex h-full items-center"
                    onPointerEnter={(event) => event.pointerType === "mouse" && openSoon(item.id)}
                    onPointerLeave={(event) => event.pointerType === "mouse" && closeSoon()}
                    onBlur={(event) => {
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                        setMega((current) => (current === item.id ? null : current));
                      }
                    }}
                  >
                    <button
                      ref={(node) => {
                        buttonRefs.current[item.id] = node;
                      }}
                      type="button"
                      aria-expanded={mega === item.id}
                      aria-controls={`mega-${item.id}`}
                      onClick={() => toggleMega(item.id)}
                      className={cn(navItemClass, universe === item.id && "underline")}
                    >
                      {item.label}
                      <ChevronDown
                        aria-hidden="true"
                        className={cn("size-4 transition-transform duration-200", mega === item.id && "rotate-180")}
                        strokeWidth={2.4}
                      />
                    </button>
                    <MegaPanel id={`mega-${item.id}`} which={item.id} open={mega === item.id} onNavigate={closeMega} />
                  </li>
                ))}
                {anchors.map((anchor) => (
                  <li key={anchor.id} className="flex h-full items-center">
                    <AnchorLink href={homeAnchor(anchor.id)} className={navItemClass}>
                      {anchor.label}
                    </AnchorLink>
                  </li>
                ))}
              </ul>
            </nav>

            <LocaleSwitch />
          </div>
        </div>
      </div>

      {menuMounted && (
        <MobileMenu
          open={menuOpen}
          onClose={closeMenu}
          top={menuTop}
          universe={universe}
          quote={quoteLink(cn(buttonVariants({ variant: "principal" }), "w-full"), t("common.quote"))}
        />
      )}
    </div>
  );
}
