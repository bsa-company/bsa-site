import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { ComingSoonHero } from "@/components/universe/coming-soon-hero";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = await getLocale();
  return pageMetadata({
    locale,
    href: "/entreprises",
    title: t("entreprises.title"),
    description: t("entreprises.description"),
    ogAlt: t("ogAlt"),
  });
}

/** Univers Entreprises (/entreprises, /en/business) — premier écran « Bientôt ». Page complète : session 3. */
export default function EntreprisesPage() {
  return <ComingSoonHero universe="entreprises" />;
}
