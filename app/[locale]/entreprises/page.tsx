import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { CategoriesBand } from "@/components/entreprises/categories-band";
import { ConfiguratorTeaser } from "@/components/entreprises/configurator-teaser";
import { EntreprisesHero } from "@/components/entreprises/entreprises-hero";
import { EntreprisesStats } from "@/components/entreprises/entreprises-stats";
import { PoleCards } from "@/components/entreprises/pole-cards";
import { UseCases } from "@/components/entreprises/use-cases";
import { OrderSteps } from "@/components/goodies/blocs";
import { FormulaireDemande } from "@/components/goodies/formulaire-demande";
import { FaqSection } from "@/components/home/faq-section";
import { FinalCta } from "@/components/home/final-cta";
import { DevisSection } from "@/components/sourcing/devis-section";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { ScopedIntl } from "@/components/ui/scoped-intl";
import { SectionHead } from "@/components/ui/section-head";
import { SELECTOR_TYPES } from "@/lib/demande/regles";
import { getCatalogue, listedObjects } from "@/lib/goodies/catalogue";
import { objectName } from "@/lib/goodies/format";
import { devisEntreprisesHref } from "@/lib/rayons";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({
    locale,
    href: "/entreprises",
    title: t("entreprises.title"),
    description: t("entreprises.description"),
    ogAlt: t("ogAlt"),
  });
}

/**
 * Univers Entreprises (/entreprises, /en/business) — session 3, complété en session 12 (cahier des pages, C2) :
 * bandeau des objets du catalogue, 6 cas d'usage, « Comment se passe une commande » en 6 étapes, formulaire unique
 * (sélecteur « Votre demande »), FAQ goodies de 12 questions.
 */
export default async function EntreprisesPage() {
  const t = await getTranslations("entreprisesPage");
  const locale = await getLocale();
  const catalogue = await getCatalogue();
  const links = catalogue
    ? listedObjects(catalogue).map((object) => ({
        label: objectName(object, locale),
        href: { pathname: "/entreprises/catalogue/[famille]/[objet]" as const, params: { famille: object.family, objet: object.slug } },
      }))
    : undefined;

  return (
    <>
      <EntreprisesHero />
      <CategoriesBand links={links} />
      <section data-theme="clair" aria-labelledby="poles-titre" className="section-y">
        <div className="container-bsa">
          <SectionHead id="poles-titre" eyebrow={t("poles.eyebrow")} title={t("poles.title")} />
          <PoleCards aspect="portrait" className="mt-(--head-gap)" />
        </div>
      </section>
      <ConfiguratorTeaser />
      <UseCases />
      <EntreprisesStats />
      <OrderSteps />
      <DevisSection
        namespace="entreprisesPage.devis"
        form={() => (
          <ScopedIntl namespaces={["demande", "formulaires", "devis"]}>
            <FormulaireDemande
              types={SELECTOR_TYPES}
              typeInitial="devis"
              readsSummary
              publishedRefs={catalogue ? listedObjects(catalogue).map((object) => object.ref) : null}
            />
          </ScopedIntl>
        )}
      />
      <FaqSection namespace="faqGoodies.entreprises" itemsKey="faqGoodies.items" structuredData />
      <FinalCta namespace="entreprisesPage.cta" />
      <MobileQuoteBar quoteHref={devisEntreprisesHref()} configurator whatsapp />
    </>
  );
}
