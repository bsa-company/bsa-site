import { z } from "zod";
import { refus, repondre } from "@/lib/offres/acces";
import { apres } from "@/lib/offres/cache";
import { archiverProduit, cocherProduits, enregistrerProduit, lireGestion } from "@/lib/offres/donnees";
import { photoReduite } from "@/lib/offres/photos";
import { produitSaisiSchema } from "@/lib/offres/schema-gestion";
import { ecrire } from "@/lib/offres/route-gestion";
import { CODE_RE } from "@/lib/offres/types";

/** GET : la liste, dernière version connue (`perime` : une relecture du Sheet est en cours). POST : enregistrer, archiver ou restaurer, cocher ou décocher. */
export const maxDuration = 30;

export async function GET(requete: Request) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  try {
    const { valeur, perime } = await lireGestion();
    return repondre({ ok: true, ...valeur, perime });
  } catch {
    return repondre({ ok: false, erreur: "serveur" }, 502);
  }
}

const id = z.string().regex(CODE_RE);
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("enregistrer"), nouveau: z.boolean(), produit: produitSaisiSchema }),
  z.object({ action: z.literal("archiver"), id, archive: z.boolean() }),
  z.object({ action: z.literal("cocher"), ids: z.array(id).min(1).max(500), selectionne: z.boolean() }),
]);

export const POST = (requete: Request) =>
  ecrire(requete, actionSchema, (corps) => {
    if (corps.action === "archiver") return archiverProduit(corps.id, corps.archive);
    if (corps.action === "cocher") return cocherProduits(corps.ids, corps.selectionne);
    // Photos prêtes pour la fiche et le mail.
    const photos = [corps.produit.photo, ...corps.produit.supplements.map((s) => s.photo)];
    apres(() => Promise.allSettled(photos.map((photo) => photoReduite(photo, 1200, 80, true))));
    return enregistrerProduit({ ...corps.produit, nouveau: corps.nouveau });
  });
