import { ArrowRight, Building2, Check, Phone } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Media } from "@/components/visuals/media";
import { getMedia } from "@/lib/media";
import { mailtoHref, phoneDisplay, site } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Fichier attendu pour la future photo (docs/images-a-generer.md, `entreprises-hero`). */
const ENTREPRISES_HERO_IMAGE = "/images/entreprises/hero.webp";

/**
 * Premier écran de l'univers Entreprises, en attendant la page complète (session 3) :
 * emplacement sombre (règle A2), gros titre, boutons, lignes cochées.
 */
export async function ComingSoonHero() {
  const t = await getTranslations();
  const locale = await getLocale();
  const checks = t.raw("hero.entreprises.checks") as string[];
  const source = await getMedia(ENTREPRISES_HERO_IMAGE);

  return (
    <section id="premier-ecran" data-theme="sombre" aria-labelledby="univers-titre" className="relative overflow-hidden">
      <Media
        slot="entreprises-hero"
        source={source}
        icon={Building2}
        tone="sombre"
        sizes="100vw"
        preload
        veil
        iconWrapClassName="items-start justify-end p-5 md:p-8 lg:items-center lg:pr-[8vw]"
        iconClassName="size-14 md:size-32 lg:size-64"
      />

      <div className="container-bsa relative flex min-h-[clamp(640px,calc(100svh-var(--header-total)),880px)] flex-col pb-10 pt-20 md:pt-24 lg:pt-20">
        <div className="max-w-[640px]">
          <p className="eyebrow">{t("common.forCompanies")}</p>
          <h1 id="univers-titre" className="type-h1 mt-5">
            {t("soon.entreprises.title")}
          </h1>
          <p className="mt-5 type-lead text-gris-400">{t("soon.entreprises.lead")}</p>

          <div className="mt-8 flex flex-col gap-3 md:flex-row">
            <a
              href={mailtoHref(t("common.quoteSubjectEntreprises"))}
              className={cn(buttonVariants({ variant: "principalSombre" }), "w-full md:w-auto")}
            >
              {t("common.quote")}
              <ArrowRight aria-hidden="true" className="arrow-slide" />
            </a>
            <a href={site.phone.href} className={cn(buttonVariants({ variant: "secondaireSombre" }), "w-full md:w-auto")}>
              <Phone aria-hidden="true" />
              {phoneDisplay(locale)}
            </a>
          </div>
        </div>

        <div className="mt-auto grid gap-3 pt-12">
          <p className="w-fit rounded-pill bg-white px-3 py-1 text-[0.75rem] font-semibold uppercase leading-5 tracking-[0.12em] text-noir">
            {t("soon.badge")}
          </p>
          <ul className="grid max-w-[34rem] gap-2 rounded-box border border-white/12 bg-white/6 p-5 type-small">
            {checks.map((check) => (
              <li key={check} className="flex gap-2.5">
                <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2.5} />
                {check}
              </li>
            ))}
            <li className="mt-1 border-t border-white/12 pt-3 text-gris-400">{t("soon.note")}</li>
          </ul>
          <div className="mt-3 flex flex-wrap gap-x-6 type-small">
            <Link href="/" className="inline-flex min-h-11 items-center text-gris-400 underline-offset-4 hover:text-white hover:underline">
              {t("soon.back")}
            </Link>
            <Link href="/sourcing" className="inline-flex min-h-11 items-center text-gris-400 underline-offset-4 hover:text-white hover:underline">
              {t("soon.entreprises.other")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
