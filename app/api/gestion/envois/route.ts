import { z } from "zod";
import { refus, repondre } from "@/lib/offres/acces";
import { apres } from "@/lib/offres/cache";
import { lireOffre } from "@/lib/offres/donnees";
import { actualiserResultats, arreter, avancer, envoiReelPossible, lireEnvois, reprendre, validerEnvoi } from "@/lib/offres/envoi/envoi";
import { DELAIS, PAR_JOUR } from "@/lib/offres/envoi/regles";
import { ecrire } from "@/lib/offres/route-gestion";
import { CODE_RE } from "@/lib/offres/types";

/**
 * GET : tous les envois de l'outil, dernière version connue ; les résultats récents se relisent dans Brevo après la réponse.
 * POST : valider, arrêter, reprendre. Tout est revérifié côté serveur (lib/offres/envoi/envoi.ts). Un premier lot du jour se
 * prépare après la réponse, dans la même limite de 300 secondes.
 */
export const maxDuration = 300;

export async function GET(requete: Request) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  try {
    const { valeur, perime } = await lireEnvois();
    apres(() => actualiserResultats().catch(() => {}));
    return repondre({ ok: true, envois: valeur ?? [], essai: !envoiReelPossible(), perime });
  } catch {
    return repondre({ ok: false, erreur: "serveur" }, 502);
  }
}

const idOffre = z.string().regex(CODE_RE);
const choix = z.object({
  enseignes: z.array(z.string().min(1).max(200)).max(20_000),
  delai: z.union(DELAIS.map((d) => z.literal(d))),
  exclureDecembre: z.boolean(),
  maximum: z.number().int().min(1).max(100_000).nullable(),
  parJour: z.number().int().min(PAR_JOUR.min).max(PAR_JOUR.max),
});
const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("valider"), idOffre, empreinte: z.string().regex(/^[0-9a-f]{64}$/), mode: z.enum(["Réel", "Essai"]), choix,
    attendu: z.number().int().min(0), verifie: z.literal(true),
  }),
  z.object({ action: z.literal("arreter"), idOffre }),
  z.object({ action: z.literal("reprendre"), idOffre }),
]);
export const POST = (requete: Request) =>
  ecrire(
    requete,
    actionSchema,
    async (corps) => {
      if (corps.action === "arreter") return arreter(corps.idOffre);
      const resultat = corps.action === "valider" ? await validerEnvoi(corps) : await reprendre(corps.idOffre);
      if (resultat.ok) {
        apres(async () => {
          // Le premier magasin qui ouvre son lien n'attend pas le Sheet.
          await lireOffre(corps.idOffre).catch(() => {});
          if (resultat.maintenant) await avancer(corps.idOffre, { insister: corps.action === "valider" && corps.mode === "Essai" });
        });
      }
      return resultat;
    },
    1024 * 1024,
  );
