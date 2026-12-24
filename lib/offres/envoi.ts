import { MIN_DELAY_MS } from "@/lib/formulaires/envoi";
import type { DonneesCommande } from "./schema";
import type { ReponseCommande } from "./types";

/** Au-delà du délai de la route (30 s) : le navigateur n'abandonne pas avant d'avoir sa réponse. */
const DELAI_NAVIGATEUR_MS = 32_000;

/** Envoie la commande. Toute panne (réseau, délai, réponse illisible) devient « serveur » : le magasin peut réessayer. */
export async function envoyerCommande(donnees: DonneesCommande, arrivee: number, website: string): Promise<ReponseCommande> {
  const attente = MIN_DELAY_MS - (Date.now() - arrivee);
  if (attente > 0) await new Promise((suite) => setTimeout(suite, attente + 50));
  try {
    const reponse = await fetch("/api/offres/commande", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...donnees, website, elapsed: Date.now() - arrivee }),
      signal: AbortSignal.timeout(DELAI_NAVIGATEUR_MS),
    });
    const corps = (await reponse.json()) as ReponseCommande;
    return corps && typeof corps === "object" && "ok" in corps ? corps : { ok: false, raison: "serveur" };
  } catch {
    return { ok: false, raison: "serveur" };
  }
}
