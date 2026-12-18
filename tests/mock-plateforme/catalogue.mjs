// Faux catalogue de la fausse plateforme BSA (tests seulement, jamais déployé).
// 8 objets avec photo (les photos du configurateur, public/images/configurateur/) en 2 familles, + 1 objet sans photo.
// Les 3 cas de printZone du contrat : cylinder (mug, gourde), quad (housse, tapis), rectangle (textile, tote bag).
// Coordonnées en pixels de l'image hd (= photo d'origine), reprises de la géométrie mesurée dans
// lib/configurateur/produits.ts (zones en % de la photo carrée).
//
// Par défaut moq, leadTimeDays et priceFrom sont null partout, comme sur la vraie plateforme. Avec MOCK_CHIFFRES=1,
// deux objets reçoivent des valeurs FICTIVES (inventées pour tester l'affichage : jamais des chiffres de BSA).

export const FAMILLES = [
  { slug: "au-quotidien", name: "Au quotidien", nameEn: "Everyday items" },
  { slug: "sacs-et-textile", name: "Sacs et textile", nameEn: "Bags and apparel" },
];

const pct = (value, size) => Math.round((value / 100) * size);

/** Point du quadrilatère (coins haut-gauche, haut-droite, bas-droite, bas-gauche) en (s, t) ∈ [0, 1]² (bilinéaire). */
function bilinear([tl, tr, br, bl], s, t) {
  return [0, 1].map(
    (i) => (1 - s) * (1 - t) * tl[i] + s * (1 - t) * tr[i] + s * t * br[i] + (1 - s) * t * bl[i],
  );
}

/** Zone d'impression vue de biais : sous-quadrilatère [s0, s1] × [t0, t1] du produit, en pixels. */
function quadZone(cornersPct, size, [s0, s1], [t0, t1], blend) {
  const corners = cornersPct.map(([x, y]) => [(x / 100) * size, (y / 100) * size]);
  const quad = [
    bilinear(corners, s0, t0),
    bilinear(corners, s1, t0),
    bilinear(corners, s1, t1),
    bilinear(corners, s0, t1),
  ].map(([x, y]) => [Math.round(x), Math.round(y)]);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const center = [0, 1].map((i) => Math.round(quad.reduce((sum, point) => sum + point[i], 0) / 4));
  return {
    // `center`, `maxWidth`, `maxHeight` sont ignorés par le site quand `quad` est présent (C4.4), mais exigés par le contrat.
    center,
    maxWidth: Math.round((dist(quad[0], quad[1]) + dist(quad[3], quad[2])) / 2),
    maxHeight: Math.round((dist(quad[0], quad[3]) + dist(quad[1], quad[2])) / 2),
    cylinder: null,
    quad,
    blend,
  };
}

/** Zone plane vue de face : rectangle centré (zone en % de la photo). */
function rectZone(zone, size, blend) {
  return {
    center: [pct(zone.x + zone.w / 2, size), pct(zone.y + zone.h / 2, size)],
    maxWidth: pct(zone.w, size),
    maxHeight: pct(zone.h, size),
    cylinder: null,
    quad: null,
    blend,
  };
}

/** Objet rond : le logo s'enroule autour de l'axe vertical `axisX`. */
function cylinderZone(zone, size, { axisPct, radiusPct, maxHalfAngleDeg }, blend) {
  return {
    ...rectZone(zone, size, blend),
    cylinder: { axisX: pct(axisPct, size), radius: pct(radiusPct, size), ellipse: 0.04, maxHalfAngleDeg },
  };
}

/**
 * Les objets, dans l'ordre du catalogue. `photo` = nom du fichier de public/images/configurateur/ (null : sans photo).
 * `zone(size)` : printZone pour une photo hd carrée de `size` pixels de côté.
 */
