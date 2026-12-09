import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { MAP_FILE, MAP_HEIGHT, MAP_LABELS, MAP_PRODUCTION, MAP_WIDTH } from "./europe-map-data";
import styles from "./europe-map.module.css";

/**
 * Carte plate de l'Europe (session 2 bis) : les 8 pays de production en noir, les autres en gris.
 * Les tracés sont dans un SVG statique (public/images/carte-europe.svg, généré par scripts/generate-europe-map.mjs
 * depuis Natural Earth 1:50m), référencés par <use> : le HTML reste léger et le fichier est mis en cache.
 * Couleurs, frontières et contour de survol sont posés sur les <use> (les tracés en héritent).
 * À placer dans un <EuropeMapScope> avec la liste des pays (<ProductionCountryList>).
 */
export async function EuropeMap({ className }: { className?: string }) {
  const t = await getTranslations("productionMap");

  return (
    <div data-map className={cn(styles.map, className)}>
      <svg
        viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
        role="img"
        aria-label={t("alt")}
        className={styles.svg}
        focusable="false"
      >
        <g stroke="#FAFAF8" strokeWidth={0.5} strokeLinejoin="round">
          <use href={`${MAP_FILE}#autres`} className={styles.others} />
          {MAP_PRODUCTION.map((code, index) => (
            <use
              key={code}
              href={`${MAP_FILE}#${code}`}
              data-country={code}
              className={styles.country}
              style={{ "--i": index } as React.CSSProperties}
            />
          ))}
        </g>
        {MAP_PRODUCTION.map((code) => (
          <use key={code} href={`${MAP_FILE}#${code}`} data-country={code} className={styles.highlight} />
        ))}
      </svg>
      {MAP_LABELS.map((label) => (
        <span
          key={label.code}
          aria-hidden="true"
          data-map-label={label.code}
          className={cn(styles.label, label.above && styles.labelAbove)}
          style={{ left: `${label.x}%`, top: `${label.y}%` }}
        >
          {t(`countries.${label.code}`)}
        </span>
      ))}
    </div>
  );
}

/** Liste des 8 pays de production (carré noir de 10 px, texte 15 px), liée à la carte au survol. */
export async function ProductionCountryList({ className }: { className?: string }) {
  const t = await getTranslations("productionMap");
  return (
    <ul aria-label={t("listLabel")} className={cn(styles.list, className)}>
      {MAP_PRODUCTION.map((code) => (
        <li key={code} data-country={code} className={styles.item}>
          <span>{t(`countries.${code}`)}</span>
        </li>
      ))}
    </ul>
  );
}
