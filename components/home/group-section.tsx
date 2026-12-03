import { getTranslations } from "next-intl/server";
import { ScrollWords } from "@/components/motion/scroll-words";
import { ProductionGlobe } from "@/components/visuals/production-globe";

/** Qui est BSA : le manifeste du groupe, révélé au défilement, et la carte de production. */
export async function GroupSection() {
  const t = await getTranslations("group");

  return (
    <section id="groupe" data-theme="brume" aria-labelledby="groupe-titre" className="section-y scroll-mt-(--header-h)">
      <div className="container-bsa">
        <p className="mb-8 flex items-center gap-3 type-small text-fg-muted">
          <span aria-hidden="true" className="rule-gradient block w-12" />
          {t("label")}
        </p>
        <ScrollWords
          as="h2"
          id="groupe-titre"
          text={t("manifesto")}
          className="max-w-[24ch] text-[clamp(2.125rem,1.3rem+3.6vw,5rem)] leading-[1.04] text-fg"
        />

        <div className="mt-16 grid items-center gap-12 lg:mt-24 lg:grid-cols-12 lg:gap-8">
          <div className="grid max-w-xl gap-6 type-lead text-fg-muted lg:col-span-5">
            <p>{t("p1")}</p>
            <p>{t("p2")}</p>
          </div>

          <figure className="relative lg:col-span-6 lg:col-start-7">
            <ProductionGlobe
              label={t("globeAlt")}
              countries={{ fr: t("countries.fr"), es: t("countries.es"), pt: t("countries.pt") }}
              className="mx-auto w-full max-w-[34rem]"
            />
            <figcaption className="mx-auto mt-4 flex max-w-[34rem] flex-col gap-1 border-t border-line pt-4 sm:flex-row sm:items-baseline sm:justify-between">
              <span className="font-display type-display-s">{t("globeTitle")}</span>
              <span className="type-small text-fg-muted">{t("globeCaption")}</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
