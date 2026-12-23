import { z } from "zod";
import { produitSaisiSchema } from "@/lib/offres/schema-gestion";
import { ecrire } from "@/lib/offres/route-gestion";
import { stockage } from "@/lib/offres/stockage";
import { CODE_RE } from "@/lib/offres/types";

/** POST /api/gestion/produits : enregistrer, archiver ou restaurer, cocher ou décocher. */
export const maxDuration = 30;

const id = z.string().regex(CODE_RE);
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("enregistrer"), nouveau: z.boolean(), produit: produitSaisiSchema }),
  z.object({ action: z.literal("archiver"), id, archive: z.boolean() }),
  z.object({ action: z.literal("cocher"), ids: z.array(id).min(1).max(500), selectionne: z.boolean() }),
]);

export const POST = (requete: Request) =>
  ecrire(requete, actionSchema, (corps) => {
    if (corps.action === "enregistrer") return stockage.enregistrerProduit({ ...corps.produit, nouveau: corps.nouveau });
    if (corps.action === "archiver") return stockage.archiverProduit(corps.id, corps.archive);
    return stockage.cocherProduits(corps.ids, corps.selectionne);
  });
