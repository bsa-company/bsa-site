import "server-only";
import { SANS_CACHE } from "./acces";

/** PDF affiché dans l'onglet, ou téléchargé avec `telecharger`. Jamais gardé par un cache, sauf demande contraire. */
export function reponsePdf(octets: Buffer, nom: string, { telecharger = false, cache = SANS_CACHE["Cache-Control"] } = {}) {
  const ascii = nom.normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/["\\/]/g, "");
  return new Response(new Uint8Array(octets), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${telecharger ? "attachment" : "inline"}; filename="${ascii}"`,
      "Cache-Control": cache,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
export const refusPdf = (statut: number, message: string) =>
  new Response(message, { status: statut, headers: { ...SANS_CACHE, "Content-Type": "text/plain; charset=utf-8" } });
