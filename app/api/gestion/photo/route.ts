import { refus, repondre } from "@/lib/offres/acces";
import { estJpegLisible } from "@/lib/offres/photos";
import { rendre } from "@/lib/offres/route-gestion";
import { stockage } from "@/lib/offres/stockage";

/** POST /api/gestion/photo : le JPEG seul, déjà réduit par le navigateur. Vercel refuse un corps de plus de 4,5 Mo. */
export const maxDuration = 60;
const POIDS_MAX = 4 * 1024 * 1024;

export async function POST(requete: Request) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  if (Number(requete.headers.get("content-length")) > POIDS_MAX) return repondre({ ok: false, erreur: "photo" }, 413);
  try {
    const octets = Buffer.from(await requete.arrayBuffer());
    if (octets.length > POIDS_MAX) return repondre({ ok: false, erreur: "photo" }, 413);
    if (!(await estJpegLisible(octets))) return repondre({ ok: false, erreur: "photo" }, 400);
    return rendre(await stockage.enregistrerPhoto(octets));
  } catch {
    return repondre({ ok: false, erreur: "serveur" }, 502);
  }
}
