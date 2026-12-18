import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { GoodiesCta, SimpleHero } from "@/components/goodies/blocs";
import { guideCrumbs, longDate, publishedGuides } from "@/components/goodies/page-guide";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { GUIDES_UPDATED } from "@/lib/goodies/config";
import { devisEntreprisesHref } from "@/lib/rayons";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("guides.index");
  const meta = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({ locale, href: "/guides", title: t("metaTitle"), description: t("metaDescription"), ogAlt: meta("ogAlt") });
}

/** Index des guides (cahier des pages, D10). */
export default async function GuidesPage() {
  const t = await getTranslations("guides");
  const locale = (await getLocale()) as Locale;
  const crumbs = await guideCrumbs();
  const guides = await Promise.all(
    publishedGuides().map(async (guide) => {
      const tg = await getTranslations(`guides.${guide.key}`);
      return { ...guide, title: tg("title"), lead: tg("lead") };
    }),
  );
  return (
    <>
      <SimpleHero crumbs={crumbs} eyebrow={t("eyebrow")} title={t("index.title")} lead={t("index.lead")} />
      <section data-theme="clair" aria-label={t("index.title")} className="pb-(--section-y)">
        <div className="container-bsa">
          <ul className="grid max-w-[48rem] gap-10 border-t border-gris-200 pt-10">
            {guides.map((guide) => (
              <li key={guide.key}>
                <h2 className="type-h3">
                  <Link href={guide.href} className="hover:text-gris-600 underline-offset-4 hover:underline">
                    {guide.title}
                  </Link>
                </h2>
                <p className="mt-2 text-gris-600">{guide.lead}</p>
                <p className="mt-2 type-small text-gris-600">{longDate(GUIDES_UPDATED[guide.key], locale)}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <GoodiesCta />
      <MobileQuoteBar quoteHref={devisEntreprisesHref("logo")} configurator whatsapp />
    </>
  );
}
