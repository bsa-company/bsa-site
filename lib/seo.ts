import type { Metadata } from "next";
import { getPathname } from "@/i18n/navigation";
import { routing, type Locale, type StaticPathname } from "@/i18n/routing";
import { company, isIndexable, site, siteUrl } from "@/lib/site";

/** Lien interne typé : chemin fixe, ou page rayon / page pôle avec son segment localisé. */
export type LocalizedHref =
  | StaticPathname
  | { pathname: "/sourcing/[rayon]"; params: { rayon: string } }
  | { pathname: "/entreprises/[pole]"; params: { pole: string } }
  | { pathname: "/entreprises/catalogue/[famille]"; params: { famille: string } }
  | { pathname: "/entreprises/catalogue/[famille]/[objet]"; params: { famille: string; objet: string } };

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
  /** `noindex, follow` (Ma sélection, Mon espace : cahier des pages, E8). */
  noindexFollow?: boolean;
  /** Image de partage propre à la page (fiche objet : photo w900), sinon l'image par défaut. */
  ogImage?: { url: string; width: number; height: number; alt: string };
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
  noindexFollow = false,
  ogImage,
}: PageMetaInput): Metadata {
  const canonical = localizedPath(locale, href);
  const indexable = isIndexable && !noindex && !noindexFollow;
  const image = ogImage ?? { url: "/og-image.png", width: 1200, height: 630, alt: ogAlt };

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
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image.url],
    },
    robots: indexable
      ? { index: true, follow: true }
      : noindexFollow && isIndexable
        ? { index: false, follow: true }
        : { index: false, follow: false, googleBot: { index: false, follow: false } },
  };
}

/** Balise <script type="application/ld+json"> sûre (échappe « < » pour éviter toute injection). */
export function jsonLd(data: unknown): { __html: string } {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

/**
 * JSON-LD Organization (accueil FR et EN, seule déclaration complète) : identité légale, coordonnées, horaires,
 * LinkedIn (`sameAs`). Données dans `lib/site.ts` (`site`, `company`). Session 12 (cahier des pages, E2) : plus
 * d'`alternateName` « BSA GROUP » ; le logo reste celui du nouveau logo (adaptation BSA c.). Les autres données
 * structurées désignent la société par `organizationRef`.
 */
export function organizationJsonLd(locale: Locale) {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${siteUrl}/#organisation`,
    name: site.name,
    legalName: company.legalName,
    url: absoluteUrl(locale, "/"),
    logo: `${siteUrl}/brand/bsa-company-couleur.png`,
    email: site.email,
    telephone: site.phone.international,
    address: {
      "@type": "PostalAddress",
      streetAddress: company.street,
      postalCode: company.postalCode,
      addressLocality: company.city,
      addressCountry: company.country,
    },
    vatID: company.vat.replace(/\s/g, ""),
    taxID: company.siren.replace(/\s/g, ""),
    sameAs: [site.linkedin],
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: site.phone.international,
      email: site.email,
      availableLanguage: ["French", "English"],
      hoursAvailable: {
        "@type": "OpeningHoursSpecification",
        dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
        opens: "09:00",
        closes: "19:00",
      },
    },
  };
}

/** Référence à l'Organization déclarée sur l'accueil (cahier des pages, E2). */
export const organizationRef = { "@id": `${siteUrl}/#organisation`, name: site.name } as const;
