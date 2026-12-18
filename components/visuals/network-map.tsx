import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import {
  MAP_FILE,
  MAP_HEIGHT,
  MAP_MARKERS_LG,
  MAP_MARKERS_MD,
  MAP_MARKERS_SM,
  MAP_NETWORK,
  MAP_WIDTH,
  type MapMarker,
  type MapPoint,
  type NetworkCode,
} from "./network-map-data";
import styles from "./network-map.module.css";

const order = (code: NetworkCode) => MAP_NETWORK.indexOf(code);
const pct = (value: number) => `${value}%`;

/** Trait de 1 px du pays (point de 4 px posé dessus, liseré blanc pour rester visible sur le noir) vers son repère. */
function Leaders({ items, className }: { items: MapMarker[]; className: string }) {
  return (
    <svg aria-hidden="true" focusable="false" className={cn(styles.leaders, className)}>
      {items.map(({ code, at, dot }) =>
        dot ? (
          <g key={code} data-country={code} className={styles.fade} style={{ "--i": order(code) } as React.CSSProperties}>
            <line x1={pct(dot.left)} y1={pct(dot.top)} x2={pct(at.left)} y2={pct(at.top)} className={styles.line} />
            <circle cx={pct(dot.left)} cy={pct(dot.top)} r={3} className={styles.dotRing} />
            <circle cx={pct(dot.left)} cy={pct(dot.top)} r={2} className={styles.dot} />
          </g>
        ) : null,
      )}
    </svg>
  );
}

const point = (p: MapPoint) => ({ left: pct(p.left), top: pct(p.top) });

/** Repères numérotés d'une plage de largeurs (même numéro que dans la liste). */
function Markers({ items, className }: { items: MapMarker[]; className: string }) {
  return items.map((marker) => (
    <span
      key={marker.code}
      aria-hidden="true"
      data-map-marker={marker.code}
      data-country={marker.code}
      className={cn(styles.marker, styles.fade, className)}
      style={{ ...point(marker.at), "--i": order(marker.code) } as React.CSSProperties}
    >
      {order(marker.code) + 1}
    </span>
  ));
}

/**
 * Carte « Un réseau international » (session 9 ; 23 pays et repères numérotés en session 12), de l'Europe au Japon :
 * les 23 pays du réseau en noir, les autres en gris. Les tracés sont dans un SVG statique
 * (public/images/carte-reseau.svg, généré par scripts/generate-network-map.mjs depuis Natural Earth 1:50m),
 * référencés par <use> : le HTML reste léger et le fichier est mis en cache. Couleurs, frontières et contour de survol
 * sont posés sur les <use>.
 * Chaque pays porte un repère numéroté (même numéro dans la liste), centré sur le pays ou, s'il est trop petit, décalé
 * dans une zone libre et relié au pays par un trait. Trois placements (scripts/place-network-labels.mjs) : sous 768 px
 * (repères de 18 px), de 768 à 1023 px (20 px) et dès 1024 px (22 px). Repères et traits sont décoratifs
 * (`aria-hidden`) : le texte alternatif de la carte et la liste nomment les pays.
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

      {/* Sous 768 px */}
      <Leaders items={MAP_MARKERS_SM} className="md:hidden" />
      <Markers items={MAP_MARKERS_SM} className="flex md:hidden" />

      {/* 768 à 1023 px */}
      <Leaders items={MAP_MARKERS_MD} className="hidden md:block lg:hidden" />
      <Markers items={MAP_MARKERS_MD} className="hidden md:flex lg:hidden" />

      {/* Dès 1024 px */}
      <Leaders items={MAP_MARKERS_LG} className="hidden lg:block" />
      <Markers items={MAP_MARKERS_LG} className="hidden lg:flex" />
    </div>
  );
}

/**
 * Liste des 23 pays du réseau, sous la carte, liée à la carte au survol et au toucher : le numéro du repère de la
 * carte, dans le même cercle, à gauche de chaque nom. Colonnes remplies l'une après l'autre : 2 sous 768 px (12 + 11),
 * 3 de 768 à 1023 px (8 + 8 + 7), 4 dès 1024 px (6 + 6 + 6 + 5).
 */
export async function NetworkCountryList({ className }: { className?: string }) {
  const t = await getTranslations("networkMap");
  return (
    <ul aria-label={t("listLabel")} className={cn(styles.list, className)}>
      {MAP_NETWORK.map((code, index) => (
        <li key={code} data-country={code} className={styles.item}>
          <span aria-hidden="true" className={styles.number}>
            {index + 1}
          </span>
          <span className={styles.name}>{t(`countries.${code}`)}</span>
        </li>
      ))}
    </ul>
  );
}
