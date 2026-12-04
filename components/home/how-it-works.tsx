import { FileText, MessageSquareText, PackageCheck, Search, Stamp, Truck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SectionHead } from "@/components/ui/section-head";
import { isProductionSite, isTodo } from "@/lib/site";

const ICONS = [MessageSquareText, Search, FileText, PackageCheck];
/** Entreprises : besoin → sélection et maquettes à votre logo → devis → livraison. */
const ICONS_ENTREPRISES = [MessageSquareText, Stamp, FileText, Truck];

type Step = { title: string; text: string; chip: string };

/**
 * « Comment ça marche » en 4 étapes — une vraie séquence, d'où la numérotation.
 * `namespace` : `steps` (accueil, libellés validés par BSA), `sourcingPage.steps` ou `entreprisesPage.steps`.
 * Règle A10 : « 48 h » n'apparaît qu'à l'étape 3, une seule fois.
 * Une pastille encore « TODO-RAPHY » (délai de livraison Entreprises) est masquée en production.
 */
export async function HowItWorks({
  namespace = "steps",
  theme = "gris",
}: {
  namespace?: "steps" | "sourcingPage.steps" | "entreprisesPage.steps";
  theme?: "gris" | "clair";
}) {
  const t = await getTranslations(namespace);
  const steps = t.raw("items") as Step[];
  const icons = namespace === "entreprisesPage.steps" ? ICONS_ENTREPRISES : ICONS;

  return (
    <section id="etapes" data-theme={theme} aria-labelledby="etapes-titre" className="section-y">
      <div className="container-bsa">
        <SectionHead id="etapes-titre" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />

        <ol data-reveal className="mt-(--head-gap) grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {steps.map((step, index) => {
            const Icon = icons[index];
            return (
              <li key={step.title} className="flex flex-col rounded-card border border-gris-200 bg-white p-6">
                <div className="flex items-center justify-between">
                  <span
                    aria-hidden="true"
                    className="flex size-10 items-center justify-center rounded-field bg-noir font-display text-[1.0625rem] font-bold text-white"
                  >
                    {index + 1}
                  </span>
                  <Icon aria-hidden="true" className="size-7 text-gris-400" strokeWidth={1.5} />
                </div>
                <h3 className="type-h3 mt-6">
                  <span className="sr-only">{index + 1}. </span>
                  {step.title}
                </h3>
                <p className="mt-2 flex-1 type-small text-gris-600">{step.text}</p>
                {!(isProductionSite && isTodo(step.chip)) && (
                  <p className="mt-6 inline-flex w-fit items-center gap-2 rounded-pill bg-gris-100 px-3 py-1.5 text-[0.8125rem] font-semibold">
                    <span aria-hidden="true" className="size-1.5 rounded-full bg-noir" />
                    {step.chip}
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
