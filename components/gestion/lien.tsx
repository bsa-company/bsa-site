import type { ComponentProps } from "react";

/**
 * Navigation de /gestion par vrais chargements de page (et non `next/link`) : le routeur garde les pages déjà vues, qui
 * montreraient une ancienne liste après un enregistrement. Ici, chaque écran relit le Google Sheet.
 */
export const Lien = (proprietes: ComponentProps<"a">) => <a {...proprietes} />;
export function allerA(adresse: string, { remplacer = false } = {}) {
  if (remplacer) window.location.replace(adresse);
  else window.location.href = adresse;
}
