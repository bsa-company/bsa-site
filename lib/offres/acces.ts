import "server-only";
import { createHmac, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";

/**
 * Accès à /gestion : un seul mot de passe, dont seule l'empreinte scrypt est connue (OFFRES_GESTION_HASH, écrite par
 * `npm run offres:mot-de-passe`). Session : cookie signé, sans base de données. La clé de signature dépend du secret de
 * session ET de l'empreinte : changer le mot de passe déconnecte tout le monde. Une variable absente ferme l'accès.
 */
export const COOKIE = "bsa_gestion";
const DUREE_S = 90 * 24 * 3600;
const HASH_RE = /^scrypt\.(\d+)\.(\d+)\.(\d+)\.([\w-]{16,})\.([\w-]{40,})$/;

export const accesConfigure = () =>
  HASH_RE.test(process.env.OFFRES_GESTION_HASH ?? "") && (process.env.OFFRES_SESSION_SECRET ?? "").length >= 32;

const signer = (texte: string) =>
  createHmac("sha256", `${process.env.OFFRES_SESSION_SECRET}\n${process.env.OFFRES_GESTION_HASH}`).update(texte).digest("base64url");

export function egaux(a: string, b: string): boolean {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function motDePasseJuste(motDePasse: string): Promise<boolean> {
  const lu = (process.env.OFFRES_GESTION_HASH ?? "").match(HASH_RE);
  if (!lu) return false;
  const attendu = Buffer.from(lu[5], "base64url");
  const [N, r, p] = lu.slice(1, 4).map(Number);
  const calcule = await new Promise<Buffer>((resoudre, rejeter) =>
    scrypt(motDePasse.normalize("NFC"), Buffer.from(lu[4], "base64url"), attendu.length, { N, r, p, maxmem: 256 * N * r }, (erreur, cle) =>
      erreur ? rejeter(erreur) : resoudre(cle),
    ),
  );
  return timingSafeEqual(attendu, calcule);
}

export function valeurDeSession(maintenant = Date.now()): string {
  const fin = Math.floor(maintenant / 1000) + DUREE_S;
  return `${fin}.${signer(`session:${fin}`)}`;
}

export function sessionValide(valeur: string | undefined, maintenant = Date.now()): boolean {
  const lu = valeur?.match(/^(\d{10})\.([\w-]{43})$/);
  return Boolean(lu && accesConfigure() && egaux(lu[2], signer(`session:${lu[1]}`)) && Number(lu[1]) * 1000 > maintenant);
}

export const reglagesCookie = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: DUREE_S,
};

/** Adresse du visiteur, jamais gardée en clair (compteur d'essais du script). */
export const cleDEssai = (requete: Request) =>
  signer(`essai:${(requete.headers.get("x-real-ip") ?? requete.headers.get("x-forwarded-for") ?? "").split(",")[0].trim()}`);

export async function estConnecte(): Promise<boolean> {
  // Jamais préparé d'avance : la date d'expiration se compare à l'heure de la visite.
  await connection();
  return sessionValide((await cookies()).get(COOKIE)?.value);
}

/** À appeler dans CHAQUE page de gestion, avant toute lecture. */
export async function exigerSession(): Promise<void> {
  if (!(await estConnecte())) redirect("/gestion/connexion");
}

export const SANS_CACHE = { "Cache-Control": "private, no-store" };
export const repondre = (corps: object, status = 200) => Response.json(corps, { status, headers: SANS_CACHE });

/** L'écriture vient-elle d'une page du site ? Sans en-tête `Origin`, refus. */
export function memeOrigine(requete: Request): boolean {
  try {
    return new URL(requete.headers.get("origin") ?? "").host === requete.headers.get("host");
  } catch {
    return false;
  }
}

/** À appeler au début de CHAQUE route de gestion : rend la réponse de refus, ou null. */
export async function refus(requete: Request): Promise<Response | null> {
  if (!(await estConnecte())) return repondre({ ok: false, erreur: "session" }, 401);
  if (requete.method !== "GET" && !memeOrigine(requete)) return repondre({ ok: false, erreur: "origine" }, 403);
  return null;
}
