import { CalendarDays, Gift, MonitorSmartphone, UserPlus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { SectionHead } from "@/components/ui/section-head";

const ICONS = [UserPlus, CalendarDays, Gift, MonitorSmartphone];

type Item = { title: string; text: string };

/**
 * Cas d'usage (/entreprises, session 3) : 4 cartes blanches bordées (1 px gris 200, arrondi 16 px, padding 28 px),
 * icône Lucide de 28 px, H3 et 2 lignes. 4 colonnes desktop, 2 en tablette, 1 en mobile.
 */
export async function UseCases() {
  const t = await getTranslations("entreprisesPage.uses");
  const items = t.raw("items") as Item[];

  return (
    <section data-theme="gris" aria-labelledby="usages-titre" className="section-y">
      <div className="container-bsa">
        <SectionHead id="usages-titre" eyebrow={t("eyebrow")} title={t("title")} />
        <ul data-reveal className="mt-(--head-gap) grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {items.map((item, index) => {
            const Icon = ICONS[index];
            return (
              <li key={item.title} className="flex flex-col rounded-card border border-gris-200 bg-white p-7">
                <Icon aria-hidden="true" className="size-7" strokeWidth={1.5} />
                <h3 className="type-h3 mt-6">{item.title}</h3>
                <p className="mt-2 type-small text-gris-600">{item.text}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
