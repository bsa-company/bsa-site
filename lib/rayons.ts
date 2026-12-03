/**
 * Rayons du Sourcing et pôles de l'univers Entreprises.
 * `tone` : couleurs de l'emplacement photo en attendant l'image (aplat vif + léger dégradé,
 * jamais de violet ni d'indigo). `image` : chemin prévu dans docs/images-a-generer.md.
 */

export type Tone = readonly [string, string];

export const RAYONS = [
  { key: "salee", tone: ["#e8442e", "#f47a45"], image: "/images/rayons/epicerie-salee.webp" },
  { key: "sucree", tone: ["#ef4f86", "#f7a6c3"], image: "/images/rayons/epicerie-sucree.webp" },
  { key: "boissons", tone: ["#0b9fdc", "#5fd2f4"], image: "/images/rayons/boissons.webp" },
  { key: "aperitif", tone: ["#f08a12", "#f8c34a"], image: "/images/rayons/aperitif.webp" },
  { key: "cafe", tone: ["#6e4024", "#b47a4b"], image: "/images/rayons/cafe-the.webp" },
  { key: "hygiene", tone: ["#0e9f91", "#5fd3c4"], image: "/images/rayons/hygiene.webp" },
  { key: "beaute", tone: ["#e2708f", "#f6c4d0"], image: "/images/rayons/beaute.webp" },
  { key: "entretien", tone: ["#1f9a48", "#7fd06c"], image: "/images/rayons/entretien.webp" },
  { key: "mdd", tone: ["#e9b416", "#f8dc6a"], image: "/images/rayons/mdd.webp" },
  { key: "oneshot", tone: ["#e0262b", "#ff7a45"], image: "/images/rayons/one-shot.webp" },
] as const satisfies readonly { key: string; tone: Tone; image: string }[];

export type RayonKey = (typeof RAYONS)[number]["key"];

/** Les 8 rayons affichés en grande vignette sur l'accueil ; les autres en pastilles. */
export const RAYONS_VIGNETTES: RayonKey[] = [
  "salee",
  "sucree",
  "boissons",
  "aperitif",
  "cafe",
  "hygiene",
  "beaute",
  "entretien",
];
export const RAYONS_PASTILLES: RayonKey[] = ["mdd", "oneshot"];

export const POLES = [
  { key: "logo", tone: ["#ef7d2d", "#f9b866"], image: "/images/entreprises/pole-logo.webp" },
  { key: "supplies", tone: ["#7a4a2a", "#c08a57"], image: "/images/entreprises/pole-fournitures.webp" },
  { key: "tech", tone: ["#2b3038", "#69727f"], image: "/images/entreprises/pole-tech.webp" },
] as const satisfies readonly { key: string; tone: Tone; image: string }[];

export type PoleKey = (typeof POLES)[number]["key"];

/** Premiers écrans (photos sombres : conteneur ouvert, bureau). */
export const HERO_TONES = {
  sourcing: ["#c8571f", "#3a1d0f"],
  entreprises: ["#2f8f80", "#12302c"],
} as const satisfies Record<string, Tone>;
