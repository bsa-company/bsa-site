import { getTranslations } from "next-intl/server";
import styles from "@/components/brands/brands.module.css";

/**
 * Bandeau défilant des catégories personnalisables (/entreprises, session 3) : même composant que le bandeau
 * des marques (fond blanc, bordures gris 200, 112 px, boucle de 40 s, pause au survol, fondu sur les bords,
 * grille statique en mouvement réduit), en texte, séparateur « · ». La copie de boucle est masquée aux lecteurs
 * d'écran.
 */
export async function CategoriesBand() {
  const t = await getTranslations("entreprisesPage.categories");
  const items = t.raw("items") as string[];

  const row = (hidden: boolean) => (
    <ul className={styles.row} aria-hidden={hidden || undefined}>
      {items.map((item) => (
        <li key={item} className={styles.word}>
          {item}
        </li>
      ))}
    </ul>
  );

  return (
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
  );
}
