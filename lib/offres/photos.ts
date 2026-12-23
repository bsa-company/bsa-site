import "server-only";
import sharp from "sharp";
import { fichierGarde } from "./cache";
import { stockage } from "./stockage";

/** Largeurs servies par /api/offres/photo/[id]?l=… (liste de /gestion, cartes et mails). */
export const LARGEURS = [160, 1200] as const;

/** Photo de base, gardée : toutes les tailles en sont tirées, sans nouvelle lecture du Drive. */
const BASE = { cote: 1200, qualite: 88 };

const reduire = (octets: Uint8Array, cote: number, qualite: number) =>
  sharp(octets, { limitInputPixels: 60_000_000 })
    .rotate()
    .resize({ width: cote, height: cote, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: qualite, mozjpeg: true })
    .toBuffer();

/**
 * Photo réduite en JPEG (jamais agrandie, jamais recadrée). Une photo ne change pas, son identifiant oui. Absente ou
 * illisible : l'erreur est renvoyée, rien n'est gardé. `gestion` a sa propre copie : une photo pas encore publiée ne
 * s'ouvre jamais par l'adresse publique.
 */
export async function photoReduite(id: string, cote: number, qualite: number, gestion = false): Promise<Buffer> {
  const base = await fichierGarde(`photo:${gestion ? "gestion" : "publique"}:${id}`, async () => {
    const photo = await stockage.lirePhoto(id, gestion);
    if (!photo) throw new Error("photo inconnue");
    return { octets: await reduire(photo.octets, BASE.cote, BASE.qualite), garder: true };
  });
  return reduire(base, cote, qualite);
}

/** Vrai type du fichier, d'après ses premiers octets : seul un JPEG lisible est accepté à l'envoi. */
export async function estJpegLisible(octets: Buffer): Promise<boolean> {
  if (octets[0] !== 0xff || octets[1] !== 0xd8 || octets[2] !== 0xff) return false;
  try {
    const { format, width, height } = await sharp(octets, { limitInputPixels: 60_000_000 }).metadata();
    return format === "jpeg" && Boolean(width && height);
  } catch {
    return false;
  }
}
