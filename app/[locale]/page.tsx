import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { EntreprisesPoles } from "@/components/home/entreprises-poles";
import { FactsBand } from "@/components/home/facts-band";
import { FaqSection } from "@/components/home/faq-section";
import { FinalCta } from "@/components/home/final-cta";
import { GroupSection } from "@/components/home/group-section";
import { HeroSplit } from "@/components/home/hero-split";
import { HowItWorks } from "@/components/home/how-it-works";
import { RayonsGrid } from "@/components/home/rayons-grid";
import { WhyBsa } from "@/components/home/why-bsa";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = await getLocale();
  return pageMetadata({
    locale,
    href: "/",
    title: t("home.title"),
    description: t("home.description"),
    ogAlt: t("ogAlt"),
    absoluteTitle: true,
  });
}

export default function HomePage() {
  return (
    <>
      <HeroSplit />
      <FactsBand />
      <RayonsGrid />
      <EntreprisesPoles />
      <HowItWorks />
      <GroupSection />
      <WhyBsa />
      <FaqSection />
      <FinalCta />
    </>
  );
}
