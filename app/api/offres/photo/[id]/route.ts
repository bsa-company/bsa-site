import { stockage } from "@/lib/offres/stockage";
import { PHOTO_RE } from "@/lib/offres/types";

/**
 * GET /api/offres/photo/[id] : photo d'un produit, lue dans le dossier Drive privé. Le script ne rend que les photos
 * citées dans Produits ou Produits des offres. Une nouvelle photo a un nouvel identifiant : cache d'un an.
 */
export const maxDuration = 30;

const SANS_CACHE = { "Cache-Control": "no-store" };

export async function GET(_requete: Request, { params }: RouteContext<"/api/offres/photo/[id]">) {
  const { id } = await params;
  if (!PHOTO_RE.test(id)) return new Response(null, { status: 404, headers: SANS_CACHE });
  try {
    const photo = await (await stockage()).lirePhoto(id);
    if (!photo) return new Response(null, { status: 404, headers: SANS_CACHE });
    return new Response(photo.octets, {
      headers: {
        "Content-Type": photo.type,
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response(null, { status: 502, headers: SANS_CACHE });
  }
}
