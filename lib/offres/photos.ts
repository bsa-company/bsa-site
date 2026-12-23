import "server-only";
import sharp from "sharp";
import { stockage } from "./stockage";

/** Largeurs servies par /api/offres/photo/[id]?l=… (liste de /gestion, cartes et mails). */
export const LARGEURS = [160, 1200] as const;

const GARDEES_MAX = 60;
const gardees = new Map<string, Promise<Buffer>>();

/**
 * Photo réduite en JPEG (jamais agrandie, jamais recadrée), gardée en mémoire du serveur : une photo ne change pas,
 * son identifiant oui. Photo absente ou illisible : l'erreur est renvoyée, rien n'est gardé.
 */
export function photoReduite(id: string, cote: number, qualite: number, gestion = false): Promise<Buffer> {
  const cle = `${id}:${cote}:${qualite}:${gestion}`;
  const connue = gardees.get(cle);
  if (connue) return connue;
  const promesse = (async () => {
    const photo = await stockage.lirePhoto(id, gestion);
    if (!photo) throw new Error("photo inconnue");
    return sharp(photo.octets, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize({ width: cote, height: cote, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: qualite, mozjpeg: true })
      .toBuffer();
  })();
  promesse.catch(() => gardees.delete(cle));
  if (gardees.size >= GARDEES_MAX) gardees.delete(gardees.keys().next().value!);
  gardees.set(cle, promesse);
  return promesse;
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
