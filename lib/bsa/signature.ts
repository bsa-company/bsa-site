// Signature des échanges avec la plateforme BSA : HMAC de la méthode, du chemin, de l'heure et de l'empreinte du corps.
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export const SIGNATURE_HEADER = "x-bsa-signature";
export const TIMESTAMP_HEADER = "x-bsa-timestamp";
const TOLERANCE_SECONDS = 300;

/** The hash of the body travels in this header, so the server checks the signature before reading the body. */
export const BODY_HASH_HEADER = "x-bsa-body";
export const hashBody = (body: Uint8Array | string): string => createHash("sha256").update(body).digest("hex");

const signHash = (secret: string, method: string, path: string, timestamp: string, bodyHash: string): string =>
  createHmac("sha256", secret).update(`${method.toUpperCase()}\n${path}\n${timestamp}\n${bodyHash}`).digest("hex");
export const sign = (secret: string, method: string, path: string, timestamp: string, body: Uint8Array | string): string => signHash(secret, method, path, timestamp, hashBody(body));

/** The three headers of a request. `path` includes the query string. */
export function signedHeaders(secret: string, method: string, path: string, body: Uint8Array | string, now = Date.now()): Record<string, string> {
  const timestamp = String(Math.floor(now / 1000));
  return { [TIMESTAMP_HEADER]: timestamp, [BODY_HASH_HEADER]: hashBody(body), [SIGNATURE_HEADER]: sign(secret, method, path, timestamp, body) };
}

export function isSignatureValid(
  input: { secret: string; method: string; path: string; timestamp: string | undefined; signature: string | undefined; bodyHash: string; now?: number },
): boolean {
  const { timestamp, signature, bodyHash } = input;
  if (!timestamp || !signature || !/^\d{10}$/.test(timestamp) || !/^[0-9a-f]{64}$/.test(bodyHash)) return false;
  if (Math.abs((input.now ?? Date.now()) / 1000 - Number(timestamp)) > TOLERANCE_SECONDS) return false;
  const expected = Buffer.from(signHash(input.secret, input.method, input.path, timestamp, bodyHash));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
