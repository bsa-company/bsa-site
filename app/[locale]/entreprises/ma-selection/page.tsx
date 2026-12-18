import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { SimpleHero, entreprisesCrumbs } from "@/components/goodies/blocs";
import { MaSelection } from "@/components/goodies/ma-selection";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { ScopedIntl } from "@/components/ui/scoped-intl";
import { getCatalogue, listedObjects } from "@/lib/goodies/catalogue";
import { devisEntreprisesHref } from "@/lib/rayons";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("selection");
  const meta = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({
    locale,
    href: "/entreprises/ma-selection",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ogAlt: meta("ogAlt"),
    noindexFollow: true,
  });
}

/** Ma sélection (cahier des pages, D4) : `noindex, follow`, absente du sitemap ; liste rendue dans le navigateur. */
export default async function MaSelectionPage() {
  const t = await getTranslations("selection");
  const catalogue = await getCatalogue();
  const crumbs = await entreprisesCrumbs({ name: t("crumb"), href: "/entreprises/ma-selection" });
  return (
    <>
      <SimpleHero crumbs={crumbs} eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <section data-theme="clair" aria-label={t("title")} className="pb-(--section-y)">
        <div className="container-bsa max-w-[64rem]">
          <ScopedIntl namespaces={["selection"]}>
            <MaSelection publishedRefs={catalogue ? listedObjects(catalogue).map((object) => object.ref) : null} />
          </ScopedIntl>
        </div>
      </section>
      <MobileQuoteBar quoteHref={devisEntreprisesHref("logo")} configurator whatsapp />
    </>
  );
}
