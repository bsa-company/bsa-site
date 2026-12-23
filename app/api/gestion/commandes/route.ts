import { refus, repondre } from "@/lib/offres/acces";
import { lireCommandes } from "@/lib/offres/donnees";

export const maxDuration = 30;

/** Liste des commandes, avec le détail des plus récentes (`perime` : une relecture du Sheet est en cours). */
export async function GET(requete: Request) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  try {
    const { valeur, perime } = await lireCommandes();
    return repondre({ ok: true, ...valeur, perime });
  } catch {
    return repondre({ ok: false, erreur: "serveur" }, 502);
  }
}
