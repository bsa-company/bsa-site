import type { Saisie } from "@/lib/offres/schema-gestion";

/** Saisies de produit gardées dans l'onglet (`sessionStorage`) : rechargement, session expirée, enregistrement raté. */
export type Brouillon = { id: string; saisie: Saisie; /** Produit que le Google Sheet ne connaît pas encore. */ nouveau?: boolean };

const nom = (id: string | null) => `bsa:gestion:produit:v1:${id ?? "nouveau"}`;
export function lireBrouillon(id: string | null, vide: Saisie): Brouillon | null {
  try {
    const lu = JSON.parse(window.sessionStorage.getItem(nom(id)) ?? "null") as Brouillon | null;
    return lu?.id && lu.saisie ? { ...lu, saisie: { ...vide, ...lu.saisie } } : null;
  } catch {
    return null;
  }
}
export function garderBrouillon(id: string | null, brouillon: Brouillon | null) {
  try {
    if (brouillon) window.sessionStorage.setItem(nom(id), JSON.stringify(brouillon));
    else window.sessionStorage.removeItem(nom(id));
  } catch {
    // Stockage refusé : la saisie reste dans la page.
  }
}
