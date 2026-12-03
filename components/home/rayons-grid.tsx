import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHead } from "@/components/ui/section-head";
import { PhotoSlot } from "@/components/visuals/photo-slot";
import { RAYONS, RAYONS_PASTILLES, RAYONS_VIGNETTES } from "@/lib/rayons";

/** Sourcing : grille de rayons 4 × 2 en grandes vignettes photo, puis les autres rayons en pastilles. */
export async function RayonsGrid() {
  const t = await getTranslations();
  const vignettes = RAYONS.filter((rayon) => RAYONS_VIGNETTES.includes(rayon.key));
  const pastilles = RAYONS.filter((rayon) => RAYONS_PASTILLES.includes(rayon.key));

  return (
    <section data-theme="clair" aria-labelledby="rayons-titre" className="section-y">
      <div className="container-bsa">
        <SectionHead
          id="rayons-titre"
          eyebrow={t("rayonsSection.eyebrow")}
          title={t("rayonsSection.title")}
          lead={t("rayonsSection.lead")}
          action={
            <Link href="/sourcing" className="link-all inline-flex items-center gap-1.5">
              {t("rayonsSection.all")}
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          }
        />

        <ul className="mt-7 grid grid-cols-2 gap-2.5 md:gap-3 lg:grid-cols-4">
          {vignettes.map((rayon) => (
            <li key={rayon.key}>
              <Link
                href="/sourcing"
                className="group relative flex aspect-square items-end overflow-hidden rounded-xl p-3.5 text-white transition-[transform,box-shadow] duration-300 ease-(--ease-carte) hover:-translate-y-1 hover:shadow-carte md:p-4"
              >
                <PhotoSlot
                  slot={`rayon-${rayon.key}`}
                  tone={rayon.tone}
                  sizes="(min-width: 64rem) 25vw, 50vw"
                  imageClassName="transition-transform duration-500 ease-(--ease-carte) group-hover:scale-105"
                />
                <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-transparent" />
                <span className="relative flex items-center gap-2 font-display text-[1.0625rem] font-extrabold leading-tight tracking-[-0.015em] md:text-[1.1875rem]">
                  {t(`rayons.${rayon.key}`)}
                  <ArrowRight
                    aria-hidden="true"
                    className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <ul className="mt-3 flex flex-wrap gap-2">
          {pastilles.map((rayon) => (
            <li key={rayon.key}>
              <Link href="/sourcing" className="pill">
                {t(`rayons.${rayon.key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
