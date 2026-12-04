import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { POLES, RAYONS, poleHref, rayonHref } from "@/lib/rayons";
import { languageAlternates, localizedPath, type HrefForLocale } from "@/lib/seo";
import { siteUrl } from "@/lib/site";

const PAGES: { href: HrefForLocale; priority: number }[] = [
  { href: "/", priority: 1 },
  { href: "/sourcing", priority: 0.9 },
  ...RAYONS.map((rayon) => ({ href: (locale: (typeof routing.locales)[number]) => rayonHref(rayon, locale), priority: 0.8 })),
  { href: "/entreprises", priority: 0.9 },
  { href: "/entreprises/votre-logo", priority: 0.8 },
  ...POLES.map((pole) => ({ href: (locale: (typeof routing.locales)[number]) => poleHref(pole, locale), priority: 0.8 })),
  { href: "/mentions-legales", priority: 0.2 },
  { href: "/confidentialite", priority: 0.2 },
];

/** Sitemap FR + EN, avec les alternatives hreflang de chaque page (pages rayons et pôles comprises). */
export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.flatMap(({ href, priority }) => {
    const alternates = Object.fromEntries(
      Object.entries(languageAlternates(href)).map(([lang, path]) => [lang, `${siteUrl}${path}`]),
    );
    return routing.locales.map((locale) => ({
      url: `${siteUrl}${localizedPath(locale, href)}`,
      changeFrequency: "monthly" as const,
      priority,
      alternates: { languages: alternates },
    }));
  });
}
