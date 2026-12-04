import type { ApiResponse } from "@/lib/formulaires/envoi";
import { formsServerMode, forwardToScript, prepareSubmission } from "@/lib/formulaires/serveur";

/**
 * POST /api/formulaires (session 4) : devis Sourcing, devis Entreprises (avec logo facultatif), inscription One Shot.
 * Runtime Node.js (celui par défaut : avec Cache Components, l'export `runtime` n'est pas autorisé).
 *
 * 1. Variables absentes → 503 `fallback` : le navigateur ouvre l'e-mail pré-rempli (mode de secours).
 * 2. Corps trop gros (> 4,5 Mo, limite de Vercel) ou illisible → 413 / 400.
 * 3. Anti-spam (champ piège, moins de 3 s) → 200 « succès », rien n'est enregistré.
 * 4. Validation zod (mêmes schémas que le navigateur) → 400 `invalid`.
 * 5. Relais vers Apps Script (12 s au maximum) → 200, ou 502 / 504.
 */
export const maxDuration = 20;

const MAX_BODY = 4.5 * 1024 * 1024;

function reply(body: ApiResponse, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  if (!formsServerMode()) return reply({ ok: false, reason: "fallback" }, 503);

  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return reply({ ok: false, reason: "invalid" }, 413);
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > MAX_BODY) return reply({ ok: false, reason: "invalid" }, 413);
    body = JSON.parse(text);
  } catch {
    return reply({ ok: false, reason: "invalid" }, 400);
  }

  const prepared = prepareSubmission(body);
  if (prepared.kind === "spam") return reply({ ok: true });
  if (prepared.kind === "invalid") return reply({ ok: false, reason: "invalid" }, 400);

  const result = await forwardToScript(prepared);
  if (!result.ok) return reply({ ok: false, reason: result.reason }, result.reason === "timeout" ? 504 : 502);
  return reply({ ok: true, logo: prepared.logoStatus });
}
