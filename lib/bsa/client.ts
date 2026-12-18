import "server-only";
import { signedHeaders } from "./signature";

export type BsaAnswer<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string; errors?: { field: string; message: string }[] };

export const isBsaOn = (): boolean => Boolean(process.env.BSA_API_URL && process.env.BSA_SITE_SECRET);

/** Adresse IP du visiteur, pour la limite par visiteur de la plateforme. Jamais enregistrée. */
export const visitorIpOf = (request: Request): string | null =>
  request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null;

/** `path` commence par /site/v1/. Il est signé tel quel, chaîne de requête comprise. */
export async function callBsa<T>(
  method: "GET" | "POST",
  path: string,
  options: { body?: Buffer; contentType?: string; visitorIp?: string | null } = {},
): Promise<BsaAnswer<T>> {
  const body = options.body ?? Buffer.alloc(0);
  const headers: Record<string, string> = signedHeaders(process.env.BSA_SITE_SECRET!, method, path, body);
  if (method === "POST") headers["content-type"] = options.contentType ?? "application/json";
  if (method === "POST" && options.visitorIp) headers["x-bsa-visitor-ip"] = options.visitorIp;
  const response = await fetch(`${process.env.BSA_API_URL}${path}`, {
    method,
    headers,
    body: method === "POST" ? new Uint8Array(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  const json = await response.json().catch(() => ({}));
  return json.ok
    ? { ok: true, status: response.status, data: json.data as T }
    : { ok: false, status: response.status, error: json.error ?? `Erreur ${response.status}`, errors: json.errors };
}
