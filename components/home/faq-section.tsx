import { getLocale, getTranslations } from "next-intl/server";
import { Accordion, type AccordionItem } from "@/components/ui/accordion";
import { SectionHead } from "@/components/ui/section-head";
import { jsonLd } from "@/lib/seo";
import { isProductionSite, isTodo, phoneDisplay, site } from "@/lib/site";

/**
 * FAQ en accordéon (une seule réponse ouverte à la fois).
 * `namespace` : `faq` (accueil), `sourcingPage.faq` ou `entreprisesPage.faq`. Avec `structuredData`, ajoute le JSON-LD
 * FAQPage — uniquement pour les réponses validées (les réponses « TODO-RAPHY » en sont exclues).
 * Les questions sans réponse validée restent visibles sur la prévisualisation et sont masquées
 * en production (`NEXT_PUBLIC_SITE_ENV=production`).
 */
export async function FaqSection({
  namespace = "faq",
  structuredData = false,
}: {
  namespace?: "faq" | "sourcingPage.faq" | "entreprisesPage.faq";
  structuredData?: boolean;
}) {
  const t = await getTranslations(namespace);
  const locale = await getLocale();
  const fill = (text: string) => text.replace("{phone}", phoneDisplay(locale)).replace("{email}", site.email);
  const all = (t.raw("items") as AccordionItem[]).map((item) => ({ q: item.q, a: fill(item.a) }));
  const validated = all.filter((item) => !isTodo(item.a));
  const items = isProductionSite ? validated : all;
  if (items.length === 0) return null;

  return (
    <section id="faq" data-theme="clair" aria-labelledby="faq-titre" className="section-y">
      <div className="container-bsa">
        <SectionHead id="faq-titre" eyebrow={t("eyebrow")} title={t("title")} align="center" />
        <div data-reveal className="mx-auto mt-(--head-gap) max-w-[48rem]">
          <Accordion items={items} />
        </div>
      </div>
      {structuredData && validated.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            inLanguage: locale,
            mainEntity: validated.map((item) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
          })}
        />
      )}
    </section>
  );
}
