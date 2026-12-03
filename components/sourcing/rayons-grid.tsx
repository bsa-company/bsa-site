import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { SectionHead } from "@/components/ui/section-head";
import { Media } from "@/components/visuals/media";
import { getMedia } from "@/lib/media";
import { RAYONS, RAYONS_CARTES, RAYONS_PASTILLES, rayonHref } from "@/lib/rayons";
import { cn } from "@/lib/utils";

/**
 * Grille des rayons (parties B2 et D3) : 8 cartes (4 colonnes desktop, 2 en tablette et en mobile),
 * ratio 1:1 (4:5 en mobile), emplacement clair avec l'icône du rayon, titre H3 noir en bas à gauche
 * avec une flèche ; toute la carte mène à la page du rayon. Dessous : pastilles MDD et One Shot.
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
  const locale = (await getLocale()) as Locale;
  const cartes = RAYONS.filter((rayon) => RAYONS_CARTES.includes(rayon.key));
  const pastilles = RAYONS.filter((rayon) => RAYONS_PASTILLES.includes(rayon.key));
  const sources = await Promise.all(cartes.map((rayon) => getMedia(rayon.image)));

  return (
    <section id={id} data-theme="clair" aria-labelledby="rayons-titre" className="section-y">
      <div className="container-bsa">
        <SectionHead id="rayons-titre" eyebrow={eyebrow} title={title} lead={lead} action={action} />

        <ul data-reveal className="mt-(--head-gap) grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
          {cartes.map((rayon, index) => {
            const source = sources[index];
            return (
              <li key={rayon.key}>
                <Link
                  href={rayonHref(rayon, locale)}
                  className="card-lift relative flex aspect-[4/5] items-end overflow-hidden rounded-card border border-gris-200 md:aspect-square"
                >
                  <Media
                    slot={`rayon-${rayon.key}`}
                    source={source}
                    icon={rayon.icon}
                    sizes="(min-width: 80rem) 320px, (min-width: 64rem) 25vw, 50vw"
                    veil
                    zoom
                    iconClassName="size-12 md:size-16"
                  />
                  <div
                    className={cn(
                      "relative flex w-full items-end justify-between gap-2 p-4 md:p-5",
                      source ? "text-white" : "text-noir",
                    )}
                  >
                    <h3 className="type-h3">{t(rayon.key)}</h3>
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
