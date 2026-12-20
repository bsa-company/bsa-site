import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import {
  AbsentLine,
  CardGrid,
  FALLBACK_OBJECTS,
  FallbackCard,
  GoodiesCta,
  ObjectCard,
  PriceBlock,
  SimpleHero,
  entreprisesCrumbs,
  linkUnderline,
} from "@/components/goodies/blocs";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { getCatalogue, hasPrices, listedFamilies, listedObjects } from "@/lib/goodies/catalogue";
import { familyName, objectName } from "@/lib/goodies/format";
import { devisEntreprisesHref } from "@/lib/rayons";
import { absoluteUrl, jsonLd, pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("catalogue");
  const meta = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({
    locale,
    href: "/entreprises/catalogue",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ogAlt: meta("ogAlt"),
  });
}

/**
 * Catalogue (cahier des pages, D1) : une section par famille avec toutes ses cartes objet. Mode secours (pas de
 * catalogue, phase 1) : les 8 objets du configurateur, sans ItemList.
 */
export default async function CataloguePage() {
  const t = await getTranslations("catalogue");
  const tc = await getTranslations("goodiesCommun");
  const locale = (await getLocale()) as Locale;
  const catalogue = await getCatalogue();
  const objects = catalogue ? listedObjects(catalogue) : [];
  const families = catalogue ? listedFamilies(catalogue) : [];
  const crumbs = await entreprisesCrumbs({ name: tc("crumbs.catalogue"), href: "/entreprises/catalogue" });

  return (
    <>
      <SimpleHero
        crumbs={crumbs}
        eyebrow={t("eyebrow")}
        title={t("title")}
        lead={catalogue && hasPrices(objects) ? t("leadPrice") : t("leadNoPrice")}
        primary={{ label: tc("buttons.catalogueCouleurs"), href: "/entreprises/catalogue-a-vos-couleurs" }}
        secondary={{ label: tc("buttons.tryLogo"), href: "/entreprises/votre-logo" }}
      />

      <section data-theme="clair" aria-label={t("title")} className="pb-(--section-y)">
        <div className="container-bsa">
          {catalogue ? (
            <>
              <nav aria-label={t("familiesLabel")}>
                <ul className="flex flex-wrap gap-x-6">
                  {families.map((family) => (
                    <li key={family.slug}>
                      <Link href={{ pathname: "/entreprises/catalogue/[famille]", params: { famille: family.slug } }} className={linkUnderline}>
                        {t("familyLink", { famille: familyName(family, locale), count: family.count })}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
              {families.map((family, familyIndex) => (
                <section key={family.slug} aria-labelledby={`famille-${family.slug}`} className="mt-16">
                  <h2 id={`famille-${family.slug}`} className="type-h2">
                    <Link href={{ pathname: "/entreprises/catalogue/[famille]", params: { famille: family.slug } }} className="hover:text-gris-600">
                      {familyName(family, locale)}
                    </Link>
                  </h2>
                  <CardGrid className="mt-(--head-gap)">
                    {listedObjects(catalogue, family.slug).map((object, index) => (
                      <li key={object.ref}>
                        <ObjectCard object={object} eager={familyIndex === 0 && index < 3} />
                      </li>
                    ))}
                  </CardGrid>
                </section>
              ))}
            </>
          ) : (
            <>
              <h2 className="type-h2">{t("fallbackTitle")}</h2>
              <CardGrid className="mt-(--head-gap)">
                {FALLBACK_OBJECTS.map((id, index) => (
                  <li key={id}>
                    <FallbackCard id={id} eager={index < 3} />
                  </li>
                ))}
              </CardGrid>
              <p className="mt-10 type-lead text-gris-600">{t("fallbackText")}</p>
            </>
          )}
          <div className="mt-12">
            <AbsentLine />
          </div>
        </div>
      </section>

      <PriceBlock catalogue={catalogue} hideCatalogueLink flushTop />
      <GoodiesCta />
      <MobileQuoteBar quoteHref={devisEntreprisesHref("logo")} configurator whatsapp />

      {catalogue && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd({
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: t("title"),
            numberOfItems: objects.length,
            itemListElement: families
              .flatMap((family) => listedObjects(catalogue, family.slug))
              .map((object, index) => ({
                "@type": "ListItem",
                position: index + 1,
                url: absoluteUrl(locale, {
                  pathname: "/entreprises/catalogue/[famille]/[objet]",
                  params: { famille: object.family, objet: object.slug },
                }),
                name: objectName(object, locale),
              })),
          })}
        />
      )}
    </>
  );
}
