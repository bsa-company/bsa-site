import { z } from "zod";
import { apres } from "@/lib/offres/cache";
import { changerStatutOffre, enregistrerTextes, lireBrouillon, lireOffre, lireOffreGestion } from "@/lib/offres/donnees";
import { envoyerTest, pdfOffre } from "@/lib/offres/expedition";
import { ecrire } from "@/lib/offres/route-gestion";
import { LIMITES } from "@/lib/offres/schema-gestion";
import type { Refus } from "@/lib/offres/stockage";
import { CODE_RE, type OffreGestion } from "@/lib/offres/types";

/**
 * POST /api/gestion/offre : préparer (le brouillon, copie des produits cochés, et son PDF en arrière-plan), textes du mail, mail de test, statut. Le mail de test part vers la seule adresse de test,
 * choisie par le script. Le statut n'a pas encore de bouton : l'ouverture viendra avec l'envoi par Brevo (jour 3).
 */
export const maxDuration = 60;

const idOffre = z.string().regex(CODE_RE);
const statut = z.enum(["Brouillon", "Ouverte", "Fermée"]);
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("preparer") }),
  z.object({ action: z.literal("textes"), idOffre, objet: z.string().max(LIMITES.objet), introduction: z.string().max(LIMITES.introduction) }),
  z.object({ action: z.literal("test"), idOffre }),
  z.object({ action: z.literal("statut"), idOffre, de: statut, vers: statut }),
]);

export const POST = (requete: Request) =>
  ecrire(requete, actionSchema, async (corps): Promise<{ ok: true; offre?: OffreGestion; perime?: boolean } | Refus> => {
    if (corps.action === "preparer") {
      const { valeur: offre, perime } = await lireBrouillon();
      if (!offre) return { ok: false, erreur: "vide" };
      apres(() => pdfOffre(offre));
      return { ok: true, offre, perime };
    }
    if (corps.action === "textes") return enregistrerTextes(corps.idOffre, corps.objet, corps.introduction);
    if (corps.action === "test") {
      const offre = await lireOffreGestion(corps.idOffre);
      return offre ? envoyerTest(offre) : { ok: false, erreur: "offre_inconnue" };
    }
    const resultat = await changerStatutOffre(corps.idOffre, corps.de, corps.vers);
    // Le premier magasin qui ouvre son lien n'attend pas le Sheet.
    if (resultat.ok && corps.vers === "Ouverte") apres(() => lireOffre(corps.idOffre));
    return resultat;
  });
