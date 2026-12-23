import { z } from "zod";
import { refus, repondre } from "@/lib/offres/acces";
import { envoyerMails, natureMagasin } from "@/lib/offres/expedition";
import { NUMERO_RE } from "@/lib/offres/jetons";
import { ecrire } from "@/lib/offres/route-gestion";
import { stockage } from "@/lib/offres/stockage";
import { STATUTS_COMMANDE, type CommandeComplete } from "@/lib/offres/types";

/** GET : la commande à jour. POST : changer le statut, ou renvoyer un mail en échec. */
export const maxDuration = 60;

type Contexte = RouteContext<"/api/gestion/commandes/[numero]">;

export async function GET(requete: Request, { params }: Contexte) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  const { numero } = await params;
  try {
    const commande = NUMERO_RE.test(numero) ? await stockage.lireCommande(numero) : null;
    return commande ? repondre({ ok: true, commande }) : repondre({ ok: false, erreur: "commande_inconnue" }, 404);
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
      const resultat = await stockage.changerStatutCommande(numero, corps.de, corps.vers);
      if (!resultat.ok) return resultat;
      // Le statut est enregistré : la panne du mail se voit dans son état, jamais comme un échec de la confirmation.
      if (corps.vers === "Confirmée") await envoyerMails(numero, ["confirmation"]);
    } else {
      const commande = await stockage.lireCommande(numero);
      if (!commande) return { ok: false, erreur: "commande_inconnue" };
      await envoyerMails(numero, [corps.cible === "bsa" ? "alerte" : natureMagasin(commande)], true);
    }
    return { ok: true, commande: await stockage.lireCommande(numero).catch(() => null) };
  });
}
