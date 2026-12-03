import { getLocale, getTranslations } from "next-intl/server";
import { LinkedInIcon, WhatsAppIcon } from "@/components/ui/brand-icons";
import { buttonVariants } from "@/components/ui/button";
import { mailtoHref, phoneDisplay, site, whatsappHref } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * Appel à l'action final. Le devis part par e-mail pré-rempli, sans compte.
 * TODO (session « formulaires de devis + Supabase ») : remplacer les liens mailto par les formulaires.
 */
export async function ContactSection() {
  const t = await getTranslations();
  const locale = await getLocale();
  const whatsapp = whatsappHref();

  return (
    <section
      id="contact"
      data-theme="brume"
      aria-labelledby="contact-titre"
      className="section-y scroll-mt-(--header-h)"
    >
      <div className="container-bsa">
        <div className="frame grid gap-12 p-6 sm:p-10 lg:grid-cols-12 lg:gap-8 lg:p-16">
          <div className="lg:col-span-7">
            <h2 id="contact-titre" className="stencil type-display-l">
              {t("contact.title")}
            </h2>
            <p className="mt-6 max-w-xl type-lead text-fg-muted">{t("contact.lead")}</p>

            <div className="mt-10 flex flex-wrap gap-3">
              <a
                href={mailtoHref(t("common.quoteSubjectSourcing"))}
                className={cn(buttonVariants({ variant: "solid", size: "lg" }), "bg-indigo-vif")}
              >
                {t("contact.quoteSourcing")}
              </a>
              <a
                href={mailtoHref(t("common.quoteSubjectEntreprises"))}
                className={cn(buttonVariants({ variant: "solid", size: "lg" }), "bg-orchidee-encre")}
              >
                {t("contact.quoteEntreprises")}
              </a>
            </div>
          </div>

          <address className="grid content-start gap-6 not-italic lg:col-span-4 lg:col-start-9">
            <div>
              <p className="type-small text-fg-muted">{t("common.phone")}</p>
              <a href={site.phone.href} className="mt-1 block w-fit font-display type-display-s link-trace">
                {phoneDisplay(locale)}
              </a>
              <p className="mt-1 type-small text-fg-muted">{t("common.hours")}</p>
            </div>
            <div>
              <p className="type-small text-fg-muted">{t("common.email")}</p>
              <a href={`mailto:${site.email}`} className="mt-1 block w-fit type-lead link-trace">
                {site.email}
              </a>
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-3 border-t border-line pt-6 type-small">
              {whatsapp && (
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 link-trace">
                  <WhatsAppIcon className="size-4" />
                  {t("common.whatsapp")}
                </a>
              )}
              <a
                href={site.linkedin}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 link-trace"
              >
                <LinkedInIcon className="size-4" />
                {t("common.linkedinLabel")}
              </a>
            </div>
          </address>
        </div>
      </div>
    </section>
  );
}
