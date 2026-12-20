import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import {
  AbsentLine,
  CardGrid,
  GoodiesCta,
  ObjectCard,
  PriceBlock,
  SimpleHero,
  entreprisesCrumbs,
  linkUnderline,
} from "@/components/goodies/blocs";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { familyBySlug, getCatalogue, hasPrices, listedFamilies, listedObjects } from "@/lib/goodies/catalogue";
import { familyName, objectName } from "@/lib/goodies/format";
import { devisEntreprisesHref } from "@/lib/rayons";
import { absoluteUrl, jsonLd, pageMetadata } from "@/lib/seo";

/** Même principe que les pages pôles : page générée au build par famille, `params` lus dès le haut de l'arbre. */
export const instant = false;

/** Valeur de remplacement quand le catalogue est vide (Cache Components refuse une liste vide) : répond 404. */
const NONE = "__aucune__";

export async function generateStaticParams() {
  const catalogue = await getCatalogue();
  const families = catalogue ? listedFamilies(catalogue) : [];
  return families.length ? families.map((family) => ({ famille: family.slug })) : [{ famille: NONE }];
}

async function resolve(params: PageProps<"/[locale]/entreprises/catalogue/[famille]">["params"]) {
  const { locale, famille } = await params;
  if (!hasLocale(routing.locales, locale)) return null;
  const catalogue = await getCatalogue();
  const family = catalogue ? familyBySlug(catalogue, famille) : undefined;
  if (!catalogue || !family || family.count < 1) return null;
  return { locale: locale as Locale, catalogue, family };
}

export async function generateMetadata({ params }: PageProps<"/[locale]/entreprises/catalogue/[famille]">): Promise<Metadata> {
  const resolved = await resolve(params);
  if (!resolved) return {};
  const { locale, family } = resolved;
  const t = await getTranslations({ locale, namespace: "catalogue.famille" });
  const meta = await getTranslations({ locale, namespace: "meta" });
  const name = familyName(family, locale);
  return pageMetadata({
    locale,
    href: { pathname: "/entreprises/catalogue/[famille]", params: { famille: family.slug } },
    title: t("metaTitle", { famille: name }),
    description: t("metaDescription", { famille: name, count: family.count }),
    ogAlt: meta("ogAlt"),
  });
}

/** Page famille (cahier des pages, D2). */
export default async function FamillePage({ params }: PageProps<"/[locale]/entreprises/catalogue/[famille]">) {
  const resolved = await resolve(params);
  if (!resolved) notFound();
  const { locale, catalogue, family } = resolved;
  const t = await getTranslations({ locale, namespace: "catalogue.famille" });
  const tcat = await getTranslations({ locale, namespace: "catalogue" });
  const tc = await getTranslations({ locale, namespace: "goodiesCommun" });
  const name = familyName(family, locale);
  const objects = listedObjects(catalogue, family.slug);
  const href = { pathname: "/entreprises/catalogue/[famille]" as const, params: { famille: family.slug } };
  const crumbs = await entreprisesCrumbs({ name: tc("crumbs.catalogue"), href: "/entreprises/catalogue" }, { name, href });
  const others = listedFamilies(catalogue).filter((entry) => entry.slug !== family.slug);

  return (
    <>
      <SimpleHero
        crumbs={crumbs}
        eyebrow={t("eyebrow")}
        title={name}
        lead={`${t("lead", { famille: name })} ${hasPrices(objects) ? t("price") : t("noPrice")}`}
        primary={{ label: tc("buttons.catalogueCouleurs"), href: "/entreprises/catalogue-a-vos-couleurs" }}
        secondary={{ label: tc("buttons.quote"), href: devisEntreprisesHref("logo") }}
      />
      <section data-theme="clair" aria-label={name} className="pb-(--section-y)">
        <div className="container-bsa">
          <CardGrid>
            {objects.map((object, index) => (
              <li key={object.ref}>
                <ObjectCard object={object} heading="h2" eager={index < 3} />
              </li>
            ))}
          </CardGrid>
          <div className="mt-12">
            <AbsentLine />
          </div>
        </div>
      </section>
      <PriceBlock catalogue={catalogue} family={family.slug} flushTop />
      {others.length > 0 && (
        <section data-theme="clair" aria-labelledby="autres-familles" className="pb-(--section-y)">
          <div className="container-bsa">
            <h2 id="autres-familles" className="type-h2">
              {t("others")}
            </h2>
            <ul className="mt-(--head-gap) flex flex-wrap gap-x-6">
              {others.map((entry) => (
                <li key={entry.slug}>
                  <Link href={{ pathname: "/entreprises/catalogue/[famille]", params: { famille: entry.slug } }} className={linkUnderline}>
                    {tcat("familyLink", { famille: familyName(entry, locale), count: entry.count })}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <GoodiesCta />
      <MobileQuoteBar quoteHref={devisEntreprisesHref("logo")} configurator whatsapp />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@type": "ItemList",
          name,
          numberOfItems: objects.length,
          itemListElement: objects.map((object, index) => ({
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
    </>
  );
}
