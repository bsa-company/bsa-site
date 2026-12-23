import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";

type Stat = { value: string; label: string };

/**
 * Chiffres de l'univers Entreprises (session 3) : 4 colonnes (2 en mobile), même style que les chiffres de
 * l'accueil (Bricolage 800, 28 / 32 px ; légende 14 px gris 600). Bande blanche bordée, comme le bandeau des
 * marques, entre deux sections. Uniquement des chiffres validés (CLAUDE.md § 1).
 */
export async function EntreprisesStats() {
  const t = await getTranslations("entreprisesPage.stats");
  const stats = t.raw("items") as Stat[];

  return (
    <section data-theme="blanc" aria-label={t("label")} className="border-y border-gris-200">
      <div className="container-bsa">
        <dl data-reveal className="grid grid-cols-2 lg:grid-cols-4">
          {stats.map((stat, index) => (
            <div
              key={stat.value}
              className={cn(
                "flex flex-col-reverse justify-end py-8 md:py-12",
                index % 2 === 1 && "pl-5 md:pl-8",
                index % 2 === 1 && "border-l border-gris-200",
                index >= 2 && "border-t border-gris-200 lg:border-t-0",
                index === 2 && "lg:border-l lg:pl-8",
                index === 3 && "lg:pl-8",
              )}
            >
              <dt className="mt-2 type-small text-gris-600">{stat.label}</dt>
              <dd className="font-display text-[1.75rem] font-extrabold leading-8 tracking-[-0.02em] max-[22.49rem]:text-[1.5rem] md:text-[2rem] md:leading-9">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
