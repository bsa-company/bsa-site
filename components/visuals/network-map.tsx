import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";
import {
  MAP_FILE,
  MAP_HEIGHT,
  MAP_LABELS_LG,
  MAP_LABELS_MD,
  MAP_MARKERS,
  MAP_NETWORK,
  MAP_WIDTH,
  type MapLabel,
  type MapMarker,
  type MapPoint,
  type NetworkCode,
} from "./network-map-data";
import styles from "./network-map.module.css";

/** Décalage de la pastille par rapport à son point d'accroche (voir scripts/generate-network-map.mjs). */
const shift = {
  center: "-50%",
  start: "0px",
  end: "-100%",
  middle: "-50%",
  above: "-100%",
  below: "0px",
} as const;

const order = (code: NetworkCode) => MAP_NETWORK.indexOf(code);
const pct = (value: number) => `${value}%`;

/** Trait de 1 px du pays (point de 4 px posé dessus, liseré blanc pour rester visible sur le noir) vers son nom. */
function Leaders({ items, className }: { items: (MapLabel | MapMarker)[]; className: string }) {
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

/**
 * Carte « Un réseau international » (session 9, noms des pays en session 10), de l'Europe à l'Asie : les 11 pays du
 * réseau en noir, les autres en gris. Les tracés sont dans un SVG statique (public/images/carte-reseau.svg, généré par
 * scripts/generate-network-map.mjs depuis Natural Earth 1:50m), référencés par <use> : le HTML reste léger et le
 * fichier est mis en cache. Couleurs, frontières et contour de survol sont posés sur les <use>.
 * Noms : une pastille par pays dès 768 px (deux placements : 768–1023 px et dès 1024 px), petits pays reliés par un
 * trait ; sous 768 px, repères numérotés (même numéro dans la liste). Pastilles, traits et repères sont décoratifs
 * (`aria-hidden`) : le texte alternatif de la carte et la liste nomment les 11 pays.
 * À placer dans un <NetworkMapScope> avec la liste des pays (<NetworkCountryList>).
 */
export async function NetworkMap({ className }: { className?: string }) {
  const t = await getTranslations("networkMap");

  const labels = (items: MapLabel[], visibility: string) =>
    items.map((label) => (
      <span
        key={label.code}
        aria-hidden="true"
        data-map-label={label.code}
        data-country={label.code}
        className={cn(styles.label, styles.fade, visibility)}
        style={
          {
            ...point(label.at),
            translate: `${shift[label.x]} ${shift[label.y]}`,
            "--i": order(label.code),
          } as React.CSSProperties
        }
      >
        {t(`countries.${label.code}`)}
      </span>
    ));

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

      {/* Sous 768 px : traits et repères numérotés */}
      <Leaders items={MAP_MARKERS} className="md:hidden" />
      {MAP_MARKERS.map((marker) => (
        <span
          key={marker.code}
          aria-hidden="true"
          data-map-marker={marker.code}
          data-country={marker.code}
          className={cn(styles.marker, styles.fade)}
          style={{ ...point(marker.at), "--i": order(marker.code) } as React.CSSProperties}
        >
          {order(marker.code) + 1}
        </span>
      ))}

      {/* 768 à 1023 px */}
      <Leaders items={MAP_LABELS_MD} className="hidden md:block lg:hidden" />
      {labels(MAP_LABELS_MD, "hidden md:block lg:hidden")}

      {/* Dès 1024 px */}
      <Leaders items={MAP_LABELS_LG} className="hidden lg:block" />
      {labels(MAP_LABELS_LG, "hidden lg:block")}
    </div>
  );
}

/**
 * Liste des 11 pays du réseau (2 colonnes : 6 + 5), liée à la carte au survol et au toucher : carré noir de 10 px dès
 * 768 px ; sous 768 px, le numéro du repère de la carte, dans le même cercle de 18 px.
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
