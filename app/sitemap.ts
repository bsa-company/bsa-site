import type { MetadataRoute } from "next";
import { routing, type Locale } from "@/i18n/routing";
import { OCCASIONS } from "@/components/goodies/page-occasion";
import { publishedGuides } from "@/components/goodies/page-guide";
import { getCatalogue, listedFamilies, listedObjects } from "@/lib/goodies/catalogue";
import { ACHATS_PUBLISHED, GOODIES_ONLINE_DATE, GUIDES_UPDATED } from "@/lib/goodies/config";
import { POLES, poleByKey, poleHref, rayonHref, RAYONS } from "@/lib/rayons";
import { languageAlternates, localizedPath, type HrefForLocale } from "@/lib/seo";
import { siteUrl } from "@/lib/site";

type Entry = {
  href: HrefForLocale;
  priority: number;
  changeFrequency?: "weekly" | "monthly" | "yearly";
  lastModified?: string;
};

const PAGES: Entry[] = [
  { href: "/", priority: 1 },
  { href: "/sourcing", priority: 0.9 },
  ...RAYONS.map((rayon) => ({ href: (locale: Locale) => rayonHref(rayon, locale), priority: 0.8 })),
  { href: "/entreprises", priority: 0.9 },
  { href: "/entreprises/votre-logo", priority: 0.8 },
  // Pôles Fournitures et Tech ; la page goodies (pôle logo) est déclarée plus bas (session 12).
  ...POLES.filter((pole) => pole.key !== "logo").map((pole) => ({ href: (locale: Locale) => poleHref(pole, locale), priority: 0.8 })),
  { href: "/mentions-legales", priority: 0.2 },
  { href: "/confidentialite", priority: 0.2 },
];

/**
 * Sitemap FR + EN, avec les alternatives hreflang de chaque page. Session 12 (cahier des pages, E9) : partie goodies ;
 * familles et fiches seulement avec le catalogue de la plateforme (phase 2) ; jamais Ma sélection ni Mon espace ;
 * l'ancienne adresse /entreprises/personnalisation n'y est plus. Régénéré avec le catalogue (étiquette `catalogue`).
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const catalogue = await getCatalogue();
  const logo = poleByKey("logo")!;
  const goodies: Entry[] = [
    { href: (locale: Locale) => poleHref(logo, locale), priority: 0.9, changeFrequency: "monthly", lastModified: GOODIES_ONLINE_DATE },
    { href: "/entreprises/catalogue", priority: 0.8, changeFrequency: "weekly", lastModified: catalogue?.updatedAt ?? GOODIES_ONLINE_DATE },
    { href: "/entreprises/sur-mesure", priority: 0.8, changeFrequency: "monthly", lastModified: GOODIES_ONLINE_DATE },
    ...Object.values(OCCASIONS).map((occasion) => ({
      href: occasion.href,
      priority: 0.8,
      changeFrequency: "monthly" as const,
      lastModified: GOODIES_ONLINE_DATE,
    })),
    { href: "/entreprises/catalogue-a-vos-couleurs", priority: 0.7, changeFrequency: "monthly", lastModified: GOODIES_ONLINE_DATE },
    ...(ACHATS_PUBLISHED
      ? [{ href: "/entreprises/achats-et-conformite" as const, priority: 0.5, changeFrequency: "yearly" as const, lastModified: GOODIES_ONLINE_DATE }]
      : []),
  ];
  const guides = publishedGuides();
  if (guides.length) {
    const latest = guides.map((guide) => GUIDES_UPDATED[guide.key]).sort().at(-1)!;
    goodies.push({ href: "/guides", priority: 0.6, changeFrequency: "monthly", lastModified: latest });
    for (const guide of guides) {
      goodies.push({ href: guide.href, priority: 0.6, changeFrequency: "monthly", lastModified: GUIDES_UPDATED[guide.key] });
    }
  }
  if (catalogue) {
    for (const family of listedFamilies(catalogue)) {
      const objects = listedObjects(catalogue, family.slug);
      const latest = objects.map((object) => object.updatedAt).sort().at(-1) ?? catalogue.updatedAt;
      goodies.push({
        href: { pathname: "/entreprises/catalogue/[famille]", params: { famille: family.slug } },
        priority: 0.7,
        changeFrequency: "weekly",
        lastModified: latest,
      });
    }
    for (const object of catalogue.objects) {
      goodies.push({
        href: { pathname: "/entreprises/catalogue/[famille]/[objet]", params: { famille: object.family, objet: object.slug } },
        priority: 0.6,
        changeFrequency: "monthly",
        lastModified: object.updatedAt,
      });
    }
  }

  return [...PAGES, ...goodies].flatMap(({ href, priority, changeFrequency = "monthly", lastModified }) => {
    const alternates = Object.fromEntries(
      Object.entries(languageAlternates(href)).map(([lang, path]) => [lang, `${siteUrl}${path}`]),
    );
    return routing.locales.map((locale) => ({
      url: `${siteUrl}${localizedPath(locale, href)}`,
      ...(lastModified ? { lastModified } : {}),
      changeFrequency,
      priority,
      alternates: { languages: alternates },
    }));
  });
}
