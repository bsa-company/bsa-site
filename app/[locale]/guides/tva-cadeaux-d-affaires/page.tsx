import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { GUIDES, GuidePage } from "@/components/goodies/page-guide";
import { GUIDES_PUBLISHED } from "@/lib/goodies/config";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  if (!GUIDES_PUBLISHED.tva) return {};
  const t = await getTranslations("guides.tva");
  const meta = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  const href = GUIDES.find((guide) => guide.key === "tva")!.href;
  return pageMetadata({ locale, href, title: t("metaTitle"), description: t("metaDescription"), ogAlt: meta("ogAlt") });
}

/** Guide « tva » (cahier des pages, D10) : /guides/tva-cadeaux-d-affaires. */
export default function Page() {
  if (!GUIDES_PUBLISHED.tva) notFound();
  return <GuidePage guide="tva" />;
}
