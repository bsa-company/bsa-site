import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";
import { Link, getPathname } from "@/i18n/navigation";
import { routing, type Locale } from "@/i18n/routing";
import { ApercuLogo } from "@/components/goodies/apercu-logo";
import {
  AbsentLine,
  Breadcrumb,
  CardGrid,
  GoodiesCta,
  ObjectCard,
  OrderSteps,
  entreprisesCrumbs,
  linkUnderline,
} from "@/components/goodies/blocs";
import { ObjetCatalogueLink, ObjetQuoteLink } from "@/components/goodies/objet-actions";
import { SelectionButton } from "@/components/goodies/selection-button";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { buttonVariants } from "@/components/ui/button";
import { ScopedIntl } from "@/components/ui/scoped-intl";
import { familyBySlug, getCatalogue, listedObjects, objectBySlug, type CatalogueObject } from "@/lib/goodies/catalogue";
import { familyName, formatPrice, formatQuantity, lowerFirst, objectName } from "@/lib/goodies/format";
import { devisEntreprisesHref } from "@/lib/rayons";
import { absoluteUrl, jsonLd, organizationRef, pageMetadata } from "@/lib/seo";
import { cn } from "@/lib/utils";

/** Page générée au build par objet (`params` lus dès le haut de l'arbre), comme les pages rayons et pôles. */
export const instant = false;

const NONE = "__aucun__";

export async function generateStaticParams() {
  const catalogue = await getCatalogue();
  const objects = catalogue?.objects ?? [];
  return objects.length
    ? objects.map((object) => ({ famille: object.family, objet: object.slug }))
    : [{ famille: NONE, objet: NONE }];
}

type Params = PageProps<"/[locale]/entreprises/catalogue/[famille]/[objet]">["params"];

async function resolve(params: Params) {
  const { locale, famille, objet } = await params;
  if (!hasLocale(routing.locales, locale)) return null;
  const catalogue = await getCatalogue();
  const object = catalogue ? objectBySlug(catalogue, objet) : undefined;
  if (!catalogue || !object) return null;
  const family = familyBySlug(catalogue, object.family);
  return { locale: locale as Locale, catalogue, object, family, requestedFamily: famille };
}

const hrefOf = (object: CatalogueObject) =>
  ({ pathname: "/entreprises/catalogue/[famille]/[objet]", params: { famille: object.family, objet: object.slug } }) as const;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const resolved = await resolve(params);
  if (!resolved) return {};
  const { locale, object } = resolved;
  const t = await getTranslations({ locale, namespace: "fiche" });
  const meta = await getTranslations({ locale, namespace: "meta" });
  const name = objectName(object, locale);
  const description = [
    `${t("descStart", { name })}${object.material ? t("descMaterial", { material: lowerFirst(object.material) }) : ""}${t("descMiddle")}`,
    object.priceFrom ? t("descPrice", { price: formatPrice(object.priceFrom.unitPriceCents, locale) }) : t("descNoPrice"),
    t("descEnd"),
  ].join(" ");
  return pageMetadata({
    locale,
    href: hrefOf(object),
    title: t("metaTitle", { name }),
    description,
    ogAlt: meta("ogAlt"),
    ogImage: object.photo
      ? { url: object.photo.w900, width: 900, height: Math.round((900 * object.photo.height) / object.photo.width), alt: t("altPhoto", { name }) }
      : undefined,
  });
}

