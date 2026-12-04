import { ArrowRight, Building2, Check, Phone } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ACCUEIL_ENTREPRISES_IMAGE } from "@/components/home/hero-split";
import { buttonVariants } from "@/components/ui/button";
import { ArtDirectedMedia } from "@/components/visuals/art-directed-media";
import { Media } from "@/components/visuals/media";
import { getMedia } from "@/lib/media";
import { mailtoHref, phoneDisplay, site } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Photo 16:9 du premier écran (docs/images-a-generer.md, `entreprises-hero`). */
const ENTREPRISES_HERO_IMAGE = "/images/entreprises/hero.webp";

/**
 * Premier écran de l'univers Entreprises, en attendant la page complète (session 3).
 * - Avec photo : produits NOVA à droite, texte NOIR à gauche sur la zone claire (voile blanc 40 % → 0 %
 *   derrière le texte), boutons du fond clair. Sous 1280 px (le bloc « Bientôt » allonge l'écran et la
 *   photo 16:9 serait trop agrandie), photo 4:5 entière qui porte le titre, le reste dessous.
 * - Sans photo : emplacement sombre (règle A2), textes blancs.
 */
export async function ComingSoonHero() {
  const t = await getTranslations();
  const locale = await getLocale();
  const checks = t.raw("hero.entreprises.checks") as string[];
  const [wide, tall] = await Promise.all([getMedia(ENTREPRISES_HERO_IMAGE), getMedia(ACCUEIL_ENTREPRISES_IMAGE)]);
  const photo = Boolean(wide && tall);

  return (
    <section
      id="premier-ecran"
      data-theme={photo ? "gris" : "sombre"}
      aria-labelledby="univers-titre"
      className="relative grid grid-cols-[minmax(0,1fr)] overflow-hidden xl:block"
    >
      <div className="relative aspect-[4/5] [grid-area:1/1] lg:aspect-square xl:absolute xl:inset-0 xl:aspect-auto">
        {photo ? (
          <ArtDirectedMedia
            slot="entreprises-hero"
            wide={wide}
            tall={tall}
            alt={t("images.entreprisesHero")}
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
            iconWrapClassName="items-end justify-end p-5 md:p-8 lg:items-center lg:pr-[8vw]"
            iconClassName="size-14 md:size-32 lg:size-64"
          />
        )}
      </div>

      <div className="container-bsa max-xl:contents xl:relative xl:flex xl:min-h-[clamp(640px,calc(100svh-var(--header-total)),880px)] xl:flex-col xl:pb-10 xl:pt-20">
        <div className="relative max-w-[640px] self-start px-(--gutter) pt-10 [grid-area:1/1] md:pt-16 xl:p-0">
          <p className="eyebrow">{t("common.forCompanies")}</p>
          <h1 id="univers-titre" className="type-h1 mt-5">
            {t("soon.entreprises.title")}
          </h1>
        </div>

        <div className="relative flex flex-col px-(--gutter) pb-10 pt-6 md:pb-16 md:pt-8 xl:contents">
          <div className="max-w-[640px]">
            <p className="type-lead text-fg-muted xl:mt-5 xl:max-w-[26rem]">{t("soon.entreprises.lead")}</p>

            <div className="mt-8 flex flex-col gap-3 md:flex-row">
              <a
                href={mailtoHref(t("common.quoteSubjectEntreprises"))}
                className={cn(buttonVariants({ variant: photo ? "principal" : "principalSombre" }), "w-full md:w-auto")}
              >
                {t("common.quote")}
                <ArrowRight aria-hidden="true" className="arrow-slide" />
              </a>
              <a
                href={site.phone.href}
                className={cn(buttonVariants({ variant: photo ? "secondaire" : "secondaireSombre" }), "w-full md:w-auto")}
              >
                <Phone aria-hidden="true" />
                {phoneDisplay(locale)}
              </a>
            </div>
          </div>

          <div className="mt-auto grid gap-3 pt-12">
            <p
              className={cn(
                "w-fit rounded-pill px-3 py-1 text-[0.75rem] font-semibold uppercase leading-5 tracking-[0.12em]",
                photo ? "bg-noir text-white" : "bg-white text-noir",
              )}
            >
              {t("soon.badge")}
            </p>
            <ul
              className={cn(
                "grid max-w-[34rem] gap-2 rounded-box border p-5 type-small",
                photo
                  ? "border-noir/10 bg-[rgb(255_255_255/0.92)] backdrop-blur-[12px]"
                  : "border-white/12 bg-white/6",
              )}
            >
              {checks.map((check) => (
                <li key={check} className="flex gap-2.5">
                  <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2.5} />
                  {check}
                </li>
              ))}
              <li className={cn("mt-1 border-t pt-3 text-fg-muted", photo ? "border-noir/10" : "border-white/12")}>
                {t("soon.note")}
              </li>
            </ul>
            <div className="mt-3 flex flex-wrap gap-x-6 type-small">
              <Link href="/" className="inline-flex min-h-11 items-center text-fg-muted underline-offset-4 hover:text-fg hover:underline">
                {t("soon.back")}
              </Link>
              <Link href="/sourcing" className="inline-flex min-h-11 items-center text-fg-muted underline-offset-4 hover:text-fg hover:underline">
                {t("soon.entreprises.other")}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
