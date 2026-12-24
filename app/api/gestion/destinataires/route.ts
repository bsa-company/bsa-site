import { refus, repondre } from "@/lib/offres/acces";
import { lireBrouillon } from "@/lib/offres/donnees";
import { empreinteOffre } from "@/lib/offres/envoi/campagne";
import { envoiPossiblePour, premierDepart } from "@/lib/offres/envoi/envoi";
import { casesDesMagasins } from "@/lib/offres/envoi/magasins";
import { stockage } from "@/lib/offres/stockage";

/** GET : de quoi compter les destinataires dans la page (nombres par enseigne, aucune adresse), et l'état du mail de test. */
export const maxDuration = 120;

export async function GET(requete: Request) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  try {
    const [{ cases, reglage, perime }, { valeur: offre }] = await Promise.all([casesDesMagasins(), lireBrouillon()]);
    if (!offre) return repondre({ ok: false, erreur: "vide" }, 409);
    const empreinte = empreinteOffre(offre);
    const teste = (await stockage.lireTest(offre.id)) === empreinte;
    return repondre({ ok: true, cases, reglage, essai: !envoiPossiblePour(offre), debut: premierDepart(), teste: teste ? empreinte : null, perime });
  } catch {
    return repondre({ ok: false, erreur: "serveur" }, 502);
  }
}
