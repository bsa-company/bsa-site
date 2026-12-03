import { getTranslations } from "next-intl/server";
import { SectionHeading } from "@/components/ui/section-heading";

const KEYS = ["network", "brand", "speed", "experience"] as const;

/** Pourquoi BSA : quatre arguments. Pas une suite d'étapes, donc pas de numérotation. */
export async function WhyBsa() {
  const t = await getTranslations("why");

  return (
    <section data-theme="lumiere" aria-labelledby="pourquoi-titre" className="section-y">
      <div className="container-bsa grid gap-12 lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-4">
          <SectionHeading
            id="pourquoi-titre"
            title={t("title")}
            lead={t("lead")}
            className="lg:sticky lg:top-[calc(var(--header-h)+3rem)]"
          />
        </div>

        <ul className="lg:col-span-7 lg:col-start-6">
          {KEYS.map((key, index) => (
            <li
              key={key}
              className="grid gap-4 border-t border-line py-10 first:border-t-0 first:pt-0 sm:grid-cols-[11rem_1fr] sm:gap-8 lg:py-14"
            >
              {index === 0 && <span aria-hidden="true" className="rule-gradient block sm:col-span-2" />}
              <p className="tag-mark pt-1.5 text-tint-ink">{t(`items.${key}.proof`)}</p>
              <div>
                <h3 className="type-display-s">{t(`items.${key}.title`)}</h3>
                <p className="mt-4 max-w-[52ch] text-fg-muted">{t(`items.${key}.text`)}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
