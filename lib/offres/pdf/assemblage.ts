import { PDFDocument } from "@cantoo/pdf-lib";

/** Plus gros PDF que Brevo joint sans risque (limite de 4 Mo par pièce jointe). */
export const PDF_MAX = 3.7 * 1024 * 1024;

export type RaisonFiche = "pas_pdf" | "trop_lourd" | "illisible";
/** 4 Mo : la réponse et la requête d'une fonction Vercel sont limitées à 4,5 Mo. */
export const FICHE_MAX = 4 * 1024 * 1024;

/** `load` refuse un PDF protégé, même par un simple mot de passe de propriétaire. */
const ouvrir = (octets: Uint8Array) => PDFDocument.load(octets, { updateMetadata: false });

/** Vrai contenu du fichier : null si c'est un PDF dont toutes les pages peuvent entrer dans la pièce jointe. */
export async function defautDeLaFiche(octets: Buffer): Promise<RaisonFiche | null> {
  if (!octets.subarray(0, 1024).includes("%PDF-")) return "pas_pdf";
  if (octets.length > FICHE_MAX) return "trop_lourd";
  try {
    const source = await ouvrir(octets);
    const essai = await PDFDocument.create();
    const pages = await essai.copyPages(source, source.getPageIndices());
    pages.forEach((page) => essai.addPage(page));
    await essai.save();
    return pages.length ? null : "illisible";
  } catch {
    return "illisible";
  }
}

/**
 * Ajoute les pages de chaque fiche technique, sans les modifier, juste après la page de son produit. `base` finit par une
 * page par produit ; `fiches` suit le même ordre. Au-delà de `max`, la fiche la plus lourde est retirée, puis la suivante.
 * `retirees` : trop lourdes ; `illisibles` : impossibles à lire. Rangs des produits.
 */
export async function ajouterFiches(
  base: Buffer,
  fiches: (Buffer | null)[],
  max = PDF_MAX,
): Promise<{ octets: Buffer; retirees: number[]; illisibles: number[] }> {
  const retirees: number[] = [];
  const illisibles: number[] = [];
  const sources = await Promise.all(
    fiches.map(async (fiche, rang) => {
      if (!fiche) return null;
      return ouvrir(fiche)
        .then((source) => ({ rang, poids: fiche.length, source }))
        .catch(() => void illisibles.push(rang));
    }),
  );
  let gardees = sources.filter((source) => !!source);
  const parPoids = [...gardees].sort((a, b) => b.poids - a.poids || a.rang - b.rang);
  while (gardees.length) {
    const document = await ouvrir(base);
    const premiere = document.getPageCount() - fiches.length;
    // De la dernière à la première : les places d'avant ne bougent pas.
    for (const fiche of [...gardees].reverse()) {
      try {
        const pages = await document.copyPages(fiche.source, fiche.source.getPageIndices());
        pages.forEach((page, i) => document.insertPage(premiere + fiche.rang + 1 + i, page));
      } catch {
        illisibles.push(fiche.rang);
        gardees = gardees.filter((gardee) => gardee !== fiche);
      }
    }
    const octets = Buffer.from(await document.save());
    if (octets.length <= max) return { octets, retirees: retirees.sort((a, b) => a - b), illisibles };
    const lourde = parPoids.find((fiche) => gardees.includes(fiche));
    if (!lourde) break;
    retirees.push(lourde.rang);
    gardees = gardees.filter((fiche) => fiche !== lourde);
  }
  return { octets: base, retirees: retirees.sort((a, b) => a - b), illisibles };
}
