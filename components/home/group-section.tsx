import { getTranslations } from "next-intl/server";
import { SectionHead } from "@/components/ui/section-head";
import { MAP_NETWORK } from "@/components/visuals/network-map-data";

type Stat = { value: string; label: string; sub?: string };

/**
 * Le groupe : qui est BSA et les chiffres validés. Depuis la session 9, la carte n'est plus dans cette section :
 * elle est dans « Un réseau international », juste dessous (components/sourcing/network-section.tsx).
 */
export async function GroupSection() {
  const t = await getTranslations("group");
  // `{countries}` : nombre de pays de la carte du réseau, jamais écrit en dur (session 14).
  const stats = (t.raw("stats") as Stat[]).map((stat) => ({
    ...stat,
    value: stat.value.replace("{countries}", String(MAP_NETWORK.length)),
  }));

  return (
    <section id="groupe" data-theme="clair" aria-labelledby="groupe-titre" className="section-y">
      <div className="container-bsa grid items-start gap-(--head-gap) lg:grid-cols-12 lg:gap-8">
        <div className="lg:col-span-5">
          <SectionHead id="groupe-titre" eyebrow={t("eyebrow")} title={t("title")} />
          <div data-reveal className="mt-6 grid gap-4 text-gris-600 md:type-lead">
            <p>{t("p1")}</p>
            <p>{t("p2")}</p>
          </div>
        </div>

        <dl
          data-reveal
          className="grid grid-cols-2 gap-x-6 gap-y-8 border-t border-gris-200 pt-8 md:grid-cols-3 lg:col-span-7"
        >
          {stats.map((stat) => (
            <div key={`${stat.value}-${stat.label}`} className="flex flex-col-reverse justify-end">
              <dt className="mt-2 type-small text-gris-600">
                {stat.label}
                {stat.sub && <span className="mt-1 block">{stat.sub}</span>}
              </dt>
              <dd className="font-display text-[1.75rem] font-extrabold leading-8 tracking-[-0.02em] md:text-[2rem] md:leading-9">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
