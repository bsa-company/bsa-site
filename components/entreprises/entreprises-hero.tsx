import { ArrowDown, ArrowRight, Building2, Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { ArtDirectedMedia } from "@/components/visuals/art-directed-media";
import { Media } from "@/components/visuals/media";
import { ACCUEIL_ENTREPRISES_IMAGE, getMedia } from "@/lib/media";
import { cn } from "@/lib/utils";

/** Photo 16:9 du premier écran (docs/images-a-generer.md, `entreprises-hero`). */
const ENTREPRISES_HERO_IMAGE = "/images/entreprises/hero.webp";

/**
 * Premier écran de /entreprises (session 3), même construction que celui de /sourcing :
 * - ≥ 1280 px : photo 16:9 des produits NOVA (à droite), texte NOIR à gauche sur le mur clair (voile blanc
 *   40 % → 0 %), boutons du fond clair ; le secondaire reçoit un fond blanc à 92 % sur la photo (règle A11).
 *   Pas avant 1280 px : de 1024 à 1279 px, le chapeau chevauche la pochette et le titre touche la doudoune
 *   (vérifié en FR et en EN, session 3).
 * - < 1280 px : photo 4:5 (carrée dès 768 px) qui porte le sur-titre et le titre ; le reste suit sur le fond uni.
 * Hauteur desktop : 100svh moins l'en-tête (640 à 880 px).
 */
export async function EntreprisesHero() {
  const t = await getTranslations("entreprisesPage.hero");
  const tc = await getTranslations("common");
  const ti = await getTranslations("images");
  const checks = t.raw("checks") as string[];
  const [wide, tall] = await Promise.all([getMedia(ENTREPRISES_HERO_IMAGE), getMedia(ACCUEIL_ENTREPRISES_IMAGE)]);
  const photo = Boolean(wide && tall);

  return (
    <section
      id="premier-ecran"
      data-theme={photo ? "gris" : "sombre"}
      aria-labelledby="entreprises-titre"
      className="relative grid grid-cols-[minmax(0,1fr)] overflow-hidden xl:block"
    >
      <div className="relative aspect-[4/5] [grid-area:1/1] md:aspect-square xl:absolute xl:inset-0 xl:aspect-auto">
        {photo ? (
          <ArtDirectedMedia
            slot="entreprises-hero"
            wide={wide}
            tall={tall}
            alt={ti("entreprisesHero")}
            breakpoint={1280}
            className="bg-gris-100"
            veilClassName="veil-blanc-haut xl:veil-blanc-gauche"
            imageClassName="object-[50%_100%] xl:object-[50%_60%]"
          />
        ) : (
          <Media
            slot="entreprises-hero"
            source={null}
            icon={Building2}
            tone="sombre"
            sizes="100vw"
            iconWrapClassName="items-end justify-end p-5 md:p-8 xl:items-center xl:pr-[8vw]"
            iconClassName="size-14 md:size-32 xl:size-64"
          />
        )}
      </div>

      <div className="container-bsa max-xl:contents xl:relative xl:flex xl:min-h-[clamp(640px,calc(100svh-var(--header-total)),880px)] xl:flex-col xl:justify-center xl:py-16">
        <div className="relative max-w-[640px] self-start px-(--gutter) pt-10 [grid-area:1/1] md:pt-16 xl:max-w-[34rem] xl:p-0">
          <p className="eyebrow">{t("eyebrow")}</p>
          <h1 id="entreprises-titre" className="type-h1 mt-5">
            {t("title")}
          </h1>
        </div>

        <div className="relative flex flex-col px-(--gutter) pb-10 pt-6 md:pb-16 md:pt-8 xl:contents">
          <div className="max-w-[640px]">
            <p className="type-lead text-fg-muted xl:mt-5 xl:max-w-[26rem]">{t("lead")}</p>

            <div className="mt-8 flex flex-col gap-3 md:flex-row">
              <Link
                href="/entreprises/votre-logo"
                className={cn(buttonVariants({ variant: photo ? "principal" : "principalSombre" }), "w-full md:w-auto")}
              >
                {tc("tryLogo")}
                <ArrowRight aria-hidden="true" className="arrow-slide" />
              </Link>
              <a
                href="#devis"
                className={cn(
                  buttonVariants({ variant: photo ? "secondaire" : "secondaireSombre" }),
                  "w-full md:w-auto",
                  photo && "bg-[rgb(255_255_255/0.92)]",
                )}
              >
                {tc("quote")}
                <ArrowDown aria-hidden="true" />
              </a>
            </div>
          </div>

          <ul aria-label={t("checksLabel")} className="mt-8 grid max-w-[640px] gap-2 type-small">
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