/** Fiche objet (cahier des pages, D3). */
export default async function FicheObjetPage({ params }: { params: Params }) {
  const resolved = await resolve(params);
  if (!resolved) notFound();
  const { locale, catalogue, object, family, requestedFamily } = resolved;
  // Famille de l'adresse différente de celle de l'objet : redirection permanente vers l'adresse canonique.
  if (requestedFamily !== object.family) permanentRedirect(getPathname({ locale, href: hrefOf(object) }));

  const t = await getTranslations({ locale, namespace: "fiche" });
  const tc = await getTranslations({ locale, namespace: "goodiesCommun" });
  const name = objectName(object, locale);
  const famName = family ? familyName(family, locale) : object.family;
  const famHref = { pathname: "/entreprises/catalogue/[famille]" as const, params: { famille: object.family } };
  const crumbs = await entreprisesCrumbs(
    { name: tc("crumbs.catalogue"), href: "/entreprises/catalogue" },
    { name: famName, href: famHref },
    { name, href: hrefOf(object) },
  );
  const moq = object.moq !== null ? t("moqUnits", { n: formatQuantity(object.moq, locale) }) : t("moqOnRequest");
  const lead =
    t("leadStart", { name }) +
    (object.material ? t("leadMaterial", { material: lowerFirst(object.material) }) : "") +
    (object.marking ? t("leadMarking", { marking: lowerFirst(object.marking) }) : "") +
    t("leadEnd", { moq });
  const price = object.priceFrom
    ? tc("carte.priceFrom", {
        price: formatPrice(object.priceFrom.unitPriceCents, locale),
        minQty: formatQuantity(object.priceFrom.minQty, locale),
      })
    : tc("carte.priceOnRequest");
  const specs: [string, React.ReactNode][] = [
    [t("specs.ref"), object.ref],
    [
      t("specs.family"),
      <Link key="famille" href={famHref} className="font-semibold text-noir underline underline-offset-4">
        {famName}
      </Link>,
    ],
    ...(object.material ? ([[t("specs.material"), object.material]] as [string, string][]) : []),
    ...(object.format ? ([[t("specs.format"), object.format]] as [string, string][]) : []),
    [t("specs.marking"), object.marking ?? t("specs.markingNull")],
    [t("specs.moq"), object.moq !== null ? t("specs.moqValue", { n: formatQuantity(object.moq, locale) }) : t("specs.onRequest")],
    [t("specs.lead"), object.leadTimeDays !== null ? t("specs.leadValue", { n: object.leadTimeDays }) : t("specs.onRequest")],
    [t("specs.price"), price],
  ];
  const objet = {
    ref: object.ref,
    slug: object.slug,
    family: object.family,
    name: object.name,
    nameEn: object.nameEn,
    photo160: object.photo?.w160 ?? null,
  };
  const sameFamily = listedObjects(catalogue, object.family)
    .filter((other) => other.ref !== object.ref)
    .slice(0, 4);
  const url = absoluteUrl(locale, hrefOf(object));

  return (
    <>
      <section id="premier-ecran" data-theme="clair" aria-labelledby="page-titre" className="pb-(--section-y)">
        <div className="container-bsa">
          <Breadcrumb crumbs={crumbs} />
          <div className="mt-4 grid gap-10 md:mt-6 lg:grid-cols-2 lg:gap-16">
            {object.photo && (
              <div className="grid content-start gap-6">
                {/* <picture> : React n'ajoute pas de <link rel="preload"> implicite pour une image qu'il contient ; sinon cet
                    indice arriverait aussi sur les pages qui préchargent la fiche (catalogue, familles) sans y être utilisé. */}
                <picture className="relative block overflow-hidden rounded-card bg-gris-100">
                  <img
                    src={object.photo.w900}
                    srcSet={`${object.photo.w480} 480w, ${object.photo.w900} 900w, ${object.photo.hd} ${object.photo.width}w`}
                    sizes="(min-width: 1024px) 50vw, 100vw"
                    width={object.photo.width}
                    height={object.photo.height}
                    loading="eager"
                    fetchPriority="high"
                    alt={t("altPhoto", { name })}
                    className="h-auto w-full"
                  />
                </picture>
                <ApercuLogo object={object} alt={t("altPreview", { name })} caption={t("previewCaption")} />
              </div>
            )}
            <div className={cn(!object.photo && "lg:col-span-2")}>
              <p className="eyebrow">{famName}</p>
              <h1 id="page-titre" className="type-h2 mt-4">
                {name}
              </h1>
              <p className="mt-4 type-lead text-gris-600">{lead}</p>
              <dl className="mt-8 border-t border-gris-200">
                {specs.map(([label, value]) => (
                  <div key={label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-4 border-b border-gris-200 py-3">
                    <dt className="type-small font-semibold">{label}</dt>
                    <dd className="type-small text-gris-600">{value}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-8 flex flex-col gap-3 md:flex-row md:flex-wrap md:items-start">
                <ObjetQuoteLink objet={objet}>{t("buttons.quote")}</ObjetQuoteLink>
                <ScopedIntl namespaces={["goodiesCommun.selection"]}>
                  <SelectionButton item={objet} />
                </ScopedIntl>
                {object.photo && object.printZone && (
                  <Link
                    href={{ pathname: "/entreprises/votre-logo", query: { objet: object.ref } }}
                    className={cn(buttonVariants({ variant: "secondaire" }), "w-full md:w-auto")}
                  >
                    {t("buttons.tryLogo")}
                  </Link>
                )}
              </div>
              <div className="mt-2">
                <ObjetCatalogueLink objet={objet}>{t("buttons.catalogue")}</ObjetCatalogueLink>
              </div>
              <p className="mt-4 type-small text-gris-600">{t("sample")}</p>
            </div>
          </div>
        </div>
      </section>

      {sameFamily.length > 0 && (
        <section data-theme="clair" aria-labelledby="meme-famille" className="pb-(--section-y)">
          <div className="container-bsa">
            <h2 id="meme-famille" className="type-h2">
              {t("sameFamily")}
            </h2>
            <CardGrid className="mt-(--head-gap) lg:grid-cols-4">
              {sameFamily.map((other) => (
                <li key={other.ref}>
                  <ObjectCard object={other} />
                </li>
              ))}
            </CardGrid>
            <Link href={famHref} className={cn(linkUnderline, "mt-6")}>
              {t("seeFamily", { famille: famName })}
            </Link>
          </div>
        </section>
      )}

      <section data-theme="clair" aria-label={tc("absent.link")} className="pb-(--section-y)">
        <div className="container-bsa">
          <AbsentLine />
        </div>
      </section>
      <OrderSteps flushTop />
      <GoodiesCta />
      <MobileQuoteBar quoteHref={devisEntreprisesHref("logo")} configurator whatsapp />

      {object.priceFrom && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd({
            "@context": "https://schema.org",
            "@type": "Product",
            name,
            sku: object.ref,
            url,
            ...(object.photo ? { image: [object.photo.hd] } : {}),
            ...(object.material ? { material: object.material } : {}),
            offers: {
              "@type": "Offer",
              url,
              priceCurrency: "EUR",
              price: (object.priceFrom.unitPriceCents / 100).toFixed(2),
              availability: "https://schema.org/MadeToOrder",
              priceSpecification: {
                "@type": "UnitPriceSpecification",
                price: (object.priceFrom.unitPriceCents / 100).toFixed(2),
                priceCurrency: "EUR",
                valueAddedTaxIncluded: false,
                eligibleQuantity: { "@type": "QuantitativeValue", minValue: object.priceFrom.minQty },
              },
              seller: organizationRef,
            },
          })}
        />
      )}
    </>
  );
}
