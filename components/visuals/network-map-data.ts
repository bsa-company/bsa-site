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

export type MapPoint = {
  /** Position en % de la largeur et de la hauteur de la carte. */
  left: number;
  top: number;
};

/** Pastille (768 px et plus) : point d'accroche, position de la pastille par rapport à lui, trait éventuel. */
export type MapLabel = {
  code: NetworkCode;
  at: MapPoint;
  x: "center" | "start" | "end";
  y: "middle" | "above" | "below";
  /** Petit pays : point posé sur le pays, relié à `at` par un trait de 1 px. */
  dot?: MapPoint;
};

/** Repère numéroté (sous 768 px) : centre du cercle, et point posé sur le pays s'il est décalé. */
export type MapMarker = { code: NetworkCode; at: MapPoint; dot?: MapPoint };

/** De 768 à 1023 px (calculé sur une carte de 704 px). */
export const MAP_LABELS_MD: MapLabel[] = [{"code":"fr","at":{"left":11.72,"top":25.5},"x":"center","y":"middle"},{"code":"es","at":{"left":6.96,"top":40.36},"x":"start","y":"below"},{"code":"pt","at":{"left":6.82,"top":51.98},"x":"center","y":"below","dot":{"left":5.75,"top":42.13}},{"code":"it","at":{"left":18.18,"top":33.25},"x":"start","y":"below"},{"code":"de","at":{"left":21.17,"top":22.28},"x":"start","y":"below"},{"code":"be","at":{"left":12.36,"top":15.17},"x":"end","y":"middle","dot":{"left":15.84,"top":18.89}},{"code":"nl","at":{"left":14.49,"top":9.37},"x":"end","y":"above","dot":{"left":16.97,"top":15.34}},{"code":"pl","at":{"left":25.85,"top":10.65},"x":"end","y":"above","dot":{"left":25.21,"top":14.37}},{"code":"lt","at":{"left":29.97,"top":11.3},"x":"start","y":"above","dot":{"left":28.19,"top":11.14}},{"code":"cn","at":{"left":79.48,"top":51.33},"x":"center","y":"middle"},{"code":"vn","at":{"left":80.54,"top":81.35},"x":"end","y":"above"}];

/** Dès 1024 px (calculé sur une carte de 960 px). */
export const MAP_LABELS_LG: MapLabel[] = [{"code":"fr","at":{"left":12.97,"top":25.32},"x":"center","y":"middle"},{"code":"es","at":{"left":11.67,"top":37.05},"x":"center","y":"middle"},{"code":"pt","at":{"left":5.42,"top":30.07},"x":"center","y":"above","dot":{"left":6.41,"top":35.16}},{"code":"it","at":{"left":17.97,"top":28.77},"x":"start","y":"middle"},{"code":"de","at":{"left":19.8,"top":11.12},"x":"center","y":"above"},{"code":"be","at":{"left":11.77,"top":14.44},"x":"end","y":"below","dot":{"left":15.36,"top":18.36}},{"code":"nl","at":{"left":14.79,"top":11.61},"x":"end","y":"above","dot":{"left":16.82,"top":15.51}},{"code":"pl","at":{"left":28.86,"top":28.17},"x":"start","y":"below","dot":{"left":26.3,"top":20.71}},{"code":"lt","at":{"left":29.01,"top":8.75},"x":"center","y":"above","dot":{"left":28.18,"top":11}},{"code":"cn","at":{"left":79.59,"top":51.37},"x":"center","y":"middle"},{"code":"vn","at":{"left":80.58,"top":78.73},"x":"end","y":"above"}];

/** Sous 768 px (calculé sur une carte de 280 px). */
export const MAP_MARKERS: MapMarker[] = [{"code":"fr","at":{"left":13.21,"top":26.79}},{"code":"es","at":{"left":9.28,"top":41.4}},{"code":"pt","at":{"left":4.29,"top":53.57},"dot":{"left":5.53,"top":41.81}},{"code":"it","at":{"left":21.07,"top":34.91}},{"code":"de","at":{"left":20,"top":14.61}},{"code":"be","at":{"left":6.78,"top":17.86},"dot":{"left":15.18,"top":18.27}},{"code":"nl","at":{"left":12.5,"top":8.12},"dot":{"left":16.25,"top":16.65}},{"code":"pl","at":{"left":31.43,"top":26.79},"dot":{"left":27.32,"top":19.08}},{"code":"lt","at":{"left":33.21,"top":8.12},"dot":{"left":28.39,"top":11.77}},{"code":"cn","at":{"left":79.64,"top":51.14}},{"code":"vn","at":{"left":80.72,"top":83.6}}];
