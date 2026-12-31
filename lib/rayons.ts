import {
  Blocks,
  Coffee,
  Cookie,
  CupSoda,
  Droplets,
  Laptop,
  type LucideIcon,
  PackageOpen,
  Popcorn,
  ShoppingBasket,
  Sparkles,
  SprayCan,
  Stamp,
  Tag,
  Zap,
} from "lucide-react";
import type { Locale } from "@/i18n/routing";
import { POLE_SLUGS } from "@/lib/pole-slugs";
import { RAYON_SLUGS } from "@/lib/rayon-slugs";

/**
 * Rayons du Sourcing (validés) et pôles de l'univers Entreprises.
 * - `slug` : URL localisée de la page rayon (lib/rayon-slugs.ts : `/sourcing/epicerie-salee`, `/en/sourcing/savoury-grocery`).
 * - `icon` : icône de l'emplacement photo en attendant l'image (règle A2).
 * - `image` : fichier attendu par <Media> dans /public (voir docs/images-a-generer.md).
 */
export const RAYONS = [
  {
    key: "salee",
    slug: RAYON_SLUGS.salee,
    icon: ShoppingBasket,
    image: "/images/rayons/epicerie-salee.webp",
  },
  {
    key: "sucree",
    slug: RAYON_SLUGS.sucree,
    icon: Cookie,
    image: "/images/rayons/epicerie-sucree.webp",
  },
  { key: "boissons", slug: RAYON_SLUGS.boissons, icon: CupSoda, image: "/images/rayons/boissons.webp" },
  { key: "aperitif", slug: RAYON_SLUGS.aperitif, icon: Popcorn, image: "/images/rayons/aperitif.webp" },
  { key: "cafe", slug: RAYON_SLUGS.cafe, icon: Coffee, image: "/images/rayons/cafe-the.webp" },
  { key: "hygiene", slug: RAYON_SLUGS.hygiene, icon: Droplets, image: "/images/rayons/hygiene.webp" },
  { key: "beaute", slug: RAYON_SLUGS.beaute, icon: Sparkles, image: "/images/rayons/beaute.webp" },
  {
    key: "entretien",
    slug: RAYON_SLUGS.entretien,
    icon: SprayCan,
    image: "/images/rayons/entretien.webp",
  },
  { key: "jouets", slug: RAYON_SLUGS.jouets, icon: Blocks, image: "/images/rayons/jouets.webp" },
  { key: "mdd", slug: RAYON_SLUGS.mdd, icon: Tag, image: "/images/rayons/mdd.webp" },
  { key: "oneshot", slug: RAYON_SLUGS.oneshot, icon: Zap, image: "/images/rayons/one-shot.webp" },
] as const satisfies readonly {
  key: string;
  slug: Record<Locale, string>;
  icon: LucideIcon;
  image: string;
}[];

export type Rayon = (typeof RAYONS)[number];
export type RayonKey = Rayon["key"];

/** Les 9 rayons affichés en grande carte (nombre du menu Sourcing) ; MDD et One Shot en pastilles. */
export const RAYONS_CARTES: RayonKey[] = [
  "salee",
  "sucree",
  "boissons",
  "aperitif",
  "cafe",
  "hygiene",
  "beaute",
  "entretien",
  "jouets",
];
export const RAYONS_PASTILLES: RayonKey[] = ["mdd", "oneshot"];

export const RAYON_KEYS = RAYONS.map((rayon) => rayon.key) as RayonKey[];

export function rayonByKey(key: string): Rayon | undefined {
  return RAYONS.find((rayon) => rayon.key === key);
}

/** Rayon correspondant à un segment d'URL, dans la langue donnée. */
export function rayonBySlug(locale: Locale, slug: string): Rayon | undefined {
  return RAYONS.find((rayon) => rayon.slug[locale] === slug);
}

/** Lien typé vers la page d'un rayon (next-intl), dans la langue donnée. */
export function rayonHref(rayon: Rayon, locale: Locale) {
  return { pathname: "/sourcing/[rayon]", params: { rayon: rayon.slug[locale] } } as const;
}

/** Types de demande du formulaire de devis. */
export const DEMANDE_TYPES = ["produit", "mdd", "oneshot"] as const;
export type DemandeType = (typeof DEMANDE_TYPES)[number];

/**
 * Lien vers le formulaire de devis de /sourcing, rayon et type pré-sélectionnés
 * (`/sourcing?rayon=boissons&type=mdd#devis`).
 */
export function devisHref(rayon?: RayonKey, type?: DemandeType) {
  const query: Record<string, string> = {};
  if (rayon) query.rayon = rayon;
  if (type) query.type = type;
  return { pathname: "/sourcing" as const, query, hash: "devis" };
}

/**
 * Pôles de l'univers Entreprises (session 3) : une page par pôle, à l'URL localisée
 * (`/entreprises/personnalisation`, `/en/business/custom-merchandise`, lib/pole-slugs.ts).
 */
export const POLES = [
  { key: "logo", slug: POLE_SLUGS.logo, icon: Stamp, image: "/images/entreprises/pole-logo.webp" },
  {
    key: "supplies",
    slug: POLE_SLUGS.supplies,
    icon: PackageOpen,
    image: "/images/entreprises/pole-fournitures.webp",
  },
  { key: "tech", slug: POLE_SLUGS.tech, icon: Laptop, image: "/images/entreprises/pole-tech.webp" },
] as const satisfies readonly { key: string; slug: Record<Locale, string>; icon: LucideIcon; image: string }[];

export type Pole = (typeof POLES)[number];
export type PoleKey = Pole["key"];
export const POLE_KEYS = POLES.map((pole) => pole.key) as PoleKey[];

export function poleByKey(key: string): Pole | undefined {
  return POLES.find((pole) => pole.key === key);
}

/** Pôle correspondant à un segment d'URL, dans la langue donnée. */
export function poleBySlug(locale: Locale, slug: string): Pole | undefined {
  return POLES.find((pole) => pole.slug[locale] === slug);
}

/** Lien typé vers la page d'un pôle (next-intl), dans la langue donnée. */
export function poleHref(pole: Pole, locale: Locale) {
  return { pathname: "/entreprises/[pole]", params: { pole: pole.slug[locale] } } as const;
}

/**
 * Lien vers le formulaire de devis de /entreprises : pôle pré-coché (`?pole=tech`) et, depuis le configurateur,
 * produits et quantités pré-remplis (`?pack=mug-face-50_tshirt-coeur-100`, voir lib/configurateur/pack.ts).
 */
export function devisEntreprisesHref(pole?: PoleKey, pack?: string) {
  const query: Record<string, string> = {};
  if (pole) query.pole = pole;
  if (pack) query.pack = pack;
  return { pathname: "/entreprises" as const, query, hash: "devis" };
}
