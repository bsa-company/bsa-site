/* Fichier généré par scripts/generate-network-map.mjs — ne pas modifier à la main.
 * Source : Natural Earth 1:50m (domaine public), via le paquet world-atlas (countries-50m).
 * Projection Natural Earth 1 centrée sur 64° E, emprise longitude -19° à 147°, latitude 4.5° à 70°.
 * Les tracés sont dans public/images/carte-reseau.svg (fichier statique, mis en cache), pas dans le HTML. */

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 444;

/** Fichier des tracés (le paramètre change avec le contenu : pas de cache périmé). */
export const MAP_FILE = "/images/carte-reseau.svg?v=87211e6e";

export type NetworkCode = "fr" | "es" | "pt" | "it" | "de" | "be" | "nl" | "gb" | "ch" | "at" | "dk" | "pl" | "lt" | "hu" | "hr" | "gr" | "ma" | "tn" | "cn" | "vn" | "th" | "kr" | "jp";

/** Pays du réseau, dans l'ordre de la liste, des numéros et de l'animation (la France d'abord). */
export const MAP_NETWORK: NetworkCode[] = ["fr","es","pt","it","de","be","nl","gb","ch","at","dk","pl","lt","hu","hr","gr","ma","tn","cn","vn","th","kr","jp"];

export type MapPoint = {
  /** Position en % de la largeur et de la hauteur de la carte. */
  left: number;
  top: number;
};

/** Repère numéroté : centre du cercle, et point posé sur le pays s'il est décalé (relié par un trait de 1 px). */
export type MapMarker = { code: NetworkCode; at: MapPoint; dot?: MapPoint };

/** Sous 768 px : repères de 18 px (calculé sur une carte de 280 px). */
export const MAP_MARKERS_SM: MapMarker[] = [{"code":"fr","at":{"left":9.29,"top":29.76},"dot":{"left":15.18,"top":31.77}},{"code":"es","at":{"left":10,"top":79.63},"dot":{"left":14.46,"top":43.03}},{"code":"pt","at":{"left":4.64,"top":42.63},"dot":{"left":10.18,"top":43.03}},{"code":"it","at":{"left":24.29,"top":57.92},"dot":{"left":23.39,"top":43.03}},{"code":"de","at":{"left":39.64,"top":10.46},"dot":{"left":21.96,"top":22.92}},{"code":"be","at":{"left":5.71,"top":10.46},"dot":{"left":18.04,"top":26.95}},{"code":"nl","at":{"left":22.14,"top":8.04},"dot":{"left":20.18,"top":23.73}},{"code":"gb","at":{"left":12.86,"top":8.04},"dot":{"left":15.89,"top":18.1}},{"code":"ch","at":{"left":15.71,"top":65.15},"dot":{"left":19.82,"top":33.38}},{"code":"at","at":{"left":40.36,"top":45.85},"dot":{"left":23.39,"top":32.58}},{"code":"dk","at":{"left":29.64,"top":8.04},"dot":{"left":22.68,"top":18.1}},{"code":"pl","at":{"left":41.43,"top":27.35},"dot":{"left":28.04,"top":26.14}},{"code":"lt","at":{"left":47.86,"top":17.7},"dot":{"left":30.18,"top":20.51}},{"code":"hu","at":{"left":46.79,"top":37.81},"dot":{"left":27.32,"top":31.77}},{"code":"hr","at":{"left":33.57,"top":49.87},"dot":{"left":23.04,"top":35.79}},{"code":"gr","at":{"left":30.71,"top":64.35},"dot":{"left":26.61,"top":47.86}},{"code":"ma","at":{"left":3.57,"top":72.39},"dot":{"left":6.96,"top":62.34}},{"code":"tn","at":{"left":22.14,"top":74},"dot":{"left":19.11,"top":55.1}},{"code":"cn","at":{"left":75.18,"top":55.1}},{"code":"vn","at":{"left":81.07,"top":86.87},"dot":{"left":74.46,"top":74.4}},{"code":"th","at":{"left":66.79,"top":89.29},"dot":{"left":71.61,"top":83.25}},{"code":"kr","at":{"left":88.57,"top":74.81},"dot":{"left":86.25,"top":51.08}},{"code":"jp","at":{"left":92.32,"top":49.47}}];

