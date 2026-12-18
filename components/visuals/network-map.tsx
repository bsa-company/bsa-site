import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { MAP_FILE, MAP_HEIGHT, MAP_LABELS, MAP_NETWORK, MAP_WIDTH, type LabelAnchor } from "./network-map-data";
import styles from "./network-map.module.css";

/** Décalage de la pastille par rapport à son point d'accroche (voir scripts/generate-network-map.mjs). */
const shift = {
  center: "-50%",
  start: "0px",
  end: "-100%",
  middle: "-50%",
  above: "calc(-100% - 2px)",
  below: "2px",
} as const;

/** Variables CSS d'une position (suffixe `-m` : sous 768 px). */
function anchorVars(anchor: LabelAnchor, suffix = ""): Record<string, string> {
  return {
    [`--left${suffix}`]: `${anchor.left}%`,
    [`--top${suffix}`]: `${anchor.top}%`,
    [`--tx${suffix}`]: shift[anchor.x],
    [`--ty${suffix}`]: shift[anchor.y],
  };
}

/**
 * Carte « Un réseau international » (session 9), de l'Europe à l'Asie : les 11 pays du réseau en noir, les autres
 * en gris. Les tracés sont dans un SVG statique (public/images/carte-reseau.svg, généré par
 * scripts/generate-network-map.mjs depuis Natural Earth 1:50m), référencés par <use> : le HTML reste léger et le
 * fichier est mis en cache. Couleurs, frontières et contour de survol sont posés sur les <use> (les tracés en héritent).
 * À placer dans un <NetworkMapScope> avec la liste des pays (<NetworkCountryList>).
 */
export async function NetworkMap({ className }: { className?: string }) {
  const t = await getTranslations("networkMap");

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
          {MAP_NETWORK.map((code, index) => (
            <use
              key={code}
              href={`${MAP_FILE}#${code}`}
              data-country={code}
              className={styles.country}
              style={{ "--i": index } as React.CSSProperties}
            />
          ))}
        </g>
        {MAP_NETWORK.map((code) => (
          <use key={code} href={`${MAP_FILE}#${code}`} data-country={code} className={styles.highlight} />
        ))}
      </svg>
      {MAP_LABELS.map((label) => (
        <span
          key={label.code}
          aria-hidden="true"
          data-map-label={label.code}
          className={cn(styles.label, !label.mobile && "hidden md:block")}
          style={{ ...anchorVars(label.desktop), ...(label.mobile && anchorVars(label.mobile, "-m")) } as React.CSSProperties}
        >
          {t(`countries.${label.code}`)}
        </span>
      ))}
    </div>
  );
}

/** Liste des 11 pays du réseau (carré noir de 10 px, texte 15 px, 2 colonnes : 6 + 5), liée à la carte au survol. */
export async function NetworkCountryList({ className }: { className?: string }) {
  const t = await getTranslations("networkMap");
  return (
    <ul aria-label={t("listLabel")} className={cn(styles.list, className)}>
      {MAP_NETWORK.map((code) => (
        <li key={code} data-country={code} className={styles.item}>
          <span>{t(`countries.${code}`)}</span>
        </li>
      ))}
    </ul>
  );
}
