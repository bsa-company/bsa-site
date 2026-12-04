import fs from "node:fs";
import path from "node:path";

/**
 * Photos des premiers écrans, partagées par plusieurs composants (docs/images-a-generer.md). Ici plutôt que dans
 * un composant : importer hero-split.tsx pour une constante embarquerait aussi sa feuille de style.
 */
export const ACCUEIL_SOURCING_IMAGE = "/images/accueil/sourcing.webp";
export const ACCUEIL_ENTREPRISES_IMAGE = "/images/accueil/entreprises.webp";

export type MediaSource = {
  src: string;
  width: number;
  height: number;
  blurDataURL: string;
};

/**
 * Photo d'un emplacement, si le fichier existe dans /public (sinon `null` : l'emplacement
 * reste en attente, règle A2). Lu au moment du build ; `blurDataURL` = miniature floue
 * de 16 px générée avec sharp, pour `placeholder="blur"`.
 *
 * Pour brancher une image : déposer le fichier au chemin indiqué dans docs/images-a-generer.md,
 * puis redéployer. Aucun code à modifier.
 */
export async function getMedia(file: string): Promise<MediaSource | null> {
  "use cache";
  const absolute = path.join(process.cwd(), "public", file);
  if (!fs.existsSync(absolute)) return null;

  const { default: sharp } = await import("sharp");
  const image = sharp(absolute);
  const { width = 0, height = 0 } = await image.metadata();
  const blur = await image.resize(16, 16, { fit: "inside" }).webp({ quality: 40 }).toBuffer();
  return { src: file, width, height, blurDataURL: `data:image/webp;base64,${blur.toString("base64")}` };
}
