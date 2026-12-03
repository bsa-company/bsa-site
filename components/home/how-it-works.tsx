import { FileText, MessageSquareText, PackageCheck, Search } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SectionHead } from "@/components/ui/section-head";

const ICONS = [MessageSquareText, Search, FileText, PackageCheck];

type Step = { title: string; text: string; chip: string };

/**
 * « Comment ça marche » en 4 étapes — une vraie séquence, d'où la numérotation.
 * TODO-RAPHY : faire valider le libellé des étapes par BSA.
 */
export async function HowItWorks() {
  const t = await getTranslations("steps");
  const steps = t.raw("items") as Step[];

  return (
    <section id="etapes" data-theme="gris" aria-labelledby="etapes-titre" className="section-y scroll-mt-(--sticky-h)">
      <div className="container-bsa">
        <SectionHead id="etapes-titre" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />

        <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => {
            const Icon = ICONS[index];
            return (
              <li
                key={step.title}
                className="flex flex-col rounded-2xl border border-line bg-white p-5 transition-[transform,box-shadow] duration-300 ease-(--ease-carte) hover:-translate-y-1 hover:shadow-carte"
              >
                <div className="relative flex h-32 items-center justify-center rounded-xl bg-gris">
                  <Icon aria-hidden="true" className="size-12 text-encre" strokeWidth={1.5} />
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-5 left-4 flex size-10 items-center justify-center rounded-[12px] bg-encre font-display text-[1.0625rem] font-extrabold text-white shadow-[0_0_0_4px_#fff]"
                  >
                    {index + 1}
                  </span>
                </div>
                <h3 className="title-s mt-8">
                  <span className="sr-only">{index + 1}. </span>
                  {step.title}
                </h3>
                <p className="mt-2 flex-1 type-small text-encre-2">{step.text}</p>
                <p className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-gris px-3 py-1.5 text-[0.78125rem] font-semibold text-encre">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-encre" />
                  {step.chip}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
