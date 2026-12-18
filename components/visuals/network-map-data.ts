/* Fichier généré par scripts/generate-network-map.mjs — ne pas modifier à la main.
 * Source : Natural Earth 1:50m (domaine public), via le paquet world-atlas (countries-50m).
 * Projection Natural Earth 1 centrée sur 62° E, emprise longitude −12° à 136°, latitude 5° à 62°.
 * Les tracés sont dans public/images/carte-reseau.svg (fichier statique, mis en cache), pas dans le HTML. */

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 440;

/** Fichier des tracés (le paramètre change avec le contenu : pas de cache périmé). */
export const MAP_FILE = "/images/carte-reseau.svg?v=8b35d51b";

export type NetworkCode = "fr" | "es" | "pt" | "it" | "de" | "be" | "nl" | "pl" | "lt" | "cn" | "vn";

/** Pays du réseau, dans l'ordre de la liste et de l'animation (la France d'abord). */
export const MAP_NETWORK: NetworkCode[] = ["fr","es","pt","it","de","be","nl","pl","lt","cn","vn"];

export type LabelAnchor = {
  /** Point d'accroche, en % de la largeur et de la hauteur de la carte. */
  left: number;
  top: number;
  /** Position de la pastille par rapport au point. */
  x: "center" | "start" | "end";
  y: "middle" | "above" | "below";
};

/** Étiquette : position à partir de 768 px, et sous 768 px (`mobile` absent : pastille masquée sous 768 px). */
export type MapLabel = { code: NetworkCode; desktop: LabelAnchor; mobile?: LabelAnchor };

export const MAP_LABELS: MapLabel[] = [{"code":"fr","desktop":{"left":13.97,"top":26.04,"x":"center","y":"middle"},"mobile":{"left":14.27,"top":23.43,"x":"center","y":"middle"}},{"code":"es","desktop":{"left":8.19,"top":37.5,"x":"start","y":"middle"}},{"code":"it","desktop":{"left":19.76,"top":33.25,"x":"start","y":"middle"}},{"code":"de","desktop":{"left":19.91,"top":11.47,"x":"center","y":"above"}},{"code":"pl","desktop":{"left":24.84,"top":18.25,"x":"center","y":"middle"}},{"code":"cn","desktop":{"left":76.42,"top":46.41,"x":"center","y":"middle"},"mobile":{"left":76.42,"top":46.41,"x":"center","y":"middle"}},{"code":"vn","desktop":{"left":81.23,"top":83.97,"x":"start","y":"middle"},"mobile":{"left":79.65,"top":79.51,"x":"end","y":"middle"}}];
