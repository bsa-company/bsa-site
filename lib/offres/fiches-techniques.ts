import "server-only";
import { fichierGarde } from "./cache";
import { stockage } from "./stockage";

/**
 * Fiche technique (PDF déposé par BSA), telle quelle. Absente ou pas citée : l'erreur est renvoyée, rien n'est gardé.
 * Comme pour les photos, /gestion a sa propre copie : une fiche pas encore citée ne s'ouvre jamais par l'adresse publique.
 */
export class FicheInconnue extends Error {}

export const lireFiche = (id: string, gestion = false): Promise<Buffer> =>
  fichierGarde(`fiche:${gestion ? "gestion" : "publique"}:${id}`, async () => {
    const octets = await stockage.lireFicheTechnique(id, gestion);
    if (!octets) throw new FicheInconnue("fiche technique inconnue");
    return { octets, garder: true };
  });

export const NOM_FICHE = "BSA_Fiche_technique.pdf";
