import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ComingSoonHero } from "@/components/universe/coming-soon-hero";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = await getLocale();
  return pageMetadata({
    locale,
    href: "/sourcing",
    title: t("sourcing.title"),
    description: t("sourcing.description"),
    ogAlt: t("ogAlt"),
  });
}

/** Univers Sourcing — premier écran « Bientôt ». La page complète arrive à la session 2. */
export default function SourcingPage() {
  return <ComingSoonHero universe="sourcing" />;
}