/** De 768 à 1023 px : repères de 20 px (calculé sur une carte de 704 px). */
export const MAP_MARKERS_MD: MapMarker[] = [{"code":"fr","at":{"left":16.83,"top":33.43}},{"code":"es","at":{"left":12.71,"top":43.99}},{"code":"pt","at":{"left":7.24,"top":44.47},"dot":{"left":9.45,"top":45.91}},{"code":"it","at":{"left":22.51,"top":41.43}},{"code":"de","at":{"left":21.66,"top":27.67}},{"code":"be","at":{"left":16.62,"top":9.92},"dot":{"left":18.25,"top":27.35}},{"code":"nl","at":{"left":19.74,"top":19.51},"dot":{"left":19.82,"top":24.79}},{"code":"gb","at":{"left":15.98,"top":24.79}},{"code":"ch","at":{"left":21.73,"top":55.35},"dot":{"left":19.67,"top":34.07}},{"code":"at","at":{"left":30.54,"top":29.75},"dot":{"left":24.5,"top":31.19}},{"code":"dk","at":{"left":21.45,"top":13.76},"dot":{"left":22.51,"top":18.71}},{"code":"pl","at":{"left":26.92,"top":25.75}},{"code":"lt","at":{"left":30.47,"top":19.99}},{"code":"hu","at":{"left":31.11,"top":36.79},"dot":{"left":27.2,"top":32.15}},{"code":"hr","at":{"left":27.98,"top":37.43},"dot":{"left":24.79,"top":35.35}},{"code":"gr","at":{"left":26.35,"top":44.95}},{"code":"ma","at":{"left":10.87,"top":54.55}},{"code":"tn","at":{"left":18.68,"top":54.23}},{"code":"cn","at":{"left":75.07,"top":55.19}},{"code":"vn","at":{"left":76.49,"top":83.34}},{"code":"th","at":{"left":72.23,"top":82.7}},{"code":"kr","at":{"left":86.01,"top":49.75}},{"code":"jp","at":{"left":92.12,"top":50.07}}];

/** Dès 1024 px : repères de 22 px (calculé sur une carte de 960 px). */
export const MAP_MARKERS_LG: MapMarker[] = [{"code":"fr","at":{"left":16.82,"top":33.67}},{"code":"es","at":{"left":12.34,"top":44.69}},{"code":"pt","at":{"left":7.71,"top":44.58},"dot":{"left":9.43,"top":45.63}},{"code":"it","at":{"left":21.82,"top":40.94}},{"code":"de","at":{"left":21.41,"top":27.33}},{"code":"be","at":{"left":17.92,"top":19.71},"dot":{"left":18.39,"top":27.33}},{"code":"nl","at":{"left":19.79,"top":15.95},"dot":{"left":20.05,"top":24.05}},{"code":"gb","at":{"left":16.09,"top":25.22}},{"code":"ch","at":{"left":21.46,"top":52.08},"dot":{"left":19.64,"top":33.9}},{"code":"at","at":{"left":29.79,"top":30.5},"dot":{"left":24.01,"top":30.85}},{"code":"dk","at":{"left":22.55,"top":18.42}},{"code":"pl","at":{"left":27.14,"top":25.69}},{"code":"lt","at":{"left":30.16,"top":20.29}},{"code":"hu","at":{"left":27.08,"top":37.54},"dot":{"left":26.61,"top":33.67}},{"code":"hr","at":{"left":23.8,"top":37.42}},{"code":"gr","at":{"left":26.51,"top":44.69}},{"code":"ma","at":{"left":9.84,"top":56.42}},{"code":"tn","at":{"left":19.01,"top":55.25}},{"code":"cn","at":{"left":75.36,"top":56.66}},{"code":"vn","at":{"left":74.32,"top":74.72}},{"code":"th","at":{"left":72.14,"top":82.7}},{"code":"kr","at":{"left":86.09,"top":49.39}},{"code":"jp","at":{"left":92.03,"top":50.09}}];
