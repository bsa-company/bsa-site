import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import {
  AbsentLine,
  CardGrid,
  FallbackCard,
  GoodiesCta,
  ObjectCard,
  OrderSteps,
  PhotoHero,
  PriceBlock,
  entreprisesCrumbs,
  linkUnderline,
  type FallbackId,
} from "@/components/goodies/blocs";
import { FaqSection } from "@/components/home/faq-section";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { getCatalogue, listedObjects, type Catalogue, type CatalogueObject } from "@/lib/goodies/catalogue";
import { OCCASION_REFS, type OccasionKey } from "@/lib/goodies/config";
import { normalizeText } from "@/lib/goodies/format";
import { devisEntreprisesHref } from "@/lib/rayons";
import type { LocalizedHref } from "@/lib/seo";

/** Les 5 pages d'occasion (cahier des pages, D6) : adresse, mots clés et cartes de secours. */
export const OCCASIONS: Record<OccasionKey, { href: LocalizedHref; keywords: string[]; fallback: FallbackId[] }> = {
  kits: {
    href: "/entreprises/kits-d-accueil",
    keywords: ["gourde", "mug", "carnet", "stylo", "batterie", "sweat", "sac a dos", "tote bag", "t-shirt"],
    fallback: ["gourde", "mug", "sweat", "totebag", "tshirt", "housse"],
  },
  seminaires: {
    href: "/entreprises/seminaires-et-evenements",
    keywords: ["tote bag", "t-shirt", "carnet", "stylo", "gourde", "mug", "casquette", "sweat", "batterie"],
    fallback: ["totebag", "tshirt", "gourde", "mug", "sweat"],
  },
  salons: {
    href: "/entreprises/salons-professionnels",
    keywords: ["tote bag", "stylo", "carnet", "gourde", "batterie", "casquette", "t-shirt", "mug", "tapis de souris"],
    fallback: ["totebag", "gourde", "tshirt", "mug", "tapis"],
  },
  finAnnee: {
    href: "/entreprises/cadeaux-de-fin-d-annee",
    keywords: ["doudoune", "sweat", "thermos", "isotherme", "mug", "gourde", "enceinte", "batterie", "sac a dos"],
    fallback: ["doudoune", "sweat", "gourde", "mug", "housse"],
  },
  affaires: {
    href: "/entreprises/cadeaux-d-affaires",
    keywords: ["enceinte", "batterie", "thermos", "carnet", "stylo", "mug", "gourde", "sac a dos", "housse"],
    fallback: ["housse", "gourde", "mug", "tapis", "doudoune"],
  },
};

/**
 * Objets d'une page d'occasion : références imposées (`OCCASION_REFS`), sinon un objet par mot clé (nom en
 * minuscules sans accents), 9 au plus ; moins de 6 : complétés par les premiers objets du catalogue.
 */
export function occasionObjects(catalogue: Catalogue, key: OccasionKey): CatalogueObject[] {
  const objects = listedObjects(catalogue);
  const imposed = OCCASION_REFS[key] ?? [];
  let chosen: CatalogueObject[] = [];
  if (imposed.length) {
    chosen = imposed.map((ref) => objects.find((object) => object.ref === ref)).filter((object): object is CatalogueObject => Boolean(object));
  } else {
    for (const keyword of OCCASIONS[key].keywords) {
      const match = objects.find((object) => normalizeText(object.name).includes(keyword) && !chosen.includes(object));
      if (match) chosen.push(match);
      if (chosen.length === 9) break;
    }
  }
  for (const object of objects) {
    if (chosen.length >= 6) break;
    if (!chosen.includes(object)) chosen.push(object);
  }
  return chosen.slice(0, 9);
}

export async function occasionMeta(key: OccasionKey) {
  const t = await getTranslations(`occasions.${key}`);
  return { title: t("metaTitle"), description: t("metaDescription"), href: OCCASIONS[key].href };
}

export async function OccasionPage({ occasion }: { occasion: OccasionKey }) {
  const t = await getTranslations("occasions");
  const tp = await getTranslations(`occasions.${occasion}`);
  const tc = await getTranslations("goodiesCommun");
  const catalogue = await getCatalogue();
  const crumbs = await entreprisesCrumbs({ name: tp("crumb"), href: OCCASIONS[occasion].href });

  return (
    <>
      <PhotoHero
        crumbs={crumbs}
        eyebrow={t("eyebrow")}
        title={tp("title")}
        lead={tp("lead")}
        primary={{ label: tc("buttons.catalogueCouleurs"), href: "/entreprises/catalogue-a-vos-couleurs" }}
        secondary={{ label: tc("buttons.quote"), href: devisEntreprisesHref("logo") }}
      />
      <section data-theme="clair" aria-labelledby="objets-titre" className="section-y">
        <div className="container-bsa">
          <h2 id="objets-titre" className="type-h2" data-reveal>
            {t("itemsTitle")}
          </h2>
          <CardGrid className="mt-(--head-gap)">
            {catalogue
              ? occasionObjects(catalogue, occasion).map((object, index) => (
                  <li key={object.ref}>
                    <ObjectCard object={object} eager={index < 3} />
                  </li>
                ))
              : OCCASIONS[occasion].fallback.map((id, index) => (
                  <li key={id}>
                    <FallbackCard id={id} eager={index < 3} />
                  </li>
                ))}
          </CardGrid>
          <Link href="/entreprises/catalogue" className={`${linkUnderline} mt-8`}>
            {tc("buttons.viewWholeCatalogue")}
          </Link>
          <div className="mt-12">
            <AbsentLine />
          </div>
        </div>
      </section>
      <OrderSteps flushTop />
      <PriceBlock catalogue={catalogue} flushTop />
      <FaqSection itemsKey={`occasions.${occasion}.faq`} eyebrow={t("faqEyebrow")} title={t("faqTitle")} structuredData flushTop />
      <GoodiesCta />
      <MobileQuoteBar quoteHref={devisEntreprisesHref("logo")} configurator whatsapp />
    </>
  );
}
