import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { OccasionPage, occasionMeta } from "@/components/goodies/page-occasion";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description, href } = await occasionMeta("seminaires");
  const meta = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({ locale, href, title, description, ogAlt: meta("ogAlt") });
}

/** Page d'occasion (cahier des pages, D6) : /entreprises/seminaires-et-evenements. */
export default function Page() {
  return <OccasionPage occasion="seminaires" />;
}
