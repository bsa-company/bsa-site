/* Fichier généré par scripts/generate-europe-map.mjs — ne pas modifier à la main.
 * Source : Natural Earth 1:50m (domaine public), via le paquet world-atlas (countries-50m).
 * Projection azimutale équivalente de Lambert centrée sur 10° E, 52° N (EPSG:3035).
 * Les tracés sont dans public/images/carte-europe.svg (fichier statique, mis en cache), pas dans le HTML. */

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 1029;

/** Fichier des tracés (le paramètre change avec le contenu : pas de cache périmé). */
export const MAP_FILE = "/images/carte-europe.svg?v=84f39ffc";

export type ProductionCode = "fr" | "es" | "pt" | "it" | "de" | "be" | "nl" | "lt";

/** Pays de production, dans l'ordre de l'animation (la France d'abord). */
export const MAP_PRODUCTION: ProductionCode[] = ["fr","es","pt","it","de","be","nl","lt"];

/** Étiquettes : position en % de la largeur et de la hauteur de la carte (`above` : pastille au-dessus et à gauche du point). */
export const MAP_LABELS: { code: ProductionCode; x: number; y: number; above?: boolean }[] = [{"code":"fr","x":41.1,"y":57.61},{"code":"es","x":20.57,"y":79.88},{"code":"it","x":68.78,"y":74.19},{"code":"de","x":61.17,"y":42.44},{"code":"lt","x":95.15,"y":20.19,"above":true}];
