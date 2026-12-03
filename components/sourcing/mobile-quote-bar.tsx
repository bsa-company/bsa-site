"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { buttonVariants } from "@/components/ui/button";
import { devisHref, type RayonKey } from "@/lib/rayons";
import { cn } from "@/lib/utils";

/**
 * Barre fixe de devis (règle A9), en mobile (< 768 px), sur /sourcing et les pages rayons :
 * 64 px, fond blanc, bordure haute gris 200 ; « Demander un devis » pleine largeur + WhatsApp à droite.
 * Elle apparaît après le premier écran (#premier-ecran). Visible, elle masque la bulle WhatsApp flottante
 * (attribut `data-quote-bar` sur <html>) pour éviter tout chevauchement.
 */
export function MobileQuoteBar({
  rayon,
  whatsappHref,
  whatsappExternal,
}: {
  rayon?: RayonKey;
  whatsappHref: string;
  whatsappExternal: boolean;
}) {
  const t = useTranslations("common");
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("premier-ecran");
    const mq = window.matchMedia("(max-width: 47.99rem)");
    const root = document.documentElement;
    root.dataset.quoteBarPage = "";
    if (!hero) return;
    const observer = new IntersectionObserver(([entry]) => {
      // Visible dès que le premier écran est entièrement passé (au-dessus de la fenêtre).
      setVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0);
    });
    observer.observe(hero);
    const sync = () => mq.matches || setVisible(false);
    mq.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      mq.removeEventListener("change", sync);
      delete root.dataset.quoteBarPage;
      delete root.dataset.quoteBar;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (visible && window.matchMedia("(max-width: 47.99rem)").matches) root.dataset.quoteBar = "";
    else delete root.dataset.quoteBar;
  }, [visible]);

  return (
    <div
      inert={!visible}
      data-theme="blanc"
      className={cn(
        "fixed inset-x-0 bottom-0 z-40 flex h-(--quote-bar-h) items-center gap-3 border-t border-gris-200 bg-white px-(--gutter) pb-[env(safe-area-inset-bottom)] transition-transform duration-250 ease-(--ease-bsa) md:hidden",
        visible ? "translate-y-0" : "translate-y-full",
      )}
    >
      <Link href={devisHref(rayon)} className={cn(buttonVariants({ variant: "principal" }), "h-12 flex-1")}>
        {t("quote")}
      </Link>
      <a
        href={whatsappHref}
        {...(whatsappExternal ? { target: "_blank", rel: "noopener noreferrer" } : {})}
        aria-label={t("whatsappLabel")}
        className={cn(buttonVariants({ variant: "secondaire", size: "icone" }), "shrink-0")}
      >
        <WhatsAppIcon className="size-5" />
      </a>
    </div>
  );
}
