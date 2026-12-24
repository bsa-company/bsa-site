import { connection } from "next/server";
import { egaux } from "@/lib/offres/acces";
import { avancerTout } from "@/lib/offres/envoi/envoi";

/**
 * GET /api/taches/offres : tâche planifiée de Vercel (vercel.json), chaque matin ouvré, en deux passages (entre 6 h et 7 h, puis
 * entre 7 h et 8 h, heure universelle : l'offre gratuite ne garantit que l'heure). Relancer ne crée jamais de second lot. Si
 * aucun passage n'a lieu, rien ne part.
 * Vercel envoie `Authorization: Bearer CRON_SECRET`. Secret absent ou trop court : route fermée.
 */
export const maxDuration = 300;

export async function GET(requete: Request) {
  await connection();
  const entetes = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  const secret = process.env.CRON_SECRET ?? "";
  if (secret.length < 16 || !egaux(requete.headers.get("authorization") ?? "", `Bearer ${secret}`)) {
    return Response.json({ ok: false }, { status: 401, headers: entetes });
  }
  try {
    // Premier passage : une panne passagère de Brevo laisse sa chance au second.
    const resultats = await avancerTout(new Date().getUTCHours() >= 7);
    return Response.json({ ok: true, envois: Object.values(resultats) }, { headers: entetes });
  } catch (erreur) {
    console.error(`[offres] tâche du matin : ${(erreur as Error)?.message}`);
    return Response.json({ ok: false }, { status: 502, headers: entetes });
  }
}
