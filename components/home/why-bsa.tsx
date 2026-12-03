import { getTranslations } from "next-intl/server";
import { SectionHead } from "@/components/ui/section-head";

type Item = { title: string; text: string };

/** Pourquoi BSA : quatre arguments en cartes blanches. */
export async function WhyBsa() {
  const t = await getTranslations("why");
  const items = t.raw("items") as Item[];

  return (
    <section data-theme="gris" aria-labelledby="pourquoi-titre" className="section-y">
      <div className="container-bsa">
        <SectionHead id="pourquoi-titre" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
        <ul data-reveal className="mt-(--head-gap) grid gap-4 md:grid-cols-2">
          {items.map((item) => (
            <li key={item.title} className="rounded-card border border-gris-200 bg-white p-6 md:p-8">
              <h3 className="type-h3">{item.title}</h3>
              <p className="mt-3 text-gris-600">{item.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
