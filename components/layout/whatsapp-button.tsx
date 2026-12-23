"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "@/i18n/navigation";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { whatsappHref } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Boutons, liens et champs que la bulle ne doit jamais recouvrir (l'en-tête passe devant elle). */
const TARGETS = ["main", "footer"].flatMap((root) => ["a", "button", "input", "select", "textarea"].map((tag) => `${root} ${tag}`)).join(",");
/** Écart minimal entre la bulle et un bouton ou un lien. */
const MARGIN = 8;

/**
 * Bouton WhatsApp flottant, sur tout le site (rond noir, pictogramme blanc). Ouvre WhatsApp dans un nouvel onglet, avec
 * un message pré-rempli (`common.whatsappMessage`). Dès 768 px : toujours visible.
 * Sous 768 px (session 14), masqué en fondu de 200 ms : sur les pages qui ont la barre du bas (WhatsApp y est déjà),
 * tant que le premier écran (`#premier-ecran`) est visible, et quand il recouvrirait un bouton ou un lien.
 */
export function WhatsAppButton() {
  const t = useTranslations("common");
  const pathname = usePathname();
  const ref = useRef<HTMLAnchorElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 47.99rem)");
    let frame = 0;
    const update = () => {
      frame = 0;
      const bubble = ref.current?.getBoundingClientRect();
      if (!bubble || !mq.matches || "quoteBarPage" in document.documentElement.dataset) return setVisible(false);
      const hero = document.getElementById("premier-ecran");
      if (hero ? hero.getBoundingClientRect().bottom > 0 : window.scrollY < window.innerHeight) return setVisible(false);
      const covers = Array.from(document.querySelectorAll(TARGETS)).some((element) => {
        const box = element.getBoundingClientRect();
        return (
          box.width > 0 &&
          box.left < bubble.right + MARGIN &&
          box.right > bubble.left - MARGIN &&
          box.top < bubble.bottom + MARGIN &&
          box.bottom > bubble.top - MARGIN
        );
      });
      setVisible(!covers);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [pathname]);

  return (
    <a
      ref={ref}
      href={whatsappHref(t("whatsappMessage"))}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("whatsappLabel")}
      className={cn(
        "fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-30 flex size-14 items-center justify-center rounded-full bg-noir text-white ring-1 ring-white/15 transition-[transform,opacity,visibility] duration-200 ease-(--ease-bsa) hover:-translate-y-0.5 lg:bottom-6 lg:right-6",
        !visible && "max-md:invisible max-md:opacity-0",
      )}
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
