import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { SectionHead } from "@/components/ui/section-head";
import { Media } from "@/components/visuals/media";
import { getMedia } from "@/lib/media";
import { RAYONS, RAYONS_CARTES, RAYONS_PASTILLES, rayonHref, type RayonKey } from "@/lib/rayons";
import { cn } from "@/lib/utils";

/** Cartes de la première ligne, dès 1024 px. */
const FIRST_ROW = 5;

/**
 * Cadrage dès 1024 px : première ligne plus haute que large (rogne les côtés), seconde plus large que haute dès
 * 1280 px (rogne le bas, jamais le haut des produits).
 */
const OBJECT_POSITION: Partial<Record<RayonKey, string>> = {
  salee: "lg:object-[85%_0]",
  sucree: "lg:object-[70%_0]",
  boissons: "lg:object-[85%_0]",
  aperitif: "lg:object-[80%_0]",
  cafe: "lg:object-[80%_0]",
  hygiene: "lg:object-[90%_0]",
  beaute: "lg:object-[75%_0]",
  entretien: "lg:object-[60%_0]",
  jouets: "lg:object-top",
};

/**
 * Grille des rayons (parties B2 et D3, revue en session 15) : 9 cartes sans trou ; toute la carte mène à la page du
 * rayon. Dessous : pastilles MDD et One Shot.
 * - Dès 1024 px : 5 cartes puis 4, toutes de 288 px de haut (grille de 20 colonnes) ; de 768 à 1023 px : 3 × 3 cartes
 *   carrées ; sous 768 px : 2 colonnes en 4:5, la dernière carte (seule sur sa ligne) en pleine largeur, 5:4.
 * - Avec photo : titre H3 BLANC en bas à gauche, sur un voile noir 0 % (à 45 % de la hauteur) → 60 % (bas) ;
 *   pas de bordure ; au survol, montée de 4 px et zoom de la photo à 1,04 (600 ms).
 * - Sans photo : emplacement clair avec l'icône du rayon, bordure gris 200, titre noir.
 */
export async function RayonsGrid({
  id,
  eyebrow,
  title,
  lead,
  action,
  moreLabel,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  lead?: string;
  action?: ReactNode;
  moreLabel?: string;
}) {
  const t = await getTranslations("rayons");
  const ti = await getTranslations("images.rayons");
  const locale = (await getLocale()) as Locale;
  const cartes = RAYONS.filter((rayon) => RAYONS_CARTES.includes(rayon.key));
  const pastilles = RAYONS.filter((rayon) => RAYONS_PASTILLES.includes(rayon.key));
  const sources = await Promise.all(cartes.map((rayon) => getMedia(rayon.image)));

  return (
    <section id={id} data-theme="clair" aria-labelledby="rayons-titre" className="section-y">
      <div className="container-bsa">
        <SectionHead id="rayons-titre" eyebrow={eyebrow} title={title} lead={lead} action={action} />

        <ul data-reveal className="mt-(--head-gap) grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-20">
          {cartes.map((rayon, index) => {
            const source = sources[index];
            const isWideMobile = index === cartes.length - 1 && cartes.length % 2 === 1;
            return (
              <li
                key={rayon.key}
                className={cn(index < FIRST_ROW ? "lg:col-span-4" : "lg:col-span-5", isWideMobile && "max-md:col-span-2")}
              >
                <Link
                  href={rayonHref(rayon, locale)}
                  className={cn(
                    "relative flex items-end overflow-hidden rounded-card md:aspect-square lg:aspect-auto lg:h-72",
                    isWideMobile ? "aspect-[5/4]" : "aspect-[4/5]",
                    source ? "card-photo" : "card-lift border border-gris-200",
                  )}
                >
                  <Media
                    slot={`rayon-${rayon.key}`}
                    source={source}
                    icon={rayon.icon}
                    alt={ti(rayon.key)}
                    sizes={`(min-width: 64rem) 308px, (min-width: 48rem) 31vw, ${isWideMobile ? "calc(100vw - 40px)" : "44vw"}`}
                    veil="carte"
                    zoom
                    imageClassName={cn(isWideMobile && "max-md:object-top", OBJECT_POSITION[rayon.key])}
                    iconClassName="size-12 md:size-16"
                  />
                  <div
                    className={cn(
                      "relative flex w-full items-end justify-between gap-2 p-4 md:p-5",
                      source ? "text-white max-[22.5rem]:veil-texte" : "text-noir",
                    )}
                  >
                    <h3 className={cn("type-h3", source && "text-on-photo")}>{t(rayon.key)}</h3>
                    <ArrowRight aria-hidden="true" className="arrow-slide mb-1 size-4 shrink-0" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          {moreLabel && <span className="mr-1 type-small text-gris-600">{moreLabel}</span>}
          <ul className="flex flex-wrap gap-3">
            {pastilles.map((rayon) => (
              <li key={rayon.key}>
                <Link href={rayonHref(rayon, locale)} className="pill">
                  <rayon.icon aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  {t(rayon.key)}
                  <ArrowRight aria-hidden="true" className="arrow-slide size-4" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
