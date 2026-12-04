import { getTranslations } from "next-intl/server";
import { SectionHead } from "@/components/ui/section-head";
import { EuropeMap, ProductionCountryList } from "@/components/visuals/europe-map";
import { EuropeMapScope } from "@/components/visuals/europe-map-scope";

type Stat = { value: string; label: string; sub?: string };

/** Le groupe : qui est BSA, les chiffres validés, et la carte des pays de production. */
export async function GroupSection() {
  const t = await getTranslations("group");
  const m = await getTranslations("productionMap");
  const stats = t.raw("stats") as Stat[];

  return (
    <section id="groupe" data-theme="clair" aria-labelledby="groupe-titre" className="section-y">
      <div className="container-bsa grid items-start gap-12 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-7">
          <SectionHead id="groupe-titre" eyebrow={t("eyebrow")} title={t("title")} />
          <div data-reveal className="mt-6 grid gap-4 text-gris-600 md:type-lead">
            <p>{t("p1")}</p>
            <p>{t("p2")}</p>
          </div>

          <dl data-reveal className="mt-(--head-gap) grid grid-cols-2 gap-x-6 gap-y-8 border-t border-gris-200 pt-8 md:grid-cols-3">
            {stats.map((stat) => (
              <div key={`${stat.value}-${stat.label}`} className="flex flex-col-reverse justify-end">
                <dt className="mt-2 type-small text-gris-600">
                  {stat.label}
                  {stat.sub && <span className="mt-1 block">{stat.sub}</span>}
                </dt>
                <dd className="font-display text-[1.75rem] font-extrabold leading-8 tracking-[-0.02em] md:text-[2rem] md:leading-9">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <figure className="rounded-card border border-gris-200 bg-white p-6 lg:col-span-5">
          <EuropeMapScope>
            <EuropeMap className="mx-auto w-full max-w-[28rem]" />
            <figcaption className="mt-6 flex flex-col gap-3 border-t border-gris-200 pt-6">
              <span className="type-h3">{m("title")}</span>
              <span className="type-small text-gris-600">{m("text")}</span>
              <ProductionCountryList className="mt-2" />
            </figcaption>
          </EuropeMapScope>
        </figure>
      </div>
    </section>
  );
}
