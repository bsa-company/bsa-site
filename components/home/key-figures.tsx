import { getLocale, getTranslations } from "next-intl/server";
import { DrumWord, Odometer } from "@/components/motion/odometer";
import { SectionHeading } from "@/components/ui/section-heading";

type Figure =
  | { key: "years" | "countries" | "quote"; kind: "number"; value: number; suffix?: string; sr: string }
  | { key: "factories" | "clients" | "employees"; kind: "word" };

/**
 * Chiffres clés — uniquement les chiffres validés.
 * Présentés comme un tableau des départs : chaque case indique à quel univers le chiffre se rapporte.
 */
export async function KeyFigures() {
  const t = await getTranslations("figures");
  const locale = await getLocale();
  const fr = locale === "fr";

  const figures: Figure[] = [
    { key: "years", kind: "number", value: 20, suffix: "+", sr: fr ? "Plus de 20" : "More than 20" },
    { key: "factories", kind: "word" },
    { key: "countries", kind: "number", value: 3, sr: "3" },
    { key: "clients", kind: "word" },
    { key: "quote", kind: "number", value: 48, suffix: " h", sr: fr ? "48 heures" : "48 hours" },
    { key: "employees", kind: "word" },
  ];

  return (
    <section data-theme="nuit" aria-labelledby="chiffres-titre" className="section-y relative overflow-hidden">
      <div className="container-bsa relative">
        <SectionHeading id="chiffres-titre" title={t("title")} lead={t("lead")} />

        <dl className="mt-14 grid border-l border-t border-line sm:grid-cols-2 lg:mt-20 lg:grid-cols-3">
          {figures.map((figure) => (
            <div
              key={figure.key}
              className="relative flex min-h-44 flex-col justify-between gap-6 border-b border-r border-line p-6 lg:min-h-60 lg:p-8"
            >
              <dt className="order-2 max-w-[24ch] type-small text-fg-muted lg:type-body">
                {t(`items.${figure.key}.label`)}
                <span className="tag-mark absolute right-4 top-4 text-tint-ink lg:right-6 lg:top-6">
                  <span className="sr-only"> (</span>
                  {t(`items.${figure.key}.scope`)}
                  <span className="sr-only">)</span>
                </span>
              </dt>
              <dd className="order-1 whitespace-nowrap pt-6 font-display text-[clamp(2.5rem,1.45rem+2.3vw,3.5rem)] leading-none">
                {figure.kind === "number" ? (
                  <Odometer value={figure.value} suffix={figure.suffix} label={figure.sr} />
                ) : (
                  <DrumWord word={t(`items.${figure.key}.value`)} />
                )}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
