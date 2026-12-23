import { getTranslations } from "next-intl/server";
import { SectionHead } from "@/components/ui/section-head";
import { NetworkCountryList, NetworkMaps } from "@/components/visuals/network-map";
import { MAP_NETWORK } from "@/components/visuals/network-map-data";
import { NetworkMapScope } from "@/components/visuals/network-map-scope";
import { cn } from "@/lib/utils";

/**
 * « Un réseau international » (session 9 ; 23 pays en session 12 ; deux cartes zoomées en session 13), même section
 * sur l'accueil et sur /sourcing : le texte validé au-dessus (720 px au plus), les deux cartes « Europe et Maghreb » et
 * « Asie » (32 px plus bas, 24 px sous 768 px), puis la liste des 23 pays (4 colonnes dès 1024 px, 3 de 768 à
 * 1023 px, 2 en dessous).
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
            <p className="mt-5 type-lead text-gris-600">{t("text", { countries: MAP_NETWORK.length })}</p>
          </div>
        </div>
        <NetworkMaps className="mt-6 md:mt-8" />
        <div data-reveal className="mt-8 md:mt-10">
          <NetworkCountryList />
        </div>
      </NetworkMapScope>
    </section>
  );
}
