import type { Metadata } from "next";
import { ChevronRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import {
  LogoConfigurator,
  type ConfiguratorFamily,
  type ConfiguratorObject,
} from "@/components/configurateur/logo-configurator";
import { ScopedIntl } from "@/components/ui/scoped-intl";
import { PRODUITS, type ProduitKey } from "@/lib/configurateur/produits";
import { getCatalogue } from "@/lib/goodies/catalogue";
import { getMedia } from "@/lib/media";
import { absoluteUrl, jsonLd, pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({
    locale,
    href: "/entreprises/votre-logo",
    title: t("configurateur.title"),
    description: t("configurateur.description"),
    ogAlt: t("ogAlt"),
  });
}

/**
 * Configurateur « Votre logo partout » (/entreprises/votre-logo, /en/business/your-logo) — session 3, branché sur le
 * catalogue de la plateforme en session 12 (C4.3).
 * Page statique : les photos des 8 objets de secours sont lues au build (`getMedia`) ; le catalogue (phase 2) est lu
 * par `getCatalogue()` (cache d'une heure, étiquette `catalogue`). Le configurateur est un composant client qui ne
 * reçoit que ses propres messages et, en mode catalogue, les objets qui ont une photo et une zone d'impression.
 */
export default async function ConfigurateurPage() {
  const t = await getTranslations("configurateur");
  const locale = (await getLocale()) as Locale;
  const entries = await Promise.all(PRODUITS.map(async (produit) => [produit.key, await getMedia(produit.image)] as const));
  const sources = Object.fromEntries(entries);

  // Noms FR et EN des 8 objets de secours : écrits dans le pack (bsa:pack:v1), lus par le formulaire dans sa langue.
  const [productsFr, productsEn] = await Promise.all(
    (["fr", "en"] as const).map((code) => getTranslations({ locale: code, namespace: "configurateur.products" })),
  );
  const names = Object.fromEntries(
    PRODUITS.map((produit) => [produit.key, { fr: productsFr(`${produit.key}.name`), en: productsEn(`${produit.key}.name`) }]),
  ) as Record<ProduitKey, { fr: string; en: string }>;

  // Mode catalogue (C4.3) : objets avec photo et zone d'impression, dans l'ordre reçu ; sinon mode secours.
  const catalogue = await getCatalogue();
  const objects: ConfiguratorObject[] = (catalogue?.objects ?? []).flatMap((object) =>
    object.photo && object.printZone
      ? [
          {
            key: object.ref,
            name: object.name,
            nameEn: object.nameEn,
            family: object.family,
            photo: object.photo,
            printZone: object.printZone,
          },
        ]
      : [],
  );
  const families: ConfiguratorFamily[] = (catalogue?.families ?? []).map(({ slug, name, nameEn }) => ({ slug, name, nameEn }));

  const crumbs = [
    { name: t("home"), url: absoluteUrl(locale, "/") },
    { name: t("entreprises"), url: absoluteUrl(locale, "/entreprises") },
    { name: t("crumb"), url: absoluteUrl(locale, "/entreprises/votre-logo") },
  ];

  return (
    <section data-theme="clair" aria-labelledby="configurateur-titre" className="pb-(--section-y)">
      <div className="container-bsa">
        <nav aria-label={t("breadcrumb")} className="pt-4 md:pt-6">
          <ol className="flex flex-wrap items-center gap-1 text-[0.8125rem] leading-5 text-gris-600">
            <li>
              <Link href="/" className="inline-flex min-h-11 min-w-11 items-center hover:text-noir hover:underline">
                {t("home")}
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="size-3.5" />
            </li>
            <li>
              <Link href="/entreprises" className="inline-flex min-h-11 min-w-11 items-center hover:text-noir hover:underline">
                {t("entreprises")}
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="size-3.5" />
            </li>
            <li aria-current="page" className="text-noir">
              {t("crumb")}
            </li>
          </ol>
        </nav>

        <header className="mb-6 mt-2 max-w-3xl md:mb-10 md:mt-4">
          <p className="eyebrow">{t("eyebrow")}</p>
          <h1 id="configurateur-titre" className="type-h2 mt-4">
            {t("title")}
          </h1>
          <p className="mt-4 type-lead text-gris-600">{t("lead")}</p>
        </header>

        <ScopedIntl namespaces={["configurateur", "common"]}>
          <LogoConfigurator sources={sources} names={names} catalogue={objects.length ? { objects, families } : null} />
        </ScopedIntl>
      </div>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: crumbs.map((crumb, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: crumb.name,
            item: crumb.url,
          })),
        })}
      />
    </section>
  );
}
