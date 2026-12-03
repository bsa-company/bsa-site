"use client";

import { useLocale } from "next-intl";
import { getPathname, usePathname } from "@/i18n/navigation";

/** Lien vers une section de l'accueil : `#contact` sur l'accueil, `/en#contact` ailleurs. */
export function useHomeAnchor() {
  const pathname = usePathname();
  const locale = useLocale();
  return (id: string) =>
    pathname === "/" ? `#${id}` : `${getPathname({ locale, href: "/" })}#${id}`;
}
