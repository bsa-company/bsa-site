import { Phone } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { buttonVariants } from "@/components/ui/button";
import { mailtoHref, phoneDisplay, site, whatsappHref } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * Appel à l'action final : grand bloc sombre arrondi.
 * Le devis part par e-mail pré-rempli, sans compte.
 * TODO (session « formulaires de devis + Supabase ») : remplacer les liens mailto par les formulaires.
 */
export async function FinalCta() {
  const t = await getTranslations();
  const locale = await getLocale();
  const whatsapp = whatsappHref();

  return (
    <section id="contact" data-theme="clair" aria-labelledby="contact-titre" className="pb-(--section-y) scroll-mt-(--sticky-h)">
      <div className="container-bsa">
        <div
          data-theme="sombre"
          className="flex flex-col items-center rounded-3xl px-6 py-14 text-center sm:px-10 md:py-16"
        >
          <p className="eyebrow">{t("cta.eyebrow")}</p>
          <h2 id="contact-titre" className="title-xl mt-4 max-w-[18ch] text-[clamp(2rem,1.3rem+2.6vw,3.25rem)]">
            {t("cta.title")}
          </h2>
          <p className="mt-4 max-w-[34rem] type-lead text-white/70">{t("cta.lead")}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <a href={mailtoHref(t("common.quoteSubject"))} className={buttonVariants({ variant: "blanc" })}>
              {t("common.quote")}
            </a>
            <a href={site.phone.href} className={buttonVariants({ variant: "contourBlanc" })}>
              <Phone aria-hidden="true" />
              {t("common.callNumber", { phone: phoneDisplay(locale) })}
            </a>
            {whatsapp && (
              <a
                href={whatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants({ variant: "contourBlanc" }))}
              >
                <WhatsAppIcon className="size-4" />
                {t("common.whatsappLabel")}
              </a>
            )}
          </div>
          <p className="mt-6 type-small text-white/60">
            <a href={`mailto:${site.email}`} className="underline-offset-4 hover:text-white hover:underline">
              {site.email}
            </a>
            <span aria-hidden="true"> · </span>
            {t("common.hours")}
          </p>
        </div>
      </div>
    </section>
  );
}
