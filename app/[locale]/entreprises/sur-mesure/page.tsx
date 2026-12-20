import type { Metadata } from "next";
import { Phone } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { OrderSteps, PhotoHero, PriceBlock, entreprisesCrumbs } from "@/components/goodies/blocs";
import { SectionFormulaire } from "@/components/goodies/section-formulaire";
import { FaqSection } from "@/components/home/faq-section";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { SectionHead } from "@/components/ui/section-head";
import { getCatalogue } from "@/lib/goodies/catalogue";
import { devisEntreprisesHref } from "@/lib/rayons";
import { pageMetadata } from "@/lib/seo";
import { phoneDisplay, site } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("surMesure");
  const meta = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({ locale, href: "/entreprises/sur-mesure", title: t("metaTitle"), description: t("metaDescription"), ogAlt: meta("ogAlt") });
}

/** Sur mesure (cahier des pages, D5). */
export default async function SurMesurePage() {
  const t = await getTranslations("surMesure");
  const tc = await getTranslations("goodiesCommun");
  const locale = await getLocale();
  const catalogue = await getCatalogue();
  const crumbs = await entreprisesCrumbs({ name: t("crumb"), href: "/entreprises/sur-mesure" });
  const cards = t.raw("choose.items") as { title: string; text: string }[];
  const send = t.raw("send.items") as string[];

  return (
    <>
      <PhotoHero
        crumbs={crumbs}
        eyebrow={t("eyebrow")}
        title={t("title")}
        lead={t("lead")}
        primary={{ label: t("cta"), href: "#demande" }}
        secondary={{ label: tc("buttons.viewCatalogue"), href: "/entreprises/catalogue" }}
      />
      <section data-theme="gris" aria-labelledby="choix-titre" className="section-y">
        <div className="container-bsa">
          <SectionHead id="choix-titre" title={t("choose.title")} />
          <ul data-reveal className="mt-(--head-gap) grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => (
              <li key={card.title} className="flex flex-col rounded-card border border-gris-200 bg-white p-7">
                <h3 className="type-h3">{card.title}</h3>
                <p className="mt-2 type-small text-gris-600">{card.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section data-theme="clair" aria-labelledby="envoi-titre" className="section-y">
        <div className="container-bsa">
          <SectionHead id="envoi-titre" title={t("send.title")} />
          <ul data-reveal className="mt-(--head-gap) grid max-w-3xl gap-3">
            {send.map((item) => (
              <li key={item} className="flex gap-3">
                <span aria-hidden="true" className="mt-[0.7rem] size-1.5 shrink-0 rounded-full bg-noir" />
                <span className="type-lead">{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <OrderSteps flushTop />
      <PriceBlock catalogue={catalogue} sansTableau flushTop />
      <SectionFormulaire
        id="demande"
        eyebrow={t("form.eyebrow")}
        title={t("form.title")}
        lead={t("form.lead")}
        extra={
          <p className="mt-8 flex items-start gap-2 type-small text-gris-600">
            <Phone aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              {t.rich("form.phone", {
                phone: phoneDisplay(locale),
                tel: (chunks) => (
                  <a href={site.phone.href} className="-my-[13px] inline-block py-[13px] font-semibold text-noir underline underline-offset-4">
                    {chunks}
                  </a>
                ),
              })}
            </span>
          </p>
        }
        form={{ types: ["objet_sur_mesure"], typeInitial: "objet_sur_mesure" }}
      />
      <FaqSection namespace="surMesure.faq" structuredData />
      <MobileQuoteBar quoteHref={devisEntreprisesHref("logo")} configurator whatsapp />
    </>
  );
}
