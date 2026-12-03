import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { devisHref, type RayonKey } from "@/lib/rayons";

type Step = { title: string; text: string };

/** Les 4 étapes d'un projet MDD, numérotées, à la verticale. Aucune promesse chiffrée. */
export async function MddSteps() {
  const t = await getTranslations("sourcingPage.mdd");
  const steps = t.raw("steps") as Step[];
  return (
    <ol data-reveal aria-label={t("stepsLabel")} className="grid">
      {steps.map((step, index) => (
        <li key={step.title} className="relative flex gap-5 pb-8 last:pb-0">
          {/* Trait vertical entre deux étapes */}
          {index < steps.length - 1 && (
            <span aria-hidden="true" className="absolute bottom-0 left-5 top-12 w-px bg-gris-300" />
          )}
          <span
            aria-hidden="true"
            className="relative flex size-10 shrink-0 items-center justify-center rounded-full bg-noir font-display text-[1.0625rem] font-bold text-white"
          >
            {index + 1}
          </span>
          <div className="pt-1.5">
            <h3 className="type-h3">
              <span className="sr-only">{index + 1}. </span>
              {step.title}
            </h3>
            <p className="mt-1.5 text-gris-600">{step.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Section MDD de /sourcing (partie D4) : fond gris 100, texte à gauche, étapes à droite. */
export async function MddSection({ rayon }: { rayon?: RayonKey }) {
  const t = await getTranslations("sourcingPage.mdd");
  return (
    <section data-theme="gris" aria-labelledby="mdd-titre" className="section-y">
      <div className="container-bsa grid gap-12 lg:grid-cols-2 lg:gap-16">
        <div data-reveal>
          <p className="eyebrow">{t("eyebrow")}</p>
          <h2 id="mdd-titre" className="type-h2 mt-4">
            {t("title")}
          </h2>
          <p className="mt-5 type-lead text-gris-600">{t("text")}</p>
          <Link href={devisHref(rayon, "mdd")} className={`${buttonVariants({ variant: "principal" })} mt-8`}>
            {t("cta")}
            <ArrowRight aria-hidden="true" className="arrow-slide" />
          </Link>
        </div>
        <MddSteps />
      </div>
    </section>
  );
}
