import { ArrowRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { Media } from "@/components/visuals/media";
import { getMedia } from "@/lib/media";
import { POLES, poleHref, type PoleKey } from "@/lib/rayons";
import { cn } from "@/lib/utils";

/**
 * Les trois pôles en cartes photo (accueil : carrées ; /entreprises : 4:5, en grand) ; chaque carte mène à la page
 * de son pôle. 3 colonnes desktop, 1 en mobile.
 * - Avec photo : titre H3 BLANC en bas à gauche sur le voile `carte`, sans bordure ; 2 lignes de texte (14 px,
 *   gris 600) sous la photo ; au survol, montée de 4 px et zoom à 1,04 (600 ms).
 * - Sans photo : emplacement clair (A2) dans une carte bordée, puis sur-titre, titre et texte.
 */
export async function PoleCards({
  aspect = "square",
  exclude,
  className,
}: {
  aspect?: "square" | "portrait";
  /** Pôle à ne pas afficher (page d'un pôle : « les autres pôles »). */
  exclude?: PoleKey;
  className?: string;
}) {
  const t = await getTranslations();
  const locale = (await getLocale()) as Locale;
  const poles = POLES.filter((pole) => pole.key !== exclude);
  const sources = await Promise.all(poles.map((pole) => getMedia(pole.image)));

  return (
    <ul data-reveal className={cn("grid gap-4 md:grid-cols-3", exclude && "md:grid-cols-2", className)}>
      {poles.map((pole, index) => {
        const source = sources[index];
        const media = (
          <Media
            slot={`entreprises-${pole.key}`}
            source={source}
            icon={pole.icon}
            alt={t(`images.poles.${pole.key}`)}
            sizes={
              exclude
                ? "(min-width: 80rem) 624px, (min-width: 48rem) 47vw, calc(100vw - 40px)"
                : "(min-width: 80rem) 416px, (min-width: 48rem) 31vw, calc(100vw - 40px)"
            }
            veil="carte"
            zoom
          />
        );
        const href = poleHref(pole, locale);
        return (
          <li key={pole.key}>
            {source ? (
              <Link href={href} className="card-photo flex h-full flex-col">
                <div
                  className={cn(
                    "relative flex items-end overflow-hidden rounded-card",
                    aspect === "portrait" ? "aspect-[4/5]" : "aspect-square",
                  )}
                >
                  {media}
                  <div className="relative flex w-full items-end justify-between gap-3 p-5 text-white md:p-6">
                    <h3 className="type-h3 text-on-photo">{t(`poles.${pole.key}.title`)}</h3>
                    <ArrowRight aria-hidden="true" className="arrow-slide mb-1 size-4 shrink-0" />
                  </div>
                </div>
                <span className="mt-4 block type-small text-gris-600">
                  <span className="font-semibold text-noir">{t(`poles.${pole.key}.tag`)}</span>
                  <span aria-hidden="true"> · </span>
                  {t(`poles.${pole.key}.text`)}
                </span>
              </Link>
            ) : (
              <Link
                href={href}
                className="card-lift flex h-full flex-col overflow-hidden rounded-card border border-gris-200 bg-white"
              >
                <div className="relative aspect-[4/3] overflow-hidden">{media}</div>
                <div className="flex flex-1 flex-col p-6">
                  <span className="eyebrow">{t(`poles.${pole.key}.tag`)}</span>
                  <div className="mt-3 flex items-start justify-between gap-3">
                    <h3 className="type-h3">{t(`poles.${pole.key}.title`)}</h3>
                    <ArrowRight aria-hidden="true" className="arrow-slide mt-1.5 size-4 shrink-0" />
                  </div>
                  <span className="mt-2 block type-small text-gris-600">{t(`poles.${pole.key}.text`)}</span>
                </div>
              </Link>
            )}
          </li>
        );
      })}
    </ul>
  );
}
