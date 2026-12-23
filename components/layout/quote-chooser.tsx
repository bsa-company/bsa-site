"use client";

import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { ArrowRight, Building2, Store, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { useFocusTrap } from "@/components/layout/use-focus-trap";
import { useLenis } from "@/components/motion/smooth-scroll";
import { devisEntreprisesHref, devisHref } from "@/lib/rayons";

/* Petit magasin global (comme Lenis) : les boutons sont dans l'en-tête, la page et la barre du bas, la fenêtre dans le layout. */
let isOpen = false;
const listeners = new Set<() => void>();

function setOpen(next: boolean) {
  if (isOpen === next) return;
  isOpen = next;
  listeners.forEach((listener) => listener());
}
const close = () => setOpen(false);

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Bouton « Demander un devis » qui ouvre la fenêtre « Vous êtes… » (accueil et pages légales). */
export function QuoteChooserButton({
  className,
  onOpen,
  children,
}: {
  className?: string;
  /** Appelé à l'ouverture (ex. fermer le menu mobile). */
  onOpen?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      className={className}
      onClick={(event) => {
        // Safari ne donne pas le focus à un bouton touché ou cliqué : sans cela, le focus ne lui reviendrait pas.
        event.currentTarget.focus({ preventScroll: true });
        onOpen?.();
        setOpen(true);
      }}
    >
      {children}
    </button>
  );
}

/**
 * Fenêtre « Vous êtes… » (session 14) : un magasin ou une enseigne → formulaire de /sourcing ; une entreprise →
 * formulaire de /entreprises. Centrée (720 px au plus) dès 768 px, panneau qui monte du bas en dessous.
 * Une seule fois dans le layout, après l'en-tête (son arrêt du défilement passe après celui du menu mobile).
 */
export function QuoteChooser() {
  const open = useSyncExternalStore(
    subscribe,
    () => isOpen,
    () => false,
  );
  const t = useTranslations("quoteChooser");
  const pathname = usePathname();
  const lenis = useLenis();
  const panelRef = useRef<HTMLDivElement>(null);
  const firstCardRef = useRef<HTMLAnchorElement>(null);

  useFocusTrap({ active: open, containerRef: panelRef, initialFocusRef: firstCardRef, onEscape: close });

  // Page changée sans passer par une carte (bouton « Précédent ») : la fenêtre se ferme.
  useEffect(() => close, [pathname]);

  // La page derrière ne défile plus ; la place de la barre de défilement est gardée (aucun décalage).
  useEffect(() => {
    if (!open) return;
    const root = document.documentElement;
    const gutter = window.innerWidth > root.clientWidth;
    lenis?.stop();
    root.style.overflow = "hidden";
    if (gutter) root.style.scrollbarGutter = "stable";
    return () => {
      root.style.overflow = "";
      root.style.scrollbarGutter = "";
      lenis?.start();
    };
  }, [open, lenis]);

  if (!open) return null;

  const cards = [
    { key: "store" as const, href: devisHref(), Icon: Store, ref: firstCardRef },
    { key: "company" as const, href: devisEntreprisesHref(), Icon: Building2, ref: undefined },
  ];

  return (
    <div data-lenis-prevent className="fixed inset-0 z-[70] flex items-end md:items-center md:justify-center md:p-8">
      <div
        aria-hidden="true"
        onClick={close}
        className="absolute inset-0 touch-none bg-[rgb(10_10_10/0.6)] motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-200"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quote-chooser-titre"
        data-theme="blanc"
        className="relative max-h-full w-full overflow-y-auto overscroll-contain rounded-t-card p-6 pb-[calc(24px+env(safe-area-inset-bottom))] ease-(--ease-bsa) motion-safe:animate-in motion-safe:slide-in-from-bottom motion-safe:duration-200 md:max-w-[720px] md:rounded-card md:p-8 md:motion-safe:fade-in-0 md:motion-safe:slide-in-from-bottom-2"
      >
        <h2 id="quote-chooser-titre" className="type-h2 pr-12">
          {t("title")}
        </h2>
        <button
          type="button"
          onClick={close}
          aria-label={t("close")}
          className="absolute right-3 top-3 flex size-11 items-center justify-center rounded-field text-noir md:right-5 md:top-5"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
        <ul className="mt-6 grid gap-3 md:grid-cols-2 md:gap-4">
          {cards.map(({ key, href, Icon, ref }) => (
            <li key={key}>
              <Link
                ref={ref}
                href={href}
                onClick={close}
                className="flex h-full min-h-[120px] items-center gap-4 rounded-card border border-gris-200 bg-white p-6 text-noir transition-[border-color] duration-200 ease-(--ease-bsa) hover:border-noir"
              >
                <Icon aria-hidden="true" className="size-6 shrink-0" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[1.25rem] font-semibold leading-6">{t(`${key}.title`)}</span>
                  <span className="mt-1 block text-[0.9375rem] leading-[1.375rem] text-gris-600">{t(`${key}.text`)}</span>
                </span>
                <ArrowRight aria-hidden="true" className="arrow-slide size-5 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
