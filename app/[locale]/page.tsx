import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { HeroSplit } from "@/components/home/hero-split";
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
    </>
  );
}
