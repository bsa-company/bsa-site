import type { Metadata } from "next";
import { getPathname } from "@/i18n/navigation";
import { routing, type AppPathname, type Locale } from "@/i18n/routing";
import { isIndexable, site } from "@/lib/site";

type PageMetaInput = {
  locale: Locale;
  href: AppPathname;
  title: string;
  description: string;
  ogAlt: string;
  /** Titre complet, sans le gabarit « … | BSA Company » (page d'accueil). */
  absoluteTitle?: boolean;
  noindex?: boolean;
};

export function localizedPath(locale: Locale, href: AppPathname): string {
  return getPathname({ locale, href });
}

/** hreflang FR/EN + x-default (FR), en chemins relatifs à metadataBase. */
export function languageAlternates(href: AppPathname): Record<string, string> {
  const languages: Record<string, string> = {};
  for (const locale of routing.locales) {
    languages[locale] = localizedPath(locale, href);
  }
  languages["x-default"] = localizedPath(routing.defaultLocale, href);
  return languages;
}

export function pageMetadata({
  locale,
  href,
  title,
  description,
  ogAlt,
  absoluteTitle = false,
  noindex = false,
}: PageMetaInput): Metadata {
  const canonical = localizedPath(locale, href);
  const indexable = isIndexable && !noindex;

  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: {
      canonical,
      languages: languageAlternates(href),
    },
    openGraph: {
      type: "website",
      siteName: site.name,
      locale: locale === "fr" ? "fr_FR" : "en_GB",
      alternateLocale: locale === "fr" ? ["en_GB"] : ["fr_FR"],
      url: canonical,
      title,
      description,
      images: [{ url: "/og-image.png", width: 1200, height: 630, alt: ogAlt }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/og-image.png"],
    },
    robots: indexable
      ? { index: true, follow: true }
      : { index: false, follow: false, googleBot: { index: false, follow: false } },
  };
}
