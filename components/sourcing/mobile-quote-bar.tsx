"use client";

import { useEffect, useState, type ComponentProps } from "react";
import { Stamp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { QuoteChooserButton } from "@/components/layout/quote-chooser";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { buttonVariants } from "@/components/ui/button";
import { devisHref, type RayonKey } from "@/lib/rayons";
import { whatsappHref } from "@/lib/site";
import { cn } from "@/lib/utils";

type Href = ComponentProps<typeof Link>["href"];

/**
 * Barre fixe de devis (règle A9), en mobile (< 768 px) : 64 px, fond blanc, bordure haute gris 200 ;
 * « Demander un devis » pleine largeur + boutons carrés à droite.
 * - Sourcing et pages rayons : formulaire de /sourcing (rayon pré-sélectionné) + WhatsApp.
 * - Entreprises et pages pôles (session 3) : formulaire de /entreprises (pôle pré-coché) + configurateur + WhatsApp.
 * - Configurateur : « Demander un devis pour ce pack » seul, toujours visible (`alwaysVisible`).
 * - Accueil (session 14) : le bouton ouvre la fenêtre « Vous êtes… » (`chooser`) + WhatsApp.
 * Sinon, elle apparaît après le premier écran (#premier-ecran). Visible, sa hauteur (plus la zone de sécurité du bas) est
 * réservée en bas de page ; la bulle WhatsApp n'est jamais affichée sur ces pages en mobile (`data-quote-bar-page`).
 */
export function MobileQuoteBar({
  rayon,
  quoteHref,
  quoteLabel,
  whatsapp = false,
  configurator = false,
  alwaysVisible = false,
  chooser = false,
}: {
  rayon?: RayonKey;
  quoteHref?: Href;
  quoteLabel?: string;
  /** Bouton carré WhatsApp (nouvel onglet, message pré-rempli). */
  whatsapp?: boolean;
  /** Bouton carré vers le configurateur « Votre logo partout ». */
  configurator?: boolean;
  alwaysVisible?: boolean;
  /** Le bouton ouvre la fenêtre « Vous êtes… » au lieu de mener à un formulaire. */
  chooser?: boolean;
}) {
  const t = useTranslations("common");
  const [scrolledPast, setScrolledPast] = useState(false);
  const visible = alwaysVisible || scrolledPast;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.quoteBarPage = "";
    const hero = document.getElementById("premier-ecran");
    if (alwaysVisible || !hero) {
      return () => {
        delete root.dataset.quoteBarPage;
        delete root.dataset.quoteBar;
      };
    }
    const mq = window.matchMedia("(max-width: 47.99rem)");
    const observer = new IntersectionObserver(([entry]) => {
      // Visible dès que le premier écran est entièrement passé (au-dessus de la fenêtre).
      setScrolledPast(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(hero);
    const sync = () => mq.matches || setScrolledPast(false);
    mq.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      mq.removeEventListener("change", sync);
      delete root.dataset.quoteBarPage;
      delete root.dataset.quoteBar;
    };
  }, [alwaysVisible]);

  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia("(max-width: 47.99rem)");
    const sync = () => {
      if (visible && mq.matches) root.dataset.quoteBar = "";
      else delete root.dataset.quoteBar;
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [visible]);

  const quoteClass = cn(buttonVariants({ variant: "principal" }), "h-12 min-w-0 flex-1");

  return (
    <div
      inert={!visible}
      data-theme="blanc"
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 flex h-[calc(var(--quote-bar-h)+env(safe-area-inset-bottom))] items-center gap-3 border-t border-gris-200 bg-white px-(--gutter) pb-[env(safe-area-inset-bottom)] transition-transform duration-250 ease-(--ease-bsa) md:hidden",
        visible ? "translate-y-0" : "translate-y-full",
      )}
    >
      {chooser ? (
        <QuoteChooserButton className={quoteClass}>
          <span className="truncate">{quoteLabel ?? t("quote")}</span>
        </QuoteChooserButton>
      ) : (
        <Link href={quoteHref ?? devisHref(rayon)} className={quoteClass}>
          <span className="truncate">{quoteLabel ?? t("quote")}</span>
        </Link>
      )}
      {configurator && (
        <Link
          href="/entreprises/votre-logo"
          aria-label={t("tryLogo")}
          className={cn(buttonVariants({ variant: "secondaire", size: "icone" }), "shrink-0")}
        >
          <Stamp aria-hidden="true" className="size-5" strokeWidth={1.75} />
        </Link>
      )}
      {whatsapp && (
        <a
          href={whatsappHref(t("whatsappMessage"))}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t("whatsappLabel")}
          className={cn(buttonVariants({ variant: "secondaire", size: "icone" }), "shrink-0")}
        >
          <WhatsAppIcon className="size-5" />
        </a>
      )}
    </div>
  );
}
