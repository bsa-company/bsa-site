import "server-only";
import type { z } from "zod";
import { refus, repondre } from "./acces";
import type { Refus } from "./stockage";

const STATUTS: Record<string, number> = {
  invalide: 400, photo: 400, vide: 409, statut_change: 409, produit_inconnu: 404, offre_inconnue: 404, commande_inconnue: 404, mail: 502,
};
/** Résultat du script → réponse HTTP. */
export const rendre = (resultat: { ok: true } | Refus) => repondre(resultat, resultat.ok ? 200 : (STATUTS[resultat.erreur] ?? 502));

/** Route d'écriture de /gestion : session, origine, corps JSON vérifié, panne du script. */
export async function ecrire<T>(
  requete: Request,
  schema: z.ZodType<T>,
  action: (corps: T) => Promise<{ ok: true } | Refus>,
): Promise<Response> {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  let lu: z.ZodSafeParseResult<T>;
  try {
    const texte = await requete.text();
    if (texte.length > 64 * 1024) return repondre({ ok: false, erreur: "invalide" }, 400);
    lu = schema.safeParse(JSON.parse(texte));
  } catch {
    return repondre({ ok: false, erreur: "invalide" }, 400);
  }
  if (!lu.success) return repondre({ ok: false, erreur: "invalide" }, 400);
  try {
    return rendre(await action(lu.data));
  } catch {
    return repondre({ ok: false, erreur: "serveur" }, 502);
  }
}
