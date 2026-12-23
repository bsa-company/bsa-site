import type { Metadata } from "next";
import { ArrowRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { BrandsBand } from "@/components/brands/brands-band";
import { EntreprisesPoles } from "@/components/home/entreprises-poles";
import { FaqSection } from "@/components/home/faq-section";
import { FinalCta } from "@/components/home/final-cta";
import { GroupSection } from "@/components/home/group-section";
import { HeroSplit } from "@/components/home/hero-split";
import { HowItWorks } from "@/components/home/how-it-works";
import { WhyBsa } from "@/components/home/why-bsa";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { NetworkSection } from "@/components/sourcing/network-section";
import { RayonsGrid } from "@/components/sourcing/rayons-grid";
import { jsonLd, organizationJsonLd, pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({
    locale,
    href: "/",
    title: t("home.title"),
    description: t("home.description"),
    ogAlt: t("ogAlt"),
    absoluteTitle: true,
  });
}

export default async function HomePage() {
  const t = await getTranslations("rayonsSection");
  const locale = (await getLocale()) as Locale;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(organizationJsonLd(locale))} />
      <HeroSplit />
      <BrandsBand />
      <RayonsGrid
        eyebrow={t("eyebrow")}
        title={t("title")}
        lead={t("lead")}
        action={
          <Link href="/sourcing" className="link-all">
            {t("all")}
            <ArrowRight aria-hidden="true" className="arrow-slide size-4" />
          </Link>
        }
      />
      <EntreprisesPoles />
      <HowItWorks />
      <GroupSection />
      {/* Même fond que « Le groupe » : pas de marge haute en plus (l'écart entre les deux reste celui de deux sections) */}
      <NetworkSection className="pt-0" />
      <WhyBsa />
      <FaqSection />
      <FinalCta />
      <MobileQuoteBar chooser whatsapp />
    </>
  );
}
