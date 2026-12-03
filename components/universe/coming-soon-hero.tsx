import { ArrowRight, Check, Phone } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { PhotoSlot } from "@/components/visuals/photo-slot";
import { HERO_TONES } from "@/lib/rayons";
import { mailtoHref, phoneDisplay, site } from "@/lib/site";
import { cn } from "@/lib/utils";

type Stat = { value: string; label: string };

/**
 * Premier écran d'un univers, en attendant les pages complètes (sessions suivantes) :
 * photo pleine largeur, voile sombre, gros titre, boutons, lignes cochées et carte de chiffres.
 */
export async function ComingSoonHero({ universe }: { universe: "sourcing" | "entreprises" }) {
  const t = await getTranslations();
  const locale = await getLocale();
  const checks = t.raw(`hero.${universe}.checks`) as string[];
  const stats = t.raw(`hero.${universe}.stats`) as Stat[];
  const isSourcing = universe === "sourcing";

  return (
    <section aria-labelledby="univers-titre" className="relative overflow-hidden bg-encre text-white">
      <PhotoSlot
        slot={isSourcing ? "sourcing-hero" : "entreprises-hero"}
        tone={HERO_TONES[universe]}
        priority
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[linear-gradient(90deg,rgb(8_9_14/0.8)_0%,rgb(8_9_14/0.5)_55%,rgb(8_9_14/0.15)_100%),linear-gradient(0deg,rgb(8_9_14/0.5)_0%,rgb(8_9_14/0)_45%)]"
      />

      <div className="container-bsa relative flex min-h-[clamp(36rem,calc(100svh-10.4rem),48rem)] flex-col py-10 md:py-12">
        <p className="eyebrow text-white">{isSourcing ? t("common.forRetailers") : t("common.forCompanies")}</p>
        <h1 id="univers-titre" className="title-xl mt-4 max-w-[14ch]">
          {t(`soon.${universe}.title`)}
        </h1>
        <p className="mt-4 max-w-[34rem] type-lead text-white/86">{t(`soon.${universe}.lead`)}</p>

        <div className="mt-7 flex flex-wrap gap-2.5">
          <a
            href={mailtoHref(isSourcing ? t("common.quoteSubjectSourcing") : t("common.quoteSubjectEntreprises"))}
            className={buttonVariants({ variant: "blanc" })}
          >
            {t("common.quote")}
            <ArrowRight aria-hidden="true" />
          </a>
          <a href={site.phone.href} className={buttonVariants({ variant: "contourBlanc" })}>
            <Phone aria-hidden="true" />
            {phoneDisplay(locale)}
          </a>
        </div>

        <div className="mt-auto flex flex-col gap-3 pt-10 md:flex-row md:items-end md:justify-between">
          <div className="grid gap-3">
            <p className="inline-flex w-fit items-center gap-2 rounded-sm bg-white px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-encre">
              {t("soon.badge")}
            </p>
            <ul className="grid max-w-[30rem] gap-1.5 rounded-lg bg-[rgb(8_9_14/0.44)] p-4 text-[0.90625rem] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.13)] backdrop-blur-md">
              {checks.map((check) => (
                <li key={check} className="flex gap-2.5">
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2.6} />
                  {check}
                </li>
              ))}
              <li className="mt-1 border-t border-white/15 pt-2 text-white/80">{t("soon.note")}</li>
            </ul>
          </div>
          <dl className="hidden gap-8 rounded-lg bg-[rgb(8_9_14/0.44)] px-6 py-4 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.13)] backdrop-blur-md md:flex">
            {stats.map((stat) => (
              <div key={stat.label} className="flex flex-col-reverse">
                <dt className="mt-1.5 text-[0.78125rem] font-semibold text-white/80">{stat.label}</dt>
                <dd className="font-display text-[1.875rem] font-extrabold leading-none tracking-[-0.02em]">
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-6 flex flex-wrap gap-x-6 gap-y-2 type-small">
          <Link href="/" className="text-white/80 underline-offset-4 hover:text-white hover:underline">
            {t("soon.back")}
          </Link>
          <Link
            href={isSourcing ? "/entreprises" : "/sourcing"}
            className={cn("text-white/80 underline-offset-4 hover:text-white hover:underline")}
          >
            {t(`soon.${universe}.other`)}
          </Link>
        </div>
      </div>
    </section>
  );
}
