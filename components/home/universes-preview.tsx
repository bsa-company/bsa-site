import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { DoorReveal } from "@/components/motion/door-reveal";
import { Marquee } from "@/components/motion/marquee";
import { buttonVariants } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { BrandedObjects } from "@/components/visuals/branded-objects";
import { CartonStack } from "@/components/visuals/carton-stack";
import { mailtoHref } from "@/lib/site";
import { cn } from "@/lib/utils";

const SOURCING_OFFERS = ["products", "mdd", "oneshot"] as const;
const ENTREPRISES_OFFERS = ["logo", "supplies", "tech"] as const;

/** Petit cadre du logo, utilisé comme séparateur dans les bandeaux */
function FrameMark() {
  return <span className="block size-2.5 border border-current opacity-60" />;
}

export async function UniversesPreview() {
  const t = await getTranslations();

  return (
    <section data-theme="brume" aria-labelledby="univers-titre" className="section-y pb-0">
      <div className="container-bsa">
        <SectionHeading id="univers-titre" title={t("universes.title")} lead={t("universes.lead")} />
      </div>

      <div className="mt-14 grid gap-4 lg:mt-20 lg:gap-6">
        {/* ---------------- Sourcing ---------------- */}
        <DoorReveal>
          <article data-theme="nuit" aria-labelledby="apercu-sourcing" className="relative overflow-hidden">
            <div className="container-bsa grid gap-12 py-16 lg:grid-cols-12 lg:gap-8 lg:py-24">
              <div className="flex flex-col lg:col-span-6">
                <p className="type-small text-fg-muted">{t("common.forRetailers")}</p>
                <h3 id="apercu-sourcing" className="stencil mt-3 type-display-l">
                  {t("common.sourcing")}
                </h3>
                <p className="mt-6 max-w-lg type-lead">{t("universes.sourcing.lead")}</p>

                <ul className="mt-10 grid gap-0 border-t border-line">
                  {SOURCING_OFFERS.map((key) => (
                    <li key={key} className="grid gap-1 border-b border-line py-5 sm:grid-cols-[13rem_1fr] sm:gap-6">
                      <h4 className="font-sans type-body font-semibold">
                        {t(`universes.sourcing.offers.${key}.title`)}
                      </h4>
                      <p className="type-small text-fg-muted">{t(`universes.sourcing.offers.${key}.text`)}</p>
                    </li>
                  ))}
                </ul>

                <div className="mt-10 flex flex-wrap gap-3">
                  <Link href="/sourcing" className={buttonVariants({ variant: "solid", size: "lg" })}>
                    {t("universes.sourcing.cta")}
                  </Link>
                  <a
                    href={mailtoHref(t("common.quoteSubjectSourcing"))}
                    className={buttonVariants({ variant: "frame", size: "lg" })}
                  >
                    {t("common.quote")}
                  </a>
                </div>
              </div>

              <div className="relative min-h-[22rem] overflow-hidden rounded-xs lg:col-span-6 lg:min-h-0">
                <div data-door-parallax className="absolute inset-0">
                  <CartonStack slot="accueil-apercu-sourcing" idPrefix="apercu-cs" />
                </div>
              </div>
            </div>

            <Marquee
              label={t("common.sourcing")}
              items={t.raw("universes.sourcing.marquee") as string[]}
              separator={<FrameMark />}
              className="border-t border-line py-6 font-display type-display-s text-tint-ink"
            />
          </article>
        </DoorReveal>

        {/* ---------------- Entreprises ---------------- */}
        <DoorReveal>
          <article data-theme="lumiere" data-panel aria-labelledby="apercu-entreprises" className="relative overflow-hidden">
            <div className="container-bsa grid gap-12 py-16 lg:grid-cols-12 lg:gap-8 lg:py-24">
              <div
                className={cn(
                  "relative order-2 min-h-[20rem] overflow-hidden rounded-xs lg:order-1 lg:col-span-6 lg:min-h-0",
                  "bg-[radial-gradient(80%_70%_at_55%_40%,#ffffff_0%,#f3ecfb_55%,#e7dcf5_100%)]",
                )}
              >
                <div className="absolute left-1/2 top-[44%] aspect-[1.42] w-[92%] max-w-[40rem] -translate-x-1/2 -translate-y-1/2">
                  <BrandedObjects
                    slot="accueil-apercu-entreprises"
                    idPrefix="apercu-bo"
                    logoLabel={t("common.yourLogo")}
                  />
                </div>
              </div>

              <div className="order-1 flex flex-col lg:order-2 lg:col-span-5 lg:col-start-8">
                <p className="type-small text-fg-muted">{t("common.forCompanies")}</p>
                <h3 id="apercu-entreprises" className="stencil mt-3 type-display-l">
                  {t("common.entreprises")}
                </h3>
                <p className="mt-6 max-w-lg type-lead">{t("universes.entreprises.lead")}</p>

                <ul className="mt-10 grid border-t border-line">
                  {ENTREPRISES_OFFERS.map((key) => (
                    <li key={key} className="grid gap-1 border-b border-line py-5">
                      <h4 className="font-sans type-body font-semibold">
                        {t(`universes.entreprises.offers.${key}.title`)}
                      </h4>
                      <p className="type-small text-fg-muted">{t(`universes.entreprises.offers.${key}.text`)}</p>
                    </li>
                  ))}
                </ul>

                <div className="mt-10 flex flex-wrap gap-3">
                  <Link href="/entreprises" className={buttonVariants({ variant: "solid", size: "lg" })}>
                    {t("universes.entreprises.cta")}
                  </Link>
                  <a
                    href={mailtoHref(t("common.quoteSubjectEntreprises"))}
                    className={buttonVariants({ variant: "frame", size: "lg" })}
                  >
                    {t("common.quote")}
                  </a>
                </div>
              </div>
            </div>

            <Marquee
              reverse
              label={t("common.entreprises")}
              items={t.raw("universes.entreprises.marquee") as string[]}
              separator={<FrameMark />}
              className="border-t border-line py-6 font-display type-display-s text-tint-ink"
            />
          </article>
        </DoorReveal>
      </div>
    </section>
  );
}
