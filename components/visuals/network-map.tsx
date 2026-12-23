import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import { MAP_FILE, MAP_NETWORK, NETWORK_MAPS, type NetworkMapFrame } from "./network-map-data";
import styles from "./network-map.module.css";

/**
 * Une carte du réseau (session 13) : « Europe et Maghreb » ou « Asie », chacune à sa propre échelle, cadrée au plus
 * près de ses pays. Les pays du réseau en noir, les autres en gris. Les tracés sont dans un SVG statique
 * (public/images/carte-reseau.svg, généré par scripts/generate-network-map.mjs depuis Natural Earth 1:50m),
 * référencés par <use> : le HTML reste léger et le fichier est mis en cache. Couleurs, frontières et contour de survol
 * sont posés sur les <use>.
 * Le cadre (`viewBox`) contient tous les pays de la carte avec 3 % de marge ; la boîte d'affichage peut être plus large
 * ou plus haute que lui (« meet », centré) : le SVG déborde alors de son cadre (`overflow: visible`) et montre les
 * pays voisins en gris, rognés par la boîte (`overflow: hidden`).
 * Aucun nom écrit en permanence : la pastille (`data-map-tip`, décorative) n'apparaît qu'au survol ou au toucher d'un
 * pays, posée par <NetworkMapScope> au-dessus de son point d'ancrage (`data-anchor-x`, `data-anchor-y`, en unités du
 * cadre). Le texte alternatif de la carte et la liste des pays nomment les pays.
 */
function NetworkMapFigure({
  frame,
  label,
  alt,
  offset,
}: {
  frame: NetworkMapFrame;
  label: string;
  alt: string;
  /** Rang du premier pays dans l'animation (la carte A, puis la carte B). */
  offset: number;
}) {
  return (
    <figure className={styles.figure}>
      <div
        data-map={frame.key}
        className={cn(styles.map, styles[frame.key])}
        style={{ "--map-ratio": `${frame.width} / ${frame.height}` } as React.CSSProperties}
      >
        <svg
          viewBox={`0 0 ${frame.width} ${frame.height}`}
          role="img"
          aria-label={alt}
          className={styles.svg}
          focusable="false"
        >
          <g stroke="#FAFAF8" strokeWidth={0.5} strokeLinejoin="round">
            <use href={`${MAP_FILE}#autres-${frame.key}`} className={styles.others} />
            {frame.countries.map(({ code, anchor }, index) => (
              <use
                key={code}
                href={`${MAP_FILE}#${code}`}
                data-country={code}
                data-anchor-x={anchor[0]}
                data-anchor-y={anchor[1]}
                className={styles.country}
                style={{ "--i": offset + index } as React.CSSProperties}
              />
            ))}
          </g>
          {frame.countries.map(({ code }) => (
            <use key={code} href={`${MAP_FILE}#${code}`} data-country={code} className={styles.highlight} />
          ))}
        </svg>
        <span data-map-tip aria-hidden="true" className={styles.tip} />
      </div>
      <figcaption className={cn("eyebrow", styles.caption)}>{label}</figcaption>
    </figure>
  );
}

/**
 * Les deux cartes du réseau (session 13) : A « Europe et Maghreb » (18 pays) et B « Asie » (5 pays). Côte à côte dès
 * 768 px (7/12 et 5/12 dès 1024 px, 6/12 et 6/12 de 768 à 1023 px, même hauteur), l'une sous l'autre en dessous.
 * À placer dans un <NetworkMapScope> avec la liste des pays (<NetworkCountryList>).
 */
export async function NetworkMaps({ className }: { className?: string }) {
  const t = await getTranslations("networkMap");
  return (
    <div data-map-group className={cn(styles.maps, className)}>
      {NETWORK_MAPS.map((frame, index) => (
        <NetworkMapFigure
          key={frame.key}
          frame={frame}
          label={t(`maps.${frame.key}.label`)}
          alt={t(`maps.${frame.key}.alt`, { countries: frame.countries.length })}
          offset={NETWORK_MAPS.slice(0, index).reduce((sum, previous) => sum + previous.countries.length, 0)}
        />
      ))}
    </div>
  );
}

/**
 * Liste des 23 pays du réseau, sous les cartes, liée aux cartes au survol et au toucher : un carré noir de 10 px à
 * gauche de chaque nom. Colonnes remplies l'une après l'autre : 2 sous 768 px (12 + 11), 3 de 768 à 1023 px
 * (8 + 8 + 7), 4 dès 1024 px (6 + 6 + 6 + 5 : la dernière colonne est l'Asie).
 */
export async function NetworkCountryList({ className }: { className?: string }) {
  const t = await getTranslations("networkMap");
  return (
    <ul aria-label={t("listLabel")} className={cn(styles.list, className)}>
      {MAP_NETWORK.map((code) => (
        <li key={code} data-country={code} className={styles.item}>
          <span data-name className={styles.name}>
            {t(`countries.${code}`)}
          </span>
        </li>
      ))}
    </ul>
  );
}
