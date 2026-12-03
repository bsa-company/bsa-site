import { ArrowDown, ArrowRight, Check, Truck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Media } from "@/components/visuals/media";
import { getMedia } from "@/lib/media";
import { devisHref } from "@/lib/rayons";
import { cn } from "@/lib/utils";

type Stat = { value: string; label: string };

/** Fichier attendu pour la future photo (docs/images-a-generer.md, `sourcing-hero`). */
export const SOURCING_HERO_IMAGE = "/images/sourcing/hero.webp";

/**
 * Premier écran de /sourcing (partie D1) : pleine largeur, 100svh moins l'en-tête (min 640, max 880),
 * emplacement sombre avec icône camion (future photo : semi-remorque ou conteneur BSA ouvert).
 * Contenu à gauche (640 px max) ; carte de chiffres en bas à droite (desktop), sous les boutons (mobile).
 */
export async function SourcingHero() {
  const t = await getTranslations("sourcingPage.hero");
  const tc = await getTranslations("common");
  const checks = t.raw("checks") as string[];
  const stats = t.raw("stats") as Stat[];
  const source = await getMedia(SOURCING_HERO_IMAGE);

  return (
    <section id="premier-ecran" data-theme="sombre" aria-labelledby="sourcing-titre" className="relative overflow-hidden">
      <Media
        slot="sourcing-hero"
        source={source}
        icon={Truck}
        tone="sombre"
        sizes="100vw"
        preload
        veil
        iconWrapClassName="items-start justify-end p-5 md:p-8 lg:items-center lg:pr-[8vw]"
        iconClassName="size-14 md:size-32 lg:size-64"
      />

      <div className="container-bsa relative flex min-h-[clamp(640px,calc(100svh-var(--header-total)),880px)] flex-col pb-10 pt-20 md:pt-24 lg:pt-20 lg:pb-[184px]">
        <div className="max-w-[640px]">
          <p className="eyebrow">{t("eyebrow")}</p>
          <h1 id="sourcing-titre" className="type-h1 mt-5">
            {t("title")}
          </h1>
          <p className="mt-5 type-lead text-gris-400">{t("lead")}</p>

          <div className="mt-8 flex flex-col gap-3 md:flex-row">
            <Link href={devisHref()} className={cn(buttonVariants({ variant: "principalSombre" }), "w-full md:w-auto")}>
              {tc("quote")}
              <ArrowRight aria-hidden="true" className="arrow-slide" />
            </Link>
            <a href="#rayons" className={cn(buttonVariants({ variant: "secondaireSombre" }), "w-full md:w-auto")}>
              {t("cta")}
              <ArrowDown aria-hidden="true" />
            </a>
          </div>
        </div>

        {/* Carte de chiffres (D1) : blanc à 92 %, flou 12 px, arrondi 16 px, padding 20 × 24 px,
            3 colonnes séparées par 1 px gris 200 ; chiffres Bricolage 800 32 px, légendes 13 px gris 600.
            Mobile : pleine largeur sous les boutons, les 3 chiffres en lignes (32 px ne tiennent pas en 3 colonnes). */}
        <dl
          aria-label={t("statsLabel")}
          data-theme="clair"
          className="mt-8 grid rounded-card bg-[rgb(255_255_255/0.92)] px-6 py-5 text-noir backdrop-blur-[12px] lg:absolute lg:bottom-12 lg:right-(--gutter) lg:mt-0 lg:grid-cols-[repeat(3,auto)] lg:px-0 xl:right-[max(var(--gutter),calc((100vw-80rem)/2))]"
        >
          {stats.map((stat, index) => (
            <div
              key={`${stat.value}-${stat.label}`}
              className={cn(
                "flex flex-col-reverse justify-end py-3 first:pt-0 last:pb-0 lg:px-6 lg:py-0",
                index > 0 && "border-t border-gris-200 lg:border-l lg:border-t-0",
              )}
            >
              <dt className="mt-1 text-[0.8125rem] leading-[1.125rem] text-gris-600">{stat.label}</dt>
              <dd className="whitespace-nowrap font-display text-[2rem] font-extrabold leading-9 tracking-[-0.02em]">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>

        <ul className="mt-8 grid max-w-[640px] gap-2 type-small">
          {checks.map((check) => (
            <li key={check} className="flex items-start gap-2.5">
              <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2.5} />
              {check}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
