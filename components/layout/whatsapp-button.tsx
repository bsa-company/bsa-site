import { getTranslations } from "next-intl/server";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { whatsappHref } from "@/lib/site";

/**
 * Bouton WhatsApp flottant, sur tout le site (rond noir, pictogramme blanc).
 * Masqué quand la barre fixe de devis (mobile, Sourcing) est visible : `html[data-quote-bar]` (règle A9).
 * Ouvre WhatsApp dans un nouvel onglet, avec un message pré-rempli (`common.whatsappMessage`).
 */
export async function WhatsAppButton() {
  const t = await getTranslations("common");

  return (
    <a
      href={whatsappHref(t("whatsappMessage"))}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={t("whatsappLabel")}
      className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-30 flex size-14 items-center justify-center rounded-full bg-noir text-white ring-1 ring-white/15 transition-[transform,opacity] duration-200 ease-(--ease-bsa) hover:-translate-y-0.5 lg:bottom-6 lg:right-6 [html[data-quote-bar]_&]:pointer-events-none [html[data-quote-bar]_&]:opacity-0"
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
