import { ArrowRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Breadcrumb, GoodiesCta, type Crumb } from "@/components/goodies/blocs";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { buttonVariants } from "@/components/ui/button";
import { GUIDE_AUTHOR, GUIDES_PUBLISHED, GUIDES_UPDATED } from "@/lib/goodies/config";
import { devisEntreprisesHref } from "@/lib/rayons";
import { absoluteUrl, jsonLd, organizationRef, type LocalizedHref } from "@/lib/seo";
import { cn } from "@/lib/utils";

export type GuideKey = "urssaf" | "tva" | "bat";

/** Les 3 guides (cahier des pages, D10), dans l'ordre. */
export const GUIDES: { key: GuideKey; href: LocalizedHref; primary: LocalizedHref | { pathname: "/entreprises"; query: Record<string, string>; hash: string } }[] = [
  { key: "urssaf", href: "/guides/plafond-urssaf-cadeaux-salaries", primary: "/entreprises/cadeaux-de-fin-d-annee" },
  { key: "tva", href: "/guides/tva-cadeaux-d-affaires", primary: "/entreprises/cadeaux-d-affaires" },
  { key: "bat", href: "/guides/bon-a-tirer-bat", primary: devisEntreprisesHref("logo") },
];

export const publishedGuides = () => GUIDES.filter((guide) => GUIDES_PUBLISHED[guide.key]);

/** « 18 décembre 2026 » / « 18 December 2026 ». */
export function longDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

export async function guideCrumbs(...rest: Crumb[]): Promise<Crumb[]> {
  const t = await getTranslations("goodiesCommun.crumbs");
  return [{ name: t("home"), href: "/" }, { name: t("guides"), href: "/guides" }, ...rest];
}

type Section = { title: string; text?: string; table?: { head: string[]; rows: string[][] } };

/** Gabarit d'un guide (D10) : largeur de texte de la FAQ, sources officielles, Article (JSON-LD). */
export async function GuidePage({ guide }: { guide: GuideKey }) {
  const t = await getTranslations("guides");
  const tg = await getTranslations(`guides.${guide}`);
  const locale = (await getLocale()) as Locale;
  const entry = GUIDES.find((item) => item.key === guide)!;
  const crumbs = await guideCrumbs({ name: tg("crumb"), href: entry.href });
  const updated = GUIDES_UPDATED[guide];
  const author = GUIDE_AUTHOR ? GUIDE_AUTHOR.name : t("team");
  const sections = tg.raw("sections") as Section[];
  const others = publishedGuides().filter((item) => item.key !== guide);
  const hasSource = guide !== "bat";

  return (
    <>
      <article data-theme="clair" aria-labelledby="page-titre" className="pb-(--section-y)">
        <div id="premier-ecran" className="container-bsa">
          <Breadcrumb crumbs={crumbs} />
          <div className="mt-2 max-w-[48rem] md:mt-4">
            <p className="eyebrow">{t("eyebrow")}</p>
            <h1 id="page-titre" className="type-h2 mt-4">
              {tg("title")}
            </h1>
            <p className="mt-4 type-lead">{tg("lead")}</p>
            <p className="mt-4 type-small text-gris-600">{t("byline", { date: longDate(updated, locale), author })}</p>

            {sections.map((section) => (
              <section key={section.title} className="mt-10">
                <h2 className="type-h3">{section.title}</h2>
                {section.text && <p className="mt-3 text-gris-600">{section.text}</p>}
                {section.table && (
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-gris-200 type-small text-gris-600">
                          {section.table.head.map((cell) => (
                            <th key={cell} scope="col" className="py-3 pr-4 font-semibold">
                              {cell}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {section.table.rows.map((row) => (
                          <tr key={row[0]} className="border-b border-gris-200">
                            {row.map((cell, index) =>
                              index === 0 ? (
                                <th key={cell} scope="row" className="py-3 pr-4 font-semibold">
                                  {cell}
                                </th>
                              ) : (
                                <td key={cell} className="py-3 pr-4 text-gris-600">
                                  {cell}
                                </td>
                              ),
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ))}

            {hasSource && (
              <section className="mt-10">
                <h2 className="type-h3">{t("sourceTitle")}</h2>
                <p className="mt-3">
                  <a href={tg("sourceUrl")} target="_blank" rel="noopener" className="font-semibold text-noir underline underline-offset-4">
                    {tg("sourceLabel")}
                  </a>
                </p>
                <p className="mt-6 type-small text-gris-600">{t("disclaimer")}</p>
              </section>
            )}

            <div className="mt-10 flex flex-col gap-3 md:flex-row md:flex-wrap">
              <Link href={entry.primary} className={cn(buttonVariants({ variant: "principal" }), "w-full md:w-auto")}>
                {tg("primary")}
                <ArrowRight aria-hidden="true" className="arrow-slide" />
              </Link>
              <Link
                href={guide === "bat" ? { pathname: "/entreprises/[pole]", params: { pole: locale === "en" ? "promotional-products" : "goodies" }, hash: "commande" } : devisEntreprisesHref("logo")}
                className={cn(buttonVariants({ variant: "secondaire" }), "w-full md:w-auto")}
              >
                {tg("secondary")}
              </Link>
            </div>

            {others.length > 0 && (
              <section className="mt-16">
                <h2 className="type-h3">{t("othersTitle")}</h2>
                <ul className="mt-3 grid gap-1">
                  {others.map((other) => (
                    <li key={other.key}>
                      <OtherGuideLink guide={other.key} href={other.href} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </div>
      </article>
      <GoodiesCta />
      <MobileQuoteBar quoteHref={devisEntreprisesHref("logo")} configurator whatsapp />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@type": "Article",
          headline: tg("title"),
          inLanguage: locale,
          datePublished: updated,
          dateModified: updated,
          mainEntityOfPage: absoluteUrl(locale, entry.href),
          author: GUIDE_AUTHOR
            ? { "@type": "Person", name: GUIDE_AUTHOR.name, worksFor: { "@id": organizationRef["@id"] } }
            : organizationRef,
          publisher: organizationRef,
        })}
      />
    </>
  );
}

async function OtherGuideLink({ guide, href }: { guide: GuideKey; href: LocalizedHref }) {
  const t = await getTranslations(`guides.${guide}`);
  return (
    <Link href={href} className="inline-flex min-h-11 items-center font-semibold text-noir underline underline-offset-4">
      {t("title")}
    </Link>
  );
}
