import { getTranslations } from "next-intl/server";
import { SectionHead } from "@/components/ui/section-head";
import { EuropeMap, ProductionCountryList } from "@/components/visuals/europe-map";
import { EuropeMapScope } from "@/components/visuals/europe-map-scope";

/**
 * « Où nous produisons » (partie D7) : la carte de l'Europe, les 8 pays de production validés en noir,
 * le texte validé et la liste des pays (liée à la carte au survol).
 */
export async function OriginSection() {
  const t = await getTranslations("sourcingPage.origin");

  return (
    <section data-theme="clair" aria-labelledby="origine-titre" className="section-y">
      <EuropeMapScope className="container-bsa grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <SectionHead id="origine-titre" eyebrow={t("eyebrow")} title={t("title")} />
          <div data-reveal>
            <p className="mt-5 type-lead text-gris-600">{t("text")}</p>
            <ProductionCountryList className="mt-8 max-w-[26rem]" />
          </div>
        </div>
        <div className="rounded-card border border-gris-200 bg-white p-6 md:p-10">
          <EuropeMap className="mx-auto w-full max-w-[30rem]" />
        </div>
      </EuropeMapScope>
    </section>
  );
}
