import { revalidatePath, revalidateTag } from "next/cache";
import { SiteRevalidate } from "@/lib/bsa/contract";
import { hashBody, isSignatureValid } from "@/lib/bsa/signature";

/**
 * POST /api/revalidate : appel signé de la plateforme BSA quand des objets du catalogue changent (au plus une fois par
 * minute). Code de l'onglet principal d'Isaac, recopié tel quel, à deux adaptations près imposées par Next 16 avec
 * Cache Components : pas d'export `runtime` (interdit ; Node.js est le runtime par défaut) et `revalidateTag` avec
 * son second argument ("max"). Sans secret (phase 1) : 404.
 */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.BSA_SITE_SECRET;
  if (!secret) return new Response(null, { status: 404 });
  const raw = Buffer.from(await request.arrayBuffer());
  const bodyHash = hashBody(raw);
  const url = new URL(request.url);
  const isValid = bodyHash === request.headers.get("x-bsa-body") && isSignatureValid({
    secret,
    method: "POST",
    path: url.pathname + url.search,
    timestamp: request.headers.get("x-bsa-timestamp") ?? undefined,
    signature: request.headers.get("x-bsa-signature") ?? undefined,
    bodyHash,
  });
  if (!isValid) return new Response(null, { status: 401 });
  let value: unknown = null;
  try { value = JSON.parse(raw.toString("utf8")); } catch { return new Response(null, { status: 400 }); }
  if (!SiteRevalidate.safeParse(value).success) return new Response(null, { status: 400 });
  revalidateTag("catalogue", "max");
  revalidatePath("/entreprises", "layout");
  revalidatePath("/en/business", "layout");
  return Response.json({ ok: true });
}
