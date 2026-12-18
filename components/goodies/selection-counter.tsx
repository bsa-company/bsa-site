"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useSelection } from "@/lib/goodies/stockage";

/**
 * Compteur « Ma sélection ({n}) » de l'en-tête et du menu mobile (cahier des pages, A6) : rendu dans le navigateur
 * seulement (pas d'écart d'hydratation), affiché à partir d'un objet, mis à jour à chaque changement, y compris
 * depuis un autre onglet (événement `storage`).
 */
export function SelectionCounter({ className, onNavigate }: { className?: string; onNavigate?: () => void }) {
  const t = useTranslations("header");
  const selection = useSelection();
  if (selection === "serveur" || !selection || selection.length < 1) return null;
  const n = selection.length;
  return (
    <Link href="/entreprises/ma-selection" onClick={onNavigate} aria-label={t("selectionAria", { n })} className={className}>
      {t("selection", { n })}
    </Link>
  );
}
