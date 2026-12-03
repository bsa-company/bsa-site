import { getLocale, getTranslations } from "next-intl/server";
import { getPathname } from "@/i18n/navigation";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { whatsappHref } from "@/lib/site";

/**
 * Bouton WhatsApp flottant, présent sur tout le site.
 * TODO-RAPHY : tant que le numéro n'est pas renseigné dans lib/site.ts,
 * il mène à la section contact de l'accueil.
 */
export async function WhatsAppButton() {
  const t = await getTranslations("common");
  const locale = await getLocale();
  const href = whatsappHref();
  const fallback = `${getPathname({ locale, href: "/" })}#contact`;

  return (
    <a
      href={href ?? fallback}
      {...(href ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      aria-label={t("whatsappLabel")}
      data-theme="nuit"
      className="frame group fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-30 flex size-14 items-center justify-center rounded-full bg-nuit text-white shadow-flottant transition-transform duration-500 ease-(--ease-ressort) [--frame-w:1.5px] hover:-translate-y-1 hover:scale-105 lg:bottom-8 lg:right-8"
    >
      <WhatsAppIcon className="size-6" />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-full mr-3 hidden translate-x-2 whitespace-nowrap rounded-xs bg-nuit px-3 py-1.5 type-small text-white opacity-0 shadow-flottant transition-[opacity,translate] duration-300 group-hover:translate-x-0 group-hover:opacity-100 lg:block"
      >
        {t("whatsapp")}
      </span>
    </a>
  );
}
