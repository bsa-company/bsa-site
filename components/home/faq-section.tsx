import { getLocale, getTranslations } from "next-intl/server";
import { Accordion, type AccordionItem } from "@/components/ui/accordion";
import { SectionHead } from "@/components/ui/section-head";
import { jsonLd } from "@/lib/seo";
import { phoneDisplay, site } from "@/lib/site";

/**
 * FAQ en accordéon (une seule réponse ouverte à la fois).
 * `namespace` : `faq` (accueil) ou `sourcingPage.faq`. Avec `structuredData`, ajoute le JSON-LD
 * FAQPage — uniquement pour les réponses validées (les réponses « TODO-RAPHY » en sont exclues).
 */
export async function FaqSection({
  namespace = "faq",
  structuredData = false,
}: {
  namespace?: "faq" | "sourcingPage.faq";
  structuredData?: boolean;
}) {
  const t = await getTranslations(namespace);
  const locale = await getLocale();
  const fill = (text: string) => text.replace("{phone}", phoneDisplay(locale)).replace("{email}", site.email);
  const items = (t.raw("items") as AccordionItem[]).map((item) => ({ q: item.q, a: fill(item.a) }));
  const validated = items.filter((item) => !item.a.startsWith("TODO-RAPHY"));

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
