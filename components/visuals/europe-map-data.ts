/* Fichier généré par scripts/generate-europe-map.mjs — ne pas modifier à la main.
 * Source : Natural Earth 1:50m (domaine public), via le paquet world-atlas (countries-50m).
 * Projection azimutale équivalente de Lambert centrée sur 10° E, 52° N (EPSG:3035).
 * Les tracés sont dans public/images/carte-europe.svg (fichier statique, mis en cache), pas dans le HTML. */

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 1061;

/** Fichier des tracés (le paramètre change avec le contenu : pas de cache périmé). */
export const MAP_FILE = "/images/carte-europe.svg?v=38dff423";

export type ProductionCode = "fr" | "es" | "pt" | "it" | "de" | "be" | "nl" | "lt";

/** Pays de production, dans l'ordre de l'animation (la France d'abord). */
export const MAP_PRODUCTION: ProductionCode[] = ["fr","es","pt","it","de","be","nl","lt"];

/** Étiquettes : position en % de la largeur et de la hauteur de la carte. */
export const MAP_LABELS: { code: ProductionCode; x: number; y: number }[] = [{"code":"fr","x":42.37,"y":57.61},{"code":"es","x":21.19,"y":79.89},{"code":"it","x":70.92,"y":74.2},{"code":"de","x":63.07,"y":42.44}];
