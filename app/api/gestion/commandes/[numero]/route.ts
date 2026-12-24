import { z } from "zod";
import { refus, repondre } from "@/lib/offres/acces";
import { apres } from "@/lib/offres/cache";
import { changerStatut, lireCommande } from "@/lib/offres/donnees";
import { envoyerMails, natureMagasin } from "@/lib/offres/expedition";
import { NUMERO_RE } from "@/lib/offres/jetons";
import { ecrire } from "@/lib/offres/route-gestion";
import { STATUTS_COMMANDE, type CommandeComplete } from "@/lib/offres/types";

/** GET : la commande à jour. POST : changer le statut, ou renvoyer un mail en échec. */
export const maxDuration = 60;

type Contexte = RouteContext<"/api/gestion/commandes/[numero]">;

export async function GET(requete: Request, { params }: Contexte) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  const { numero } = await params;
  try {
    const { valeur: commande, perime } = NUMERO_RE.test(numero) ? await lireCommande(numero) : { valeur: null, perime: false };
    return commande ? repondre({ ok: true, commande, perime }) : repondre({ ok: false, erreur: "commande_inconnue" }, 404);
  } catch {
    return repondre({ ok: false, erreur: "serveur" }, 502);
  }
}

const statut = z.enum(STATUTS_COMMANDE);
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("statut"), de: statut, vers: statut }),
  z.object({ action: z.literal("renvoyer"), cible: z.enum(["magasin", "bsa"]) }),
]);

export async function POST(requete: Request, { params }: Contexte) {
  const { numero } = await params;
  return ecrire(requete, actionSchema, async (corps): Promise<{ ok: true; commande: CommandeComplete | null } | { ok: false; erreur: string; statut?: string }> => {
    if (!NUMERO_RE.test(numero)) return { ok: false, erreur: "commande_inconnue" };
    if (corps.action === "statut") {
      const resultat = await changerStatut(numero, corps.de, corps.vers);
      if (!resultat.ok) return resultat;
      // Le statut est enregistré. Le mail part après la réponse : sa panne, ou une coupure, se voit dans son état.
      if (corps.vers === "Confirmée") {
        apres(async () => {
          const commande = resultat.commande ?? (await lireCommande(numero)).valeur;
          if (commande) await envoyerMails(commande, ["confirmation"]);
        });
      }
      return { ok: true, commande: resultat.commande };
    }
    const { valeur: commande } = await lireCommande(numero);
    if (!commande) return { ok: false, erreur: "commande_inconnue" };
    await envoyerMails(commande, [corps.cible === "bsa" ? "alerte" : natureMagasin(commande)], true);
    // Copie corrigée par l'envoi, ou relue si le script n'a pas répondu.
    return { ok: true, commande: await lireCommande(numero).then((lu) => lu.valeur, () => null) };
  });
}
