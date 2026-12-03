import type { MetadataRoute } from "next";
import { routing, type AppPathname } from "@/i18n/routing";
import { languageAlternates, localizedPath } from "@/lib/seo";
import { siteUrl } from "@/lib/site";

const PAGES: { href: AppPathname; priority: number }[] = [
  { href: "/", priority: 1 },
  { href: "/sourcing", priority: 0.9 },
  { href: "/entreprises", priority: 0.9 },
  { href: "/mentions-legales", priority: 0.2 },
];

/** Sitemap FR + EN, avec les alternatives hreflang de chaque page. */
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
