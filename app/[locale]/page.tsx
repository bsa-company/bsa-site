import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ContactSection } from "@/components/home/contact-section";
import { GroupSection } from "@/components/home/group-section";
import { HeroSplit } from "@/components/home/hero-split";
import { KeyFigures } from "@/components/home/key-figures";
import { UniversesPreview } from "@/components/home/universes-preview";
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
      <GroupSection />
      <KeyFigures />
      <WhyBsa />
      <UniversesPreview />
      <ContactSection />
    </>
  );
}
