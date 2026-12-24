/**
 * Photo choisie → JPEG de 2000 px au plus, qualité 0,9, dans le navigateur. Rien d'autre : ni recadrage, ni retouche, ni
 * contrôle de qualité. L'élément `img` respecte l'orientation de l'appareil et lit le HEIC là où le système le sait
 * (Safari). `FormatIllisible` : ce navigateur ne sait pas lire le fichier.
 */
const COTE_MAX = 2000;
const POIDS_MAX = 4 * 1024 * 1024;

export class FormatIllisible extends Error {}

export async function preparerPhoto(fichier: File): Promise<Blob> {
  const adresse = URL.createObjectURL(fichier);
  try {
    const image = new Image();
    image.src = adresse;
    try {
      await image.decode();
    } catch {
      throw new FormatIllisible();
    }
    const { naturalWidth, naturalHeight } = image;
    if (!naturalWidth || !naturalHeight) throw new FormatIllisible();
    const echelle = Math.min(1, COTE_MAX / Math.max(naturalWidth, naturalHeight));
    const toile = document.createElement("canvas");
    toile.width = Math.max(1, Math.round(naturalWidth * echelle));
    toile.height = Math.max(1, Math.round(naturalHeight * echelle));
    const dessin = toile.getContext("2d");
    if (!dessin) throw new FormatIllisible();
    // Un PNG transparent devient blanc, pas noir.
    dessin.fillStyle = "#ffffff";
    dessin.fillRect(0, 0, toile.width, toile.height);
    dessin.imageSmoothingQuality = "high";
    dessin.drawImage(image, 0, 0, toile.width, toile.height);
    // Le serveur refuse plus de 4 Mo : seule une photo très chargée descend sous 0,9.
    for (const qualite of [0.9, 0.8, 0.65]) {
      const jpeg = await new Promise<Blob | null>((suite) => toile.toBlob(suite, "image/jpeg", qualite));
      if (jpeg && jpeg.size <= POIDS_MAX) return jpeg;
    }
    throw new FormatIllisible();
  } finally {
    URL.revokeObjectURL(adresse);
  }
}

/** Envoi avec progression (0 à 100). `fetch` ne la donne pas : XMLHttpRequest. */
export function envoyerPhoto(jpeg: Blob, onProgression: (pourcent: number) => void, signal: AbortSignal): Promise<string> {
  return new Promise((resoudre, rejeter) => {
    const requete = new XMLHttpRequest();
    requete.open("POST", "/api/gestion/photo");
    requete.timeout = 60_000;
    requete.responseType = "json";
    requete.setRequestHeader("Content-Type", "image/jpeg");
    requete.upload.onprogress = (e) => e.lengthComputable && onProgression(Math.round((e.loaded / e.total) * 100));
    requete.onload = () => (requete.response?.ok && requete.response.id ? resoudre(requete.response.id) : rejeter(new Error(String(requete.status))));
    requete.onerror = requete.ontimeout = requete.onabort = () => rejeter(new Error("reseau"));
    signal.addEventListener("abort", () => requete.abort());
    requete.send(jpeg);
  });
}
