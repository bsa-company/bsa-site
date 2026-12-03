import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHead } from "@/components/ui/section-head";
import { Media } from "@/components/visuals/media";
import { getMedia } from "@/lib/media";
import { POLES } from "@/lib/rayons";

/** Entreprises : les trois pôles en cartes (partie B3) — emplacement clair (A2) puis titre et texte. */
export async function EntreprisesPoles() {
  const t = await getTranslations();
  const sources = await Promise.all(POLES.map((pole) => getMedia(pole.image)));

  return (
    <section data-theme="clair" aria-labelledby="poles-titre" className="pb-(--section-y)">
      <div className="container-bsa">
        <SectionHead
          id="poles-titre"
          eyebrow={t("entreprisesSection.eyebrow")}
          title={t("entreprisesSection.title")}
          lead={t("entreprisesSection.lead")}
          action={
            <Link href="/entreprises" className="link-all">
              {t("entreprisesSection.all")}
              <ArrowRight aria-hidden="true" className="arrow-slide size-4" />
            </Link>
          }
        />

        <ul data-reveal className="mt-(--head-gap) grid gap-4 md:grid-cols-3">
          {POLES.map((pole, index) => (
            <li key={pole.key}>
              <Link
                href="/entreprises"
                className="card-lift flex h-full flex-col overflow-hidden rounded-card border border-gris-200 bg-white"
              >
                <div className="relative aspect-[4/3] overflow-hidden">
                  <Media
                    slot={`entreprises-${pole.key}`}
                    source={sources[index]}
                    icon={pole.icon}
                    sizes="(min-width: 80rem) 420px, (min-width: 48rem) 33vw, 100vw"
                    zoom
                  />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <span className="eyebrow">{t(`poles.${pole.key}.tag`)}</span>
                  <div className="mt-3 flex items-start justify-between gap-3">
                    <h3 className="type-h3">{t(`poles.${pole.key}.title`)}</h3>
                    <ArrowRight aria-hidden="true" className="arrow-slide mt-1.5 size-4 shrink-0" />
                  </div>
                  <span className="mt-2 block type-small text-gris-600">{t(`poles.${pole.key}.text`)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
