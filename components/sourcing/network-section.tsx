import { getTranslations } from "next-intl/server";
import { SectionHead } from "@/components/ui/section-head";
import { NetworkCountryList, NetworkMap } from "@/components/visuals/network-map";
import { NetworkMapScope } from "@/components/visuals/network-map-scope";
import { cn } from "@/lib/utils";

/**
 * « Un réseau international » (session 9), même section sur l'accueil et sur /sourcing : le texte validé et la liste
 * des 11 pays au-dessus (720 px au plus), puis la carte de l'Europe à l'Asie sur toute la largeur du conteneur.
 * BSA achète à des fournisseurs qui produisent dans ces pays : jamais « nous produisons ».
 * « Chine » et « Vietnam » n'apparaissent QUE dans cette section (jamais dans la partie Entreprises).
 */
export async function NetworkSection({ className }: { className?: string }) {
  const t = await getTranslations("networkMap");

  return (
    <section id="reseau" data-theme="clair" aria-labelledby="reseau-titre" className={cn("section-y", className)}>
      <NetworkMapScope className="container-bsa">
        <div className="max-w-[720px]">
          <SectionHead id="reseau-titre" eyebrow={t("eyebrow")} title={t("title")} />
          <div data-reveal>
            <p className="mt-5 type-lead text-gris-600">{t("text")}</p>
            <NetworkCountryList className="mt-8 max-w-[26rem]" />
          </div>
        </div>
        <NetworkMap className="mt-(--head-gap) w-full" />
      </NetworkMapScope>
    </section>
  );
}
