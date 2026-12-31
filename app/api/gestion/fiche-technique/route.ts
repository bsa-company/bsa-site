import { refus, repondre } from "@/lib/offres/acces";
import { defautDeLaFiche, FICHE_MAX } from "@/lib/offres/pdf/assemblage";
import { rendre } from "@/lib/offres/route-gestion";
import { stockage } from "@/lib/offres/stockage";

/** POST /api/gestion/fiche-technique : le PDF seul. Son vrai contenu est vérifié ici, pas son nom. */
export const maxDuration = 60;

export async function POST(requete: Request) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  if (Number(requete.headers.get("content-length")) > FICHE_MAX) return repondre({ ok: false, erreur: "trop_lourd" }, 413);
  try {
    const octets = Buffer.from(await requete.arrayBuffer());
    const defaut = await defautDeLaFiche(octets);
    if (defaut) return repondre({ ok: false, erreur: defaut }, defaut === "trop_lourd" ? 413 : 400);
    return rendre(await stockage.enregistrerFicheTechnique(octets));
  } catch {
    return repondre({ ok: false, erreur: "serveur" }, 502);
  }
}
