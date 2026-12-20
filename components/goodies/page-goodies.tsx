import { ArrowRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import {
  AbsentLine,
  CardGrid,
  GoodiesCta,
  ObjectCard,
  OrderSteps,
  PhotoHero,
  PriceBlock,
  entreprisesCrumbs,
  linkUnderline,
} from "@/components/goodies/blocs";
import { PoleCards } from "@/components/entreprises/pole-cards";
import { FaqSection } from "@/components/home/faq-section";
import { buttonVariants } from "@/components/ui/button";
import { SectionHead } from "@/components/ui/section-head";
import { getCatalogue, listedFamilies, listedObjects } from "@/lib/goodies/catalogue";
import { familyName } from "@/lib/goodies/format";
import { devisEntreprisesHref, poleByKey, poleHref } from "@/lib/rayons";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";

type Family = { name: string; items: string[] };

/** Techniques de marquage confirmées par Raphaël (point 4) : vide tant qu'il n'a pas répondu. */
const TECHNIQUES: { technique: { fr: string; en: string }; objets: { fr: string; en: string } }[] = [];

/**
 * Page goodies (cahier des pages, C3) : /entreprises/goodies, /en/business/promotional-products (ancienne page
 * Personnalisation, 301 depuis /entreprises/personnalisation). Rendue par la route des pôles (pôle `logo`).
 */
export async function GoodiesPage() {
  const t = await getTranslations("goodies");
  const tc = await getTranslations("goodiesCommun");
  const tp = await getTranslations("polePages.logo");
  const tpp = await getTranslations("polePages");
  const locale = (await getLocale()) as Locale;
  const catalogue = await getCatalogue();
  const logo = poleByKey("logo")!;
  const crumbs = await entreprisesCrumbs({ name: t("crumb"), href: poleHref(logo, locale) });

  return (
    <>
      <PhotoHero
        crumbs={crumbs}
        eyebrow={t("eyebrow")}
        title={t("title")}
        lead={t("lead")}
        primary={{ label: tc("buttons.catalogueCouleurs"), href: "/entreprises/catalogue-a-vos-couleurs" }}
        secondary={{ label: tc("buttons.quote"), href: devisEntreprisesHref("logo") }}
      />

      {/* ---------- Les familles de produits ---------- */}
      <section data-theme="clair" aria-labelledby="familles-titre" className="section-y">
        <div className="container-bsa">
          <h2 id="familles-titre" className="type-h2" data-reveal>
            {t("familiesTitle")}
          </h2>

          {catalogue ? (
            <div className="mt-(--head-gap) grid gap-16">
              {listedFamilies(catalogue).map((family) => {
                const objects = listedObjects(catalogue, family.slug).slice(0, 4);
                const name = familyName(family, locale);
                const href = { pathname: "/entreprises/catalogue/[famille]" as const, params: { famille: family.slug } };
                return (
                  <div key={family.slug}>
                    <h3 className="type-h3">
                      <Link href={href} className="hover:text-gris-600">
                        {name}
                      </Link>
                    </h3>
                    <CardGrid className="mt-6 lg:grid-cols-4">
                      {objects.map((object, index) => (
                        <li key={object.ref}>
                          <ObjectCard object={object} heading="h4" eager={index < 3 && family.slug === listedFamilies(catalogue)[0]?.slug} />
                        </li>
                      ))}
                    </CardGrid>
                    <Link href={href} className={cn(linkUnderline, "mt-4")}>
                      {t("seeCount", { count: family.count, famille: name })}
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            <div data-reveal className="mt-(--head-gap) grid gap-x-8 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
              {(tp.raw("families") as Family[]).map((family) => (
                <div key={family.name}>
                  <h3 className="type-h3">{family.name}</h3>
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {family.items.map((item) => (
                      <li key={item} className="pill pill-static">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          <div data-reveal className="mt-12 grid gap-2">
            <AbsentLine variant="short" size="small" />
            <Link href="/entreprises/catalogue" className={linkUnderline}>
              {tc("buttons.viewWholeCatalogue")}
            </Link>
          </div>

          {/* ---------- « Essayez avec votre logo. » (aperçu du configurateur, gardé) ---------- */}
          <div
            data-theme="sombre"
            data-reveal
            className="grain relative mt-16 flex flex-col gap-8 overflow-hidden rounded-card p-8 md:flex-row md:items-end md:justify-between md:p-12"
          >
            <div>
              <p className="eyebrow">{tp("tryEyebrow")}</p>
              <h3 className="type-h2 mt-4">{tp("tryTitle")}</h3>
              <p className="mt-4 type-lead text-gris-400">{tp("tryText")}</p>
            </div>
            <Link href="/entreprises/votre-logo" className={cn(buttonVariants({ variant: "principalSombre" }), "w-full md:w-auto")}>
              {tp("tryCta")}
              <ArrowRight aria-hidden="true" className="arrow-slide" />
            </Link>
          </div>
        </div>
      </section>

      <OrderSteps flushTop />
      <PriceBlock catalogue={catalogue} flushTop />

      {/* ---------- Techniques de marquage ---------- */}
      <section id="marquage" data-theme="clair" aria-labelledby="marquage-titre" className="pb-(--section-y)">
        <div className="container-bsa">
          <SectionHead id="marquage-titre" eyebrow={t("marquage.eyebrow")} title={t("marquage.title")} />
          <div data-reveal className="mt-(--head-gap) max-w-3xl">
            <p className="type-lead text-gris-600">{t("marquage.text")}</p>
            {TECHNIQUES.length > 0 && (
              <table className="mt-6 w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-gris-200 type-small text-gris-600">
                    <th scope="col" className="py-3 pr-4 font-semibold">{t("marquage.colTechnique")}</th>
                    <th scope="col" className="py-3 font-semibold">{t("marquage.colObjets")}</th>
                  </tr>
                </thead>
                <tbody>
                  {TECHNIQUES.map((row) => (
                    <tr key={row.technique.fr} className="border-b border-gris-200">
                      <th scope="row" className="py-3 pr-4 font-semibold">{row.technique[locale]}</th>
                      <td className="py-3 text-gris-600">{row.objets[locale]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </section>

      <FaqSection namespace="faqGoodies.goodies" itemsKey="faqGoodies.items" structuredData flushTop />
      <GoodiesCta />

      {/* ---------- Les autres pôles ---------- */}
      <section data-theme="clair" aria-labelledby="autres-poles-titre" className="pb-(--section-y)">
        <div className="container-bsa">
          <h2 id="autres-poles-titre" className="type-h2">
            {tpp("others")}
          </h2>
          <PoleCards exclude="logo" className="mt-(--head-gap)" />
        </div>
      </section>
    </>
  );
}
