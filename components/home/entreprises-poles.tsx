import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { SectionHead } from "@/components/ui/section-head";
import { PhotoSlot } from "@/components/visuals/photo-slot";
import { POLES } from "@/lib/rayons";

/** Entreprises : les trois pôles en grandes cartes photo. */
export async function EntreprisesPoles() {
  const t = await getTranslations();

  return (
    <section data-theme="clair" aria-labelledby="poles-titre" className="pb-(--section-y)">
      <div className="container-bsa">
        <SectionHead
          id="poles-titre"
          eyebrow={t("entreprisesSection.eyebrow")}
          title={t("entreprisesSection.title")}
          lead={t("entreprisesSection.lead")}
          action={
            <Link href="/entreprises" className="link-all inline-flex items-center gap-1.5">
              {t("entreprisesSection.all")}
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          }
        />

        <ul className="mt-7 grid gap-3 md:grid-cols-3">
          {POLES.map((pole) => (
            <li key={pole.key}>
              <Link
                href="/entreprises"
                className="group relative flex aspect-[4/3] flex-col justify-between overflow-hidden rounded-xl p-5 text-white transition-[transform,box-shadow] duration-300 ease-(--ease-carte) hover:-translate-y-1 hover:shadow-carte md:aspect-[5/4] lg:aspect-[4/3]"
              >
                <PhotoSlot
                  slot={`entreprises-${pole.key}`}
                  tone={pole.tone}
                  sizes="(min-width: 48rem) 33vw, 100vw"
                  imageClassName="transition-transform duration-500 ease-(--ease-carte) group-hover:scale-105"
                />
                <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
                <span className="relative w-fit rounded-[6px] bg-white px-2.5 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.12em] text-encre">
                  {t(`poles.${pole.key}.tag`)}
                </span>
                <span className="relative">
                  <span className="block font-display text-[1.75rem] font-extrabold leading-tight tracking-[-0.02em] md:text-[1.875rem]">
                    {t(`poles.${pole.key}.title`)}
                  </span>
                  <span className="mt-1.5 block max-w-[38ch] text-[0.875rem] text-white/85">
                    {t(`poles.${pole.key}.text`)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
