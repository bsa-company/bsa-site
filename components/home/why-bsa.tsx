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
        <ul className="mt-8 grid gap-3 md:grid-cols-2">
          {items.map((item) => (
            <li key={item.title} className="rounded-xl border border-line bg-white p-6 md:p-7">
              <h3 className="title-m">{item.title}</h3>
              <p className="mt-3 max-w-[56ch] type-small text-encre-2 md:type-body">{item.text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
