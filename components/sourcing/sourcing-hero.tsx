import { ArrowDown, ArrowRight, Check, Truck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ACCUEIL_SOURCING_IMAGE } from "@/components/home/hero-split";
import { buttonVariants } from "@/components/ui/button";
import { ArtDirectedMedia } from "@/components/visuals/art-directed-media";
import { Media } from "@/components/visuals/media";
import { getMedia } from "@/lib/media";
import { devisHref } from "@/lib/rayons";
import { cn } from "@/lib/utils";

type Stat = { value: string; label: string };

/** Photo 16:9 du premier écran (docs/images-a-generer.md, `sourcing-hero`). */
export const SOURCING_HERO_IMAGE = "/images/sourcing/hero.webp";

/**
 * Premier écran de /sourcing (partie D1, photo de la session 2 bis) : pleine largeur, 100svh moins
 * l'en-tête (min 640, max 880).
 * - ≥ 768 px : photo 16:9 du camion BSA (à droite), texte blanc à gauche sur un voile noir horizontal
 *   65 % → 0 % (à 60 % de la largeur) ; sous 1024 px, cadrage à 75 % pour garder le camion.
 * - < 768 px : photo 4:5 du camion, entière, qui porte le sur-titre et le titre (voile noir 55 % → 0 %
 *   du haut au milieu) ; le reste suit sur fond noir.
 * Carte de chiffres en bas à droite (desktop), sous les boutons (mobile).
 */
export async function SourcingHero() {
  const t = await getTranslations("sourcingPage.hero");
  const tc = await getTranslations("common");
  const ti = await getTranslations("images");
  const checks = t.raw("checks") as string[];
  const stats = t.raw("stats") as Stat[];
  const [wide, tall] = await Promise.all([getMedia(SOURCING_HERO_IMAGE), getMedia(ACCUEIL_SOURCING_IMAGE)]);
  const photo = Boolean(wide && tall);
  // Sans photo : emplacement sombre avec l'icône du camion (règle A2).

  return (
    <section
      id="premier-ecran"
      data-theme="sombre"
      aria-labelledby="sourcing-titre"
      className="relative grid grid-cols-[minmax(0,1fr)] overflow-hidden lg:block"
    >
      {/* Mobile : la photo 4:5, entière, en haut du premier écran ; desktop : sous tout le contenu */}
      <div className="relative aspect-[4/5] [grid-area:1/1] lg:absolute lg:inset-0 lg:aspect-auto">
        {photo ? (
          <ArtDirectedMedia
            slot="sourcing-hero"
            wide={wide}
            tall={tall}
            alt={ti("sourcingHero")}
            className="bg-noir"
            veilClassName="veil-haut lg:veil-gauche"
            imageClassName="object-[30%_100%] lg:object-[50%_55%]"
          />
        ) : (
          <Media
            slot="sourcing-hero"
            source={null}
            icon={Truck}
            tone="sombre"
            sizes="100vw"
            iconWrapClassName="items-end justify-end p-5 md:p-8 lg:items-center lg:pr-[8vw]"
            iconClassName="size-14 md:size-32 lg:size-64"
          />
        )}
      </div>

      <div className="container-bsa max-lg:contents lg:relative lg:flex lg:min-h-[clamp(640px,calc(100svh-var(--header-total)),880px)] lg:flex-col lg:pt-20 lg:pb-[184px]">
        <div className="relative max-w-[640px] self-start px-(--gutter) pt-10 [grid-area:1/1] md:pt-16 lg:p-0">
          <p className="eyebrow">{t("eyebrow")}</p>
          <h1 id="sourcing-titre" className="type-h1 mt-5">
            {t("title")}
          </h1>
        </div>

        <div className="relative flex flex-col px-(--gutter) pb-10 pt-6 md:pb-16 md:pt-8 lg:contents">
        <div className="max-w-[640px]">
          <p className="type-lead text-gris-400 lg:mt-5 lg:max-w-[26rem]">{t("lead")}</p>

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
            Mobile : pleine largeur sous les boutons, les 3 chiffres en lignes. */}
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
      </div>
    </section>
  );
}
