import type { Metadata } from "next";
import { getPathname } from "@/i18n/navigation";
import { routing, type Locale, type StaticPathname } from "@/i18n/routing";
import { isIndexable, site, siteUrl } from "@/lib/site";

/** Lien interne typé : chemin fixe, ou page rayon / page pôle avec son segment localisé. */
export type LocalizedHref =
  | StaticPathname
  | { pathname: "/sourcing/[rayon]"; params: { rayon: string } }
  | { pathname: "/entreprises/[pole]"; params: { pole: string } };

/** Le lien d'une page peut dépendre de la langue (segment localisé des pages rayons). */
export type HrefForLocale = LocalizedHref | ((locale: Locale) => LocalizedHref);

function resolve(href: HrefForLocale, locale: Locale): LocalizedHref {
  return typeof href === "function" ? href(locale) : href;
}

type PageMetaInput = {
  locale: Locale;
  href: HrefForLocale;
  title: string;
  description: string;
  ogAlt: string;
  /** Titre complet, sans le gabarit « … | BSA Company » (page d'accueil). */
  absoluteTitle?: boolean;
  noindex?: boolean;
};

export function localizedPath(locale: Locale, href: HrefForLocale): string {
  return getPathname({ locale, href: resolve(href, locale) });
}

/** URL absolue d'une page (données structurées). */
export function absoluteUrl(locale: Locale, href: HrefForLocale): string {
  return `${siteUrl}${localizedPath(locale, href)}`;
}

/** hreflang FR/EN + x-default (FR), en chemins relatifs à metadataBase. */
export function languageAlternates(href: HrefForLocale): Record<string, string> {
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

/** Balise <script type="application/ld+json"> sûre (échappe « < » pour éviter toute injection). */
export function jsonLd(data: unknown): { __html: string } {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}
