import { getTranslations } from "next-intl/server";
import { SectionHead } from "@/components/ui/section-head";
import { ProductionGlobe } from "@/components/visuals/production-globe";

/**
 * « Où nous produisons » (partie D7) : le globe en noir et gris, France, Espagne et Portugal
 * mis en avant, et le texte validé.
 */
export async function OriginSection() {
  const t = await getTranslations("sourcingPage.origin");
  const g = await getTranslations("group");

  return (
    <section data-theme="clair" aria-labelledby="origine-titre" className="section-y">
      <div className="container-bsa grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
        <div>
          <SectionHead id="origine-titre" eyebrow={t("eyebrow")} title={t("title")} />
          <div data-reveal>
            <p className="mt-5 type-lead text-gris-600">{t("text")}</p>
            <ul className="mt-8 flex flex-wrap gap-2">
              {(["fr", "es", "pt"] as const).map((code) => (
                <li key={code} className="pill pill-static">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-noir" />
                  {g(`countries.${code}`)}
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="rounded-card border border-gris-200 bg-white p-6 md:p-10">
          <ProductionGlobe
            label={g("globeAlt")}
            countries={{ fr: g("countries.fr"), es: g("countries.es"), pt: g("countries.pt") }}
            className="mx-auto w-full max-w-[30rem]"
          />
        </div>
      </div>
    </section>
  );
}
