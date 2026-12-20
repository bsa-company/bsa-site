/* Fichier généré par scripts/generate-network-map.mjs — ne pas modifier à la main.
 * Source : Natural Earth 1:50m (domaine public), via le paquet world-atlas (countries-50m).
 * Deux cartes, chacune à sa propre échelle (projection conique conforme) : « europe » (Europe et Maghreb) et « asie ».
 * Les tracés sont dans public/images/carte-reseau.svg (fichier statique, mis en cache), pas dans le HTML. */

/** Fichier des tracés (le paramètre change avec le contenu : pas de cache périmé). */
export const MAP_FILE = "/images/carte-reseau.svg?v=dfdc53e8";

export type NetworkCode = "fr" | "es" | "pt" | "it" | "de" | "be" | "nl" | "gb" | "ch" | "at" | "dk" | "pl" | "lt" | "hu" | "hr" | "gr" | "ma" | "tn" | "cn" | "vn" | "th" | "kr" | "jp";

/** Pays du réseau, dans l'ordre de la liste et de l'animation (la France d'abord, la carte A puis la carte B). */
export const MAP_NETWORK: NetworkCode[] = ["fr","es","pt","it","de","be","nl","gb","ch","at","dk","pl","lt","hu","hr","gr","ma","tn","cn","vn","th","kr","jp"];

export type NetworkMapKey = "europe" | "asie";

export type NetworkMapFrame = {
  key: NetworkMapKey;
  /** Cadre (viewBox) : boîte des pays du réseau plus 3 % de marge de chaque côté. */
  width: number;
  height: number;
  /** Pays de la carte ; `anchor` : point d'ancrage de la pastille (pôle d'inaccessibilité), en unités du cadre. */
  countries: { code: NetworkCode; anchor: [number, number] }[];
};

export const NETWORK_MAPS: NetworkMapFrame[] = [{"key":"europe","width":1000,"height":817,"countries":[{"code":"fr","anchor":[491.1,352.8]},{"code":"es","anchor":[371.9,528]},{"code":"pt","anchor":[302,488.7]},{"code":"it","anchor":[624.9,401.3]},{"code":"de","anchor":[606.9,247.1]},{"code":"be","anchor":[528.5,269.3]},{"code":"nl","anchor":[543.3,230.1]},{"code":"gb","anchor":[439.3,221]},{"code":"ch","anchor":[574.9,362.7]},{"code":"at","anchor":[685.2,337.9]},{"code":"dk","anchor":[590.3,142.4]},{"code":"pl","anchor":[746.2,219.3]},{"code":"lt","anchor":[797.3,133.1]},{"code":"hu","anchor":[772.9,336]},{"code":"hr","anchor":[720.9,376.4]},{"code":"gr","anchor":[831.9,503.3]},{"code":"ma","anchor":[287.7,701.1]},{"code":"tn","anchor":[628.6,696.3]}]},{"key":"asie","width":1000,"height":882,"countries":[{"code":"cn","anchor":[465.8,392.8]},{"code":"vn","anchor":[417.8,572.9]},{"code":"th","anchor":[344,677.4]},{"code":"kr","anchor":[734.7,307.2]},{"code":"jp","anchor":[873.2,273.7]}]}];
