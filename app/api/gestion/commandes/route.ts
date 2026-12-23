import { refus, repondre } from "@/lib/offres/acces";
import { stockage } from "@/lib/offres/stockage";

export const maxDuration = 30;

export async function GET(requete: Request) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  try {
    return repondre({ ok: true, ...(await stockage.lireCommandes()) });
  } catch {
    return repondre({ ok: false, erreur: "serveur" }, 502);
  }
}
