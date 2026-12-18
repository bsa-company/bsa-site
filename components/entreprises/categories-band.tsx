import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import styles from "@/components/brands/brands.module.css";
import type { Href } from "@/components/goodies/blocs";

/**
 * Bandeau défilant « Ce que nous personnalisons » (/entreprises) : même composant que le bandeau des marques (fond
 * blanc, bordures gris 200, 112 px, boucle de 40 s, pause au survol ET quand un lien a le focus, fondu sur les bords,
 * grille statique en mouvement réduit), en texte, séparateur « · ». La copie de boucle est masquée aux lecteurs d'écran
 * et ses liens sont hors du parcours clavier.
 * Session 12 (C2 bloc 4) : catalogue disponible = un nom par objet publié, lien vers sa fiche ; sinon les 15 noms.
 */
export async function CategoriesBand({ links }: { links?: { label: string; href: Href }[] }) {
  const t = await getTranslations("entreprisesPage.categories");
  const items = links?.length ? links : (t.raw("items") as string[]).map((label) => ({ label, href: null }));

  const row = (hidden: boolean) => (
    <ul className={styles.row} aria-hidden={hidden || undefined}>
      {items.map((item) => (
        <li key={item.label} className={styles.word}>
          {item.href ? (
            <Link href={item.href} tabIndex={hidden ? -1 : undefined} className="hover:text-noir hover:underline">
              {item.label}
            </Link>
          ) : (
            item.label
          )}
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
