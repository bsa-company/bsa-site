import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { CategoriesBand } from "@/components/entreprises/categories-band";
import { ConfiguratorTeaser } from "@/components/entreprises/configurator-teaser";
import { DevisEntreprisesForm } from "@/components/entreprises/devis-entreprises-form";
import { formsServerMode } from "@/lib/formulaires/serveur";
import { EntreprisesHero } from "@/components/entreprises/entreprises-hero";
import { EntreprisesStats } from "@/components/entreprises/entreprises-stats";
import { PoleCards } from "@/components/entreprises/pole-cards";
import { UseCases } from "@/components/entreprises/use-cases";
import { FaqSection } from "@/components/home/faq-section";
import { FinalCta } from "@/components/home/final-cta";
import { HowItWorks } from "@/components/home/how-it-works";
import { DevisSection } from "@/components/sourcing/devis-section";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { ScopedIntl } from "@/components/ui/scoped-intl";
import { SectionHead } from "@/components/ui/section-head";
import { devisEntreprisesHref } from "@/lib/rayons";
import { pageMetadata } from "@/lib/seo";
import { whatsappHref } from "@/lib/site";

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

/** Univers Entreprises (/entreprises, /en/business) — session 3, dans l'ordre demandé. */
export default async function EntreprisesPage() {
  const t = await getTranslations("entreprisesPage");
  const whatsapp = whatsappHref();

  return (
    <>
      <EntreprisesHero />
      <CategoriesBand />
      <section data-theme="clair" aria-labelledby="poles-titre" className="section-y">
        <div className="container-bsa">
          <SectionHead id="poles-titre" eyebrow={t("poles.eyebrow")} title={t("poles.title")} />
          <PoleCards aspect="portrait" className="mt-(--head-gap)" />
        </div>
      </section>
      <ConfiguratorTeaser />
      <UseCases />
      <EntreprisesStats />
      <HowItWorks namespace="entreprisesPage.steps" theme="clair" />
      <DevisSection
        namespace="entreprisesPage.devis"
        form={(phone) => (
          <ScopedIntl
            namespaces={["devis", "devisEntreprises", "formulaires", "configurateur.products", "configurateur.placements"]}
          >
            <DevisEntreprisesForm phone={phone} serverMode={formsServerMode()} />
          </ScopedIntl>
        )}
      />
      <FaqSection namespace="entreprisesPage.faq" structuredData />
      <FinalCta namespace="entreprisesPage.cta" />
      <MobileQuoteBar
        quoteHref={devisEntreprisesHref()}
        configurator
        whatsappHref={whatsapp ?? "#contact"}
        whatsappExternal={Boolean(whatsapp)}
      />
    </>
  );
}
