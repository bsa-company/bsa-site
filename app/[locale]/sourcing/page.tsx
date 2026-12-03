import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { BrandsBand } from "@/components/brands/brands-band";
import { FaqSection } from "@/components/home/faq-section";
import { FinalCta } from "@/components/home/final-cta";
import { HowItWorks } from "@/components/home/how-it-works";
import { DevisSection } from "@/components/sourcing/devis-section";
import { MddSection } from "@/components/sourcing/mdd-section";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { OneShotBlock } from "@/components/sourcing/oneshot-block";
import { OriginSection } from "@/components/sourcing/origin-section";
import { RayonsGrid } from "@/components/sourcing/rayons-grid";
import { SourcingHero } from "@/components/sourcing/sourcing-hero";
import { pageMetadata } from "@/lib/seo";
import { whatsappHref } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({
    locale,
    href: "/sourcing",
    title: t("sourcing.title"),
    description: t("sourcing.description"),
    ogAlt: t("ogAlt"),
  });
}

/** Univers Sourcing (/sourcing, /en/sourcing) — partie D, dans l'ordre demandé. */
export default async function SourcingPage() {
  const t = await getTranslations("sourcingPage");
  const whatsapp = whatsappHref();

  return (
    <>
      <SourcingHero />
      <BrandsBand />
      <RayonsGrid
        id="rayons"
        eyebrow={t("rayons.eyebrow")}
        title={t("rayons.title")}
        lead={t("rayons.lead")}
        moreLabel={t("rayons.more")}
      />
      <MddSection />
      <section data-theme="clair" aria-labelledby="oneshot-titre" className="section-y">
        <div className="container-bsa">
          <OneShotBlock />
        </div>
      </section>
      <HowItWorks namespace="sourcingPage.steps" />
      <OriginSection />
      <DevisSection />
      <FaqSection namespace="sourcingPage.faq" structuredData />
      <FinalCta namespace="sourcingPage.cta" />
      <MobileQuoteBar whatsappHref={whatsapp ?? "#contact"} whatsappExternal={Boolean(whatsapp)} />
    </>
  );
}
