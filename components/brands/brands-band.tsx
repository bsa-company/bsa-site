import { getTranslations } from "next-intl/server";
import { BrandLogo } from "@/components/brands/brand-logo";
import { BRANDS } from "@/lib/brands";
import styles from "./brands.module.css";

/**
 * Bandeau « Les marques que nous proposons » (partie C), sous le premier écran de l'accueil
 * et de /sourcing. La copie qui assure la boucle est masquée aux lecteurs d'écran.
 */
export async function BrandsBand() {
  const t = await getTranslations("brands");

  const row = (hidden: boolean) => (
    <ul className={styles.row} aria-hidden={hidden || undefined}>
      {BRANDS.map((brand) => (
        <li key={brand.key} className={styles.item}>
          <BrandLogo brand={brand} alt={hidden ? "" : t("alt", { name: brand.name })} />
        </li>
      ))}
    </ul>
  );

  return (
    <>
      <section data-theme="blanc" aria-label={t("label")} className="border-y border-gris-200">
        <div className={styles.band}>
          <p className="eyebrow mx-auto">{t("label")}</p>
          <div className={styles.marquee}>
            <div className={styles.track}>
              {row(false)}
              {row(true)}
            </div>
          </div>
        </div>
      </section>
      <p className="mx-auto mt-4 px-(--gutter) text-center type-small text-gris-600">{t("more")}</p>
    </>
  );
}
