import { Phone, Truck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { buttonVariants } from "@/components/ui/button";
import { Media } from "@/components/visuals/media";
import { getMedia } from "@/lib/media";
import { devisEntreprisesHref, devisHref } from "@/lib/rayons";
import { mailtoHref, phoneDisplay, site, whatsappHref } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Photo de fond du bloc (docs/images-a-generer.md, `cta-camion`). */
const CTA_IMAGE = "/images/commun/camion-gros-plan.webp";

/**
 * Appel à l'action final : bloc noir arrondi (16 px), photo du camion BSA en fond sous un voile noir à 75 %.
 * - Accueil (`cta`) : le devis part par e-mail pré-rempli.
 * - Sourcing (`sourcingPage.cta`) et Entreprises (`entreprisesPage.cta`) : le bouton mène au formulaire de devis
 *   de la page.
 * TODO (session « formulaires de devis + Supabase ») : remplacer les liens mailto restants.
 */
export async function FinalCta({
  namespace = "cta",
}: {
  namespace?: "cta" | "sourcingPage.cta" | "entreprisesPage.cta";
}) {
  const t = await getTranslations();
  const locale = await getLocale();
  const whatsapp = whatsappHref(t("common.whatsappMessage"));
  const quoteHref =
    namespace === "sourcingPage.cta" ? devisHref() : namespace === "entreprisesPage.cta" ? devisEntreprisesHref() : null;
  const source = await getMedia(CTA_IMAGE);

  return (
    <section id="contact" data-theme="clair" aria-labelledby="contact-titre" className="pb-(--section-y)">
      <div className="container-bsa">
        <div
          data-theme="sombre"
          data-reveal
          className="relative isolate flex flex-col items-center overflow-hidden rounded-card px-5 py-16 text-center md:px-16 md:py-20"
        >
          <Media
            slot="cta-camion"
            source={source}
            icon={Truck}
            tone="sombre"
            alt={t("images.camion")}
            sizes="(min-width: 80rem) 1280px, calc(100vw - 40px)"
            veil="plein"
            className={cn("-z-10 bg-noir", !source && "[&>span]:hidden")}
            imageClassName="object-[30%_50%]"
          />
          <p className="eyebrow">{t(`${namespace}.eyebrow`)}</p>
          <h2 id="contact-titre" className="type-h2 mt-4 max-w-[20ch]">
            {t(`${namespace}.title`)}
          </h2>
          <p className="mx-auto mt-4 type-lead text-gris-400">{t(`${namespace}.lead`)}</p>
          <div className="mt-8 flex w-full flex-col justify-center gap-3 md:w-auto md:flex-row md:flex-wrap">
            {quoteHref ? (
              <Link href={quoteHref} className={buttonVariants({ variant: "principalSombre" })}>
                {t("common.quote")}
              </Link>
            ) : (
              <a href={mailtoHref(t("common.quoteSubject"))} className={buttonVariants({ variant: "principalSombre" })}>
                {t("common.quote")}
              </a>
            )}
            <a href={site.phone.href} className={buttonVariants({ variant: "secondaireSombre" })}>
              <Phone aria-hidden="true" />
              {t("common.callNumber", { phone: phoneDisplay(locale) })}
            </a>
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({ variant: "secondaireSombre" })}
            >
              <WhatsAppIcon className="size-4" />
              {t("common.whatsappLabel")}
            </a>
          </div>
          <p className="mx-auto mt-6 type-small text-gris-400">
            <a href={`mailto:${site.email}`} className="-my-[13px] inline-block py-[13px] underline-offset-4 hover:text-white hover:underline">
              {site.email}
            </a>
            <span aria-hidden="true"> · </span>
            <a
              href={site.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("common.linkedinLabel")}
              className="-my-[13px] inline-block py-[13px] underline-offset-4 hover:text-white hover:underline"
            >
              {t("common.linkedin")}
            </a>
            <span aria-hidden="true"> · </span>
            {t("common.hours")}
          </p>
        </div>
      </div>
    </section>
  );
}
