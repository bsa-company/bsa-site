import { z } from "zod";
import { refus, repondre } from "@/lib/offres/acces";
import { ErreurBrevo } from "@/lib/offres/envoi/brevo";
import { envoiReelPossible } from "@/lib/offres/envoi/envoi";
import { chercherMagasins, reglerGroupes, resumeMagasins, synchroniser, type EtatSynchro } from "@/lib/offres/envoi/magasins";
import { MODES_GROUPE, NOMS_GROUPES, type ReglageGroupes } from "@/lib/offres/envoi/regles";
import { ecrire } from "@/lib/offres/route-gestion";

/**
 * GET : nombres, groupes sensibles, dernière synchronisation. `?q=` : recherche (jamais les codes des liens).
 * POST : une étape de synchronisation (la page enchaîne les étapes), réglage des groupes sensibles.
 */
export const maxDuration = 300;

export async function GET(requete: Request) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  try {
    const recherche = new URL(requete.url).searchParams.get("q");
    if (recherche !== null) return repondre({ ok: true, ...(await chercherMagasins(recherche.slice(0, 100))) });
    const { resume, perime } = await resumeMagasins();
    return repondre({ ok: true, resume, essai: !envoiReelPossible(), perime });
  } catch {
    return repondre({ ok: false, erreur: "serveur" }, 502);
  }
}

const reglage = z.object(Object.fromEntries(NOMS_GROUPES.map((g) => [g, z.enum(MODES_GROUPE)]))) as unknown as z.ZodType<ReglageGroupes>;
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("synchroniser"), nouvelle: z.boolean() }),
  z.object({ action: z.literal("groupes"), reglage }),
]);
export const POST = (requete: Request) =>
  ecrire(requete, actionSchema, async (corps): Promise<{ ok: true; etat?: EtatSynchro } | { ok: false; erreur: string; message?: string }> => {
    if (corps.action === "groupes") return reglerGroupes(corps.reglage);
    try {
      return await synchroniser(corps.nouvelle);
    } catch (erreur) {
      if (erreur instanceof ErreurBrevo) return { ok: false, erreur: "brevo", message: erreur.message };
      throw erreur;
    }
  });
