import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { GoodiesSection, SimpleHero, entreprisesCrumbs } from "@/components/goodies/blocs";
import { SectionFormulaire } from "@/components/goodies/section-formulaire";
import { FaqSection } from "@/components/home/faq-section";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { getCatalogue, listedObjects } from "@/lib/goodies/catalogue";
import { devisEntreprisesHref } from "@/lib/rayons";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalogueCouleurs");
  const meta = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({ locale, href: "/entreprises/catalogue-a-vos-couleurs", title: t("metaTitle"), description: t("metaDescription"), ogAlt: meta("ogAlt") });
}

/** Catalogue à vos couleurs (cahier des pages, D8) : formulaire de type `catalogue`, résumé si `?from=`. Pas de A7. */
export default async function CatalogueCouleursPage() {
  const t = await getTranslations("catalogueCouleurs");
  const catalogue = await getCatalogue();
  const crumbs = await entreprisesCrumbs({ name: t("crumb"), href: "/entreprises/catalogue-a-vos-couleurs" });
  return (
    <>
      <SimpleHero crumbs={crumbs} eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")}>
        <p className="mt-4 type-lead font-semibold">{t("validated")}</p>
      </SimpleHero>
      <SectionFormulaire
        id="formulaire"
        form={{
          types: ["catalogue"],
          typeInitial: "catalogue",
          confirmationHeading: "h2",
          readsSummary: true,
          publishedRefs: catalogue ? listedObjects(catalogue).map((object) => object.ref) : null,
        }}
      />
      <GoodiesSection id="recevoir" title={t("receiveTitle")}>
        <ul className="grid max-w-3xl gap-3">
          {(t.raw("receive") as string[]).map((item) => (
            <li key={item} className="flex gap-3">
              <span aria-hidden="true" className="mt-[0.7rem] size-1.5 shrink-0 rounded-full bg-noir" />
              <span className="type-lead">{item}</span>
            </li>
          ))}
        </ul>
      </GoodiesSection>
      <FaqSection namespace="catalogueCouleurs.faq" structuredData />
      <MobileQuoteBar quoteHref={devisEntreprisesHref("logo")} configurator whatsapp />
    </>
  );
}
