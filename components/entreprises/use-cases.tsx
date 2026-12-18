import { ArrowRight, CalendarDays, Gift, Handshake, MonitorSmartphone, Store, UserPlus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { SectionHead } from "@/components/ui/section-head";
import { poleByKey, poleHref } from "@/lib/rayons";
import type { LocalizedHref } from "@/lib/seo";

type Item = { title: string; text: string };

/** Les 6 cas d'usage et la page de chacun (cahier des pages, C2 bloc 7). */
const USES: { icon: typeof UserPlus; href: (locale: Locale) => LocalizedHref }[] = [
  { icon: UserPlus, href: () => "/entreprises/kits-d-accueil" },
  { icon: CalendarDays, href: () => "/entreprises/seminaires-et-evenements" },
  { icon: Store, href: () => "/entreprises/salons-professionnels" },
  { icon: Gift, href: () => "/entreprises/cadeaux-de-fin-d-annee" },
  { icon: Handshake, href: () => "/entreprises/cadeaux-d-affaires" },
  { icon: MonitorSmartphone, href: (locale) => poleHref(poleByKey("tech")!, locale) },
];

/**
 * Cas d'usage (/entreprises) : cartes blanches bordées (1 px gris 200, arrondi 16 px, padding 28 px), icône Lucide de
 * 28 px, H3 et 2 lignes. Session 12 : 6 cartes (3 colonnes desktop, 2 en tablette, 1 en mobile), chacune un lien vers
 * sa page : le lien du titre couvre toute la carte.
 */
export async function UseCases() {
  const t = await getTranslations("entreprisesPage.uses");
  const locale = (await getLocale()) as Locale;
  const items = t.raw("items") as Item[];

  return (
    <section data-theme="gris" aria-labelledby="usages-titre" className="section-y">
      <div className="container-bsa">
        <SectionHead id="usages-titre" eyebrow={t("eyebrow")} title={t("title")} />
        <ul data-reveal className="mt-(--head-gap) grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item, index) => {
            const { icon: Icon, href } = USES[index];
            return (
              <li key={item.title} className="relative flex flex-col rounded-card border border-gris-200 bg-white p-7">
                <Icon aria-hidden="true" className="size-7" strokeWidth={1.5} />
                <h3 className="type-h3 mt-6">
                  <Link
                    href={href(locale)}
                    className="flex items-start justify-between gap-3 transition-colors duration-200 after:absolute after:inset-0 after:rounded-card hover:text-gris-600"
                  >
                    {item.title}
                    <ArrowRight aria-hidden="true" className="arrow-slide mt-1.5 size-4 shrink-0" />
                  </Link>
                </h3>
                <p className="mt-2 type-small text-gris-600">{item.text}</p>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
