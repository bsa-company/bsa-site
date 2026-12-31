import Image from "next/image";
import { Blocks } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { Media } from "@/components/visuals/media";
import { TOY_BRANDS, toyLogoSize } from "@/lib/toy-brands";
import { getMedia } from "@/lib/media";

/**
 * « Les grandes marques de jouets » (session 15), page Jouets seulement, à la place des marques du rayon.
 * - Dès 1024 px : photo carrée à gauche ; à droite, le titre puis les logos (3 colonnes), centrés sur la photo
 *   (les 2 lignes de la grille se partagent la hauteur restante à parts égales) ; 48 px d'écart.
 * - En dessous : titre, photo (560 px au plus), logos (4 colonnes de 768 à 1023 px, 3 sous 768 px).
 */
export async function ToyBrands({ title }: { title: string }) {
  const locale = (await getLocale()) as Locale;
  const ti = await getTranslations("images.rayons");
  const source = await getMedia("/images/rayons/jouets-marques.webp");

  return (
    <div data-reveal className="mt-16 grid border-t border-gris-200 pt-16 lg:grid-cols-2 lg:gap-x-12">
      <h2 className="type-h2 lg:col-start-2 lg:row-start-1 lg:self-end">{title}</h2>
      <div className="relative mt-(--head-gap) aspect-square w-full max-w-[560px] overflow-hidden rounded-card lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:max-w-none lg:self-center">
        <Media
          slot="rayon-jouets-marques"
          source={source}
          icon={Blocks}
          alt={ti("jouetsMarques")}
          sizes="(min-width: 80rem) 616px, (min-width: 64rem) 46vw, (min-width: 40rem) 560px, calc(100vw - 40px)"
        />
      </div>
      <ul className="mt-(--head-gap) grid grid-cols-3 gap-4 md:grid-cols-4 lg:col-start-2 lg:row-start-2 lg:grid-cols-3 lg:self-start">
        {TOY_BRANDS.map((brand) => {
          const { width, height } = toyLogoSize(brand);
          return (
            <li key={brand.key} className="flex h-18 min-w-0 items-center justify-center">
              <Image
                src={brand.file}
                alt={brand.name[locale]}
                width={width}
                height={height}
                unoptimized
                draggable={false}
                className="h-auto max-w-full select-none"
                style={{ width }}
              />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
