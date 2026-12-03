import { getTranslations } from "next-intl/server";
import { SectionHead } from "@/components/ui/section-head";
import { ProductionGlobe } from "@/components/visuals/production-globe";

type Stat = { value: string; label: string; sub?: string };

/** Le groupe : qui est BSA, les chiffres validés, et le globe de production (noir et gris). */
export async function GroupSection() {
  const t = await getTranslations("group");
  const stats = t.raw("stats") as Stat[];

  return (
    <section id="groupe" data-theme="clair" aria-labelledby="groupe-titre" className="section-y scroll-mt-(--sticky-h)">
      <div className="container-bsa grid items-start gap-10 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-7">
          <SectionHead id="groupe-titre" eyebrow={t("eyebrow")} title={t("title")} />
          <div className="mt-5 grid max-w-[38rem] gap-4 text-encre-2 lg:type-lead">
            <p>{t("p1")}</p>
            <p>{t("p2")}</p>
          </div>

          <dl className="mt-10 grid grid-cols-2 gap-x-6 gap-y-8 border-t border-line pt-8 sm:grid-cols-3">
            {stats.map((stat) => (
              <div key={`${stat.value}-${stat.label}`} className="flex flex-col-reverse justify-end">
                <dt className="mt-1.5 type-small text-encre-2">
                  {stat.label}
                  {stat.sub && <span className="mt-1 block text-[0.78125rem] text-encre-2">{stat.sub}</span>}
                </dt>
                <dd className="font-display text-[1.75rem] font-extrabold leading-none tracking-[-0.02em] md:text-[2.125rem]">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <figure className="rounded-3xl border border-line bg-white p-5 lg:col-span-5 lg:mt-2">
          <ProductionGlobe
            label={t("globeAlt")}
            countries={{ fr: t("countries.fr"), es: t("countries.es"), pt: t("countries.pt") }}
            className="mx-auto w-full max-w-[28rem]"
          />
          <figcaption className="mt-4 flex flex-col gap-3 border-t border-line pt-4">
            <span className="title-m">{t("globeTitle")}</span>
            <span className="type-small text-encre-2">{t("globeCaption")}</span>
            <span className="flex flex-wrap gap-2">
              {(["fr", "es", "pt"] as const).map((code) => (
                <span key={code} className="pill">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-encre" />
                  {t(`countries.${code}`)}
                </span>
              ))}
            </span>
          </figcaption>
        </figure>
      </div>
    </section>
  );
}
