import { MIN_DELAY_MS } from "@/lib/formulaires/envoi";
import { apres } from "@/lib/offres/cache";
import { creerCommande, lireCommande, oublierOffre } from "@/lib/offres/donnees";
import { envoyerMails } from "@/lib/offres/expedition";
import { jetonDuBon } from "@/lib/offres/jetons";
import { commandeSchema } from "@/lib/offres/schema";
import type { ReponseCommande } from "@/lib/offres/types";

/**
 * POST /api/offres/commande : enregistre la commande d'un magasin. Runtime Node.js (celui par défaut : l'export
 * `runtime` est interdit avec Cache Components). Le script a 25 s ; la route répond avant que Vercel ne la coupe.
 * Anti-spam des formulaires du site (champ piège, 3 s au minimum), avec une différence : un envoi écarté reçoit un
 * refus et non un faux succès, car on n'annonce jamais une commande qui n'est pas enregistrée.
 * UN seul appel au script avant la réponse. Les mails et le PDF partent APRÈS la réponse : leur panne ne retarde ni n'annule jamais une commande enregistrée.
 */
export const maxDuration = 60;

const CORPS_MAX = 64 * 1024;
const STATUTS = { invalide: 400, offre_fermee: 409, offre_inconnue: 404, magasin_inconnu: 404, montants: 409, serveur: 502 };

function repondre(corps: ReponseCommande) {
  return Response.json(corps, { status: corps.ok ? 200 : STATUTS[corps.raison], headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(requete: Request) {
  let corps: Record<string, unknown>;
  try {
    const texte = await requete.text();
    if (texte.length > CORPS_MAX) return repondre({ ok: false, raison: "invalide" });
    corps = JSON.parse(texte);
  } catch {
    return repondre({ ok: false, raison: "invalide" });
  }
  if (!corps || typeof corps !== "object" || corps.website || !(Number(corps.elapsed) >= MIN_DELAY_MS)) {
    return repondre({ ok: false, raison: "invalide" });
  }
  const donnees = commandeSchema.safeParse(corps);
  if (!donnees.success) return repondre({ ok: false, raison: "invalide" });

  try {
    const resultat = await creerCommande(donnees.data);
    if (resultat.ok) {
      const { numero, type, lignes, mailMagasin, mailBsa } = resultat.commande;
      // Envoi rejoué : le script ne renvoie jamais un mail déjà parti.
      if (!mailMagasin || !mailBsa) {
        apres(async () => {
          const commande = resultat.complete ?? (await lireCommande(numero)).valeur;
          if (commande) await envoyerMails(commande, ["reception", "alerte"]);
        });
      }
      return repondre({ ok: true, commande: { numero, type, lignes, jeton: jetonDuBon(numero) } });
    }
    // L'offre en cache n'est plus à jour : la page rechargée doit montrer les bons montants tout de suite.
    await oublierOffre(donnees.data.idOffre);
    if (resultat.erreur === "montants") return repondre({ ok: false, raison: "montants", produits: resultat.produits });
    return repondre({ ok: false, raison: resultat.erreur });
  } catch {
    return repondre({ ok: false, raison: "serveur" });
  }
}
