import {
  Building2,
  CalendarDays,
  FileCheck,
  Gift,
  Handshake,
  LayoutGrid,
  MousePointerClick,
  PencilRuler,
  Store,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import type { Locale } from "@/i18n/routing";
import type messages from "@/messages/fr.json";
import { ACHATS_PUBLISHED } from "@/lib/goodies/config";
import { poleByKey, poleHref } from "@/lib/rayons";
import type { LocalizedHref } from "@/lib/seo";

type MenuLabel = keyof (typeof messages)["header"]["megaEntreprises"]["links"];

export type MenuEntry = {
  key: MenuLabel;
  /** Clé du libellé dans `header.megaEntreprises.links`. */
  label: MenuLabel;
  href: (locale: Locale) => LocalizedHref;
  icon: LucideIcon;
};

const pole = (key: "logo" | "supplies" | "tech") => (locale: Locale) => poleHref(poleByKey(key)!, locale);

/**
 * Menu « Entreprises » (cahier des pages, C0), dans cet ordre : en-tête (méga-menu), menu mobile, pied de page.
 * « Achats et conformité » n'apparaît que si la page est publiée (`ACHATS_PUBLISHED`).
 */
export const ENTREPRISES_MENU: MenuEntry[] = [
  { key: "all", label: "all", href: () => "/entreprises", icon: Building2 },
  { key: "goodies", label: "goodies", href: pole("logo"), icon: poleByKey("logo")!.icon },
  { key: "catalogue", label: "catalogue", href: () => "/entreprises/catalogue", icon: LayoutGrid },
  { key: "surMesure", label: "surMesure", href: () => "/entreprises/sur-mesure", icon: PencilRuler },
  { key: "kits", label: "kits", href: () => "/entreprises/kits-d-accueil", icon: UserPlus },
  { key: "seminaires", label: "seminaires", href: () => "/entreprises/seminaires-et-evenements", icon: CalendarDays },
  { key: "salons", label: "salons", href: () => "/entreprises/salons-professionnels", icon: Store },
  { key: "finAnnee", label: "finAnnee", href: () => "/entreprises/cadeaux-de-fin-d-annee", icon: Gift },
  { key: "affaires", label: "affaires", href: () => "/entreprises/cadeaux-d-affaires", icon: Handshake },
  { key: "supplies", label: "supplies", href: pole("supplies"), icon: poleByKey("supplies")!.icon },
  { key: "tech", label: "tech", href: pole("tech"), icon: poleByKey("tech")!.icon },
  ...(ACHATS_PUBLISHED
    ? [{ key: "achats" as const, label: "achats" as const, href: () => "/entreprises/achats-et-conformite" as const, icon: FileCheck }]
    : []),
  { key: "configurator", label: "configurator", href: () => "/entreprises/votre-logo", icon: MousePointerClick },
];

/**
 * Pages de la partie goodies (chemins internes next-intl) : le bouton « Demander un devis » de l'en-tête et de la barre
 * mobile y mène à /entreprises?pole=logo#devis (C0, point 9).
 */
export function isGoodiesPath(pathname: string, pole?: string): boolean {
  if (pathname === "/entreprises/[pole]") return pole === "logo";
  return (
    pathname.startsWith("/entreprises/catalogue") ||
    pathname.startsWith("/guides") ||
    [
      "/entreprises/votre-logo",
      "/entreprises/ma-selection",
      "/entreprises/sur-mesure",
      "/entreprises/kits-d-accueil",
      "/entreprises/seminaires-et-evenements",
      "/entreprises/salons-professionnels",
      "/entreprises/cadeaux-de-fin-d-annee",
      "/entreprises/cadeaux-d-affaires",
    ].includes(pathname)
  );
}