export const OBJETS = [
  {
    ref: "BSA-G-001",
    slug: "mug-blanc",
    family: "au-quotidien",
    name: "Mug blanc",
    nameEn: "White mug",
    material: "Céramique",
    format: "Contenance 33 cl",
    marking: "Impression du logo sur la paroi",
    photo: "mug",
    // Corps de 18,5 à 75 % (centre 46,75 %), zone « face » de lib/configurateur/produits.ts.
    zone: (size) =>
      cylinderZone({ x: 30, y: 31, w: 34, h: 38 }, size, { axisPct: 46.75, radiusPct: 28.25, maxHalfAngleDeg: 35 }, "multiply"),
  },
  {
    ref: "BSA-G-002",
    slug: "gourde-noire",
    family: "au-quotidien",
    name: "Gourde noire",
    nameEn: null,
    material: "Acier inoxydable à double paroi",
    format: "Contenance 50 cl",
    marking: "Gravure du logo",
    photo: "gourde",
    // Corps de 37 à 63,5 % (centre 50,25 %).
    zone: (size) =>
      cylinderZone({ x: 41.5, y: 44, w: 17, h: 28 }, size, { axisPct: 50.25, radiusPct: 13.25, maxHalfAngleDeg: 40 }, "normal"),
  },
  {
    ref: "BSA-G-003",
    slug: "housse-ordinateur-grise",
    family: "au-quotidien",
    name: "Housse d'ordinateur grise",
    nameEn: "Grey laptop sleeve",
    // Sigle en tête : la première lettre reste en majuscule dans « …, en {matière} » (règle de D3).
    material: "EVA et néoprène",
    format: "Pour ordinateur de 13 à 14 pouces",
    marking: "Impression du logo sur la face",
    photo: "housse",
    // Coins détectés (7,7 ; 21,2) (91,3 ; 18,3) (91,3 ; 76,9) (7,7 ; 83,7) ; zone « centre » sous le rabat.
    zone: (size) =>
      quadZone([[7.7, 21.2], [91.3, 18.3], [91.3, 76.9], [7.7, 83.7]], size, [0.24, 0.76], [0.46, 0.84], "multiply"),
  },
  {
    ref: "BSA-G-004",
    slug: "tapis-de-souris-noir",
    family: "au-quotidien",
    name: "Tapis de souris noir",
    nameEn: null,
    // Matière et format absents : leurs lignes disparaissent de la fiche.
    material: null,
    format: null,
    marking: "Impression du logo",
    photo: "tapis",
    // Coins détectés (3,4 ; 28,4) (77 ; 19) (98,1 ; 69,1) (13 ; 81,4) ; zone « centre ».
    zone: (size) => quadZone([[3.4, 28.4], [77, 19], [98.1, 69.1], [13, 81.4]], size, [0.25, 0.75], [0.25, 0.75], "normal"),
  },
  {
    ref: "BSA-G-009",
    slug: "carnet-a5",
    family: "au-quotidien",
    name: "Carnet A5",
    nameEn: "A5 notebook",
    material: "Papier",
    format: "Format A5",
    marking: "Marquage du logo sur la couverture",
    // Sans photo : pas de carte dans les listes, la fiche existe quand même (A2).
    photo: null,
    zone: null,
  },
  {
    ref: "BSA-G-005",
    slug: "t-shirt-blanc",
    family: "sacs-et-textile",
    name: "T-shirt blanc",
    nameEn: "White T-shirt",
    material: "Coton",
    format: "Tailles S à XXL",
    marking: "Sérigraphie du logo",
    photo: "tshirt",
    zone: (size) => rectZone({ x: 36.5, y: 18, w: 26, h: 24 }, size, "multiply"),
  },
  {
    ref: "BSA-G-006",
    slug: "sweat-a-capuche-noir",
    family: "sacs-et-textile",
    name: "Sweat à capuche noir",
    nameEn: null,
    material: "Coton et polyester",
    format: "Tailles S à XXL",
    marking: "Broderie du logo",
    photo: "sweat",
    zone: (size) => rectZone({ x: 37, y: 39, w: 26, h: 17 }, size, "normal"),
  },
  {
    ref: "BSA-G-007",
    slug: "tote-bag-ecru",
    family: "sacs-et-textile",
    name: "Tote bag écru",
    nameEn: "Ecru tote bag",
    material: "Coton",
    format: "38 × 42 cm",
    // Marquage absent : la fiche affiche « Technique conseillée dans le devis ».
    marking: null,
    photo: "totebag",
    zone: (size) => rectZone({ x: 32, y: 50, w: 35, h: 32 }, size, "multiply"),
  },
  {
    ref: "BSA-G-008",
    slug: "doudoune-noire",
    family: "sacs-et-textile",
    name: "Doudoune noire",
    nameEn: null,
    material: "Polyester",
    format: "Tailles S à XXL",
    marking: "Broderie du logo côté cœur",
    photo: "doudoune",
    zone: (size) => rectZone({ x: 57, y: 30, w: 11, h: 9 }, size, "normal"),
  },
];

/**
 * VALEURS FICTIVES (MOCK_CHIFFRES=1 seulement) : inventées pour tester l'affichage des prix, du tableau
 * « Prix, quantités et délais » et du JSON-LD Product. Ce ne sont PAS des chiffres de BSA.
 */
export const CHIFFRES_FICTIFS = {
  "BSA-G-001": { moq: 100, leadTimeDays: 30, priceFrom: { unitPriceCents: 450, minQty: 100 } },
  "BSA-G-005": { moq: 50, leadTimeDays: 45, priceFrom: { unitPriceCents: 1290, minQty: 250 } },
};
