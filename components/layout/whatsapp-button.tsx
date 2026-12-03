import { getLocale, getTranslations } from "next-intl/server";
import { getPathname } from "@/i18n/navigation";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { whatsappHref } from "@/lib/site";

/**
 * Bouton WhatsApp flottant, sur tout le site (rond noir, pictogramme blanc).
 * TODO-RAPHY : tant que le numéro n'est pas renseigné dans lib/site.ts, il mène à la section contact.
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
      className="group fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-30 flex size-[3.625rem] items-center justify-center rounded-full bg-encre text-white shadow-flottant ring-1 ring-white/15 transition-transform duration-300 ease-(--ease-carte) hover:-translate-y-0.5 hover:scale-105 lg:bottom-5 lg:right-5"
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
