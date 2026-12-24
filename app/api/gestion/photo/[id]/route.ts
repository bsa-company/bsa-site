import { refus, SANS_CACHE } from "@/lib/offres/acces";
import { photoReduite } from "@/lib/offres/photos";
import { PHOTO_RE } from "@/lib/offres/types";

/** GET /api/gestion/photo/[id] : photo du formulaire et vignette de la liste (`?l=160`), y compris avant l'enregistrement du produit. */
export const maxDuration = 30;

export async function GET(requete: Request, { params }: RouteContext<"/api/gestion/photo/[id]">) {
  const refuse = await refus(requete);
  if (refuse) return refuse;
  const { id } = await params;
  if (!PHOTO_RE.test(id)) return new Response(null, { status: 404, headers: SANS_CACHE });
  try {
    const vignette = new URL(requete.url).searchParams.get("l") === "160";
    return new Response(new Uint8Array(await photoReduite(id, vignette ? 160 : 1200, 80, true)), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400", "X-Content-Type-Options": "nosniff" },
    });
  } catch {
    return new Response(null, { status: 404, headers: SANS_CACHE });
  }
}
