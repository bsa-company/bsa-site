import { revalidateTag } from "next/cache";
import { z } from "zod";
import { envoyerTest } from "@/lib/offres/expedition";
import { ecrire } from "@/lib/offres/route-gestion";
import { LIMITES } from "@/lib/offres/schema-gestion";
import { etiquetteOffre, stockage } from "@/lib/offres/stockage";
import { CODE_RE } from "@/lib/offres/types";

/**
 * POST /api/gestion/offre : textes du mail, mail de test, statut. Le mail de test part vers la seule adresse de test,
 * choisie par le script. Le statut n'a pas encore de bouton : l'ouverture viendra avec l'envoi par Brevo (jour 3).
 */
export const maxDuration = 60;

const idOffre = z.string().regex(CODE_RE);
const statut = z.enum(["Brouillon", "Ouverte", "Fermée"]);
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("textes"), idOffre, objet: z.string().max(LIMITES.objet), introduction: z.string().max(LIMITES.introduction) }),
  z.object({ action: z.literal("test"), idOffre }),
  z.object({ action: z.literal("statut"), idOffre, de: statut, vers: statut }),
]);

export const POST = (requete: Request) =>
  ecrire(requete, actionSchema, async (corps) => {
    if (corps.action === "textes") return stockage.enregistrerTextes(corps.idOffre, corps.objet, corps.introduction);
    if (corps.action === "test") {
      const offre = await stockage.lireOffreGestion(corps.idOffre);
      return offre ? envoyerTest(offre) : { ok: false, erreur: "offre_inconnue" };
    }
    const resultat = await stockage.changerStatutOffre(corps.idOffre, corps.de, corps.vers);
    revalidateTag(etiquetteOffre(corps.idOffre), { expire: 0 });
    return resultat;
  });
