/**
 * Logo joint à un devis Entreprises (session 4) : contrôles communs au navigateur et au serveur.
 *
 * - 3 Mo au maximum : la limite de Vercel est de 4,5 Mo par requête, et le fichier voyage en base64 (+ 33 %).
 * - Formats : PNG, JPG, WEBP, SVG, PDF, AI, EPS. Le type est vérifié par l'extension ET par la signature réelle du
 *   fichier (premiers octets), pour ne pas accepter un exécutable renommé.
 */
export const LOGO_MAX_BYTES = 3 * 1024 * 1024;

export const LOGO_FORMATS = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  svg: "image/svg+xml",
  pdf: "application/pdf",
  ai: "application/postscript",
  eps: "application/postscript",
} as const;

export type LogoExtension = keyof typeof LOGO_FORMATS;

/** Valeur de l'attribut `accept` du champ fichier. */
export const LOGO_FILE_ACCEPT = Object.keys(LOGO_FORMATS)
  .map((extension) => `.${extension}`)
  .concat(["image/png", "image/jpeg", "image/webp", "image/svg+xml", "application/pdf", "application/postscript"])
  .join(",");

export type AttachmentError = "size" | "format";

export function extensionOf(name: string): LogoExtension | null {
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  return extension in LOGO_FORMATS ? (extension as LogoExtension) : null;
}

/** Le fichier est-il une image affichable en miniature dans le navigateur ? */
export function isPreviewable(name: string): boolean {
  const extension = extensionOf(name);
  return extension === "png" || extension === "jpg" || extension === "jpeg" || extension === "webp" || extension === "svg";
}

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0) =>
  signature.every((byte, index) => bytes[offset + index] === byte);
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

/**
 * Signature réelle (les 1 024 premiers octets suffisent). Renvoie vrai si le contenu correspond à l'extension.
 * AI = PDF (Illustrator moderne) ou PostScript (ancien) ; EPS = PostScript ou EPS binaire (en-tête C5 D0 D3 C6).
 */
export function signatureMatches(extension: LogoExtension, head: Uint8Array): boolean {
  const pdf = startsWith(head, ascii("%PDF"));
  const postscript = startsWith(head, ascii("%!PS"));
  switch (extension) {
    case "png":
      return startsWith(head, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case "jpg":
    case "jpeg":
      return startsWith(head, [0xff, 0xd8, 0xff]);
    case "webp":
      return startsWith(head, ascii("RIFF")) && startsWith(head, ascii("WEBP"), 8);
    case "pdf":
      return pdf;
    case "ai":
      return pdf || postscript;
    case "eps":
      return postscript || startsWith(head, [0xc5, 0xd0, 0xd3, 0xc6]);
    case "svg": {
      const text = new TextDecoder().decode(head).replace(/^﻿/, "").trimStart();
      return /^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE[^>]*>\s*)?<svg[\s>]/i.test(text) || /<svg[\s>]/i.test(text);
    }
  }
}

/** Contrôle complet : taille, extension, signature. */
export function checkAttachment(name: string, size: number, head: Uint8Array): AttachmentError | null {
  if (size > LOGO_MAX_BYTES) return "size";
  const extension = extensionOf(name);
  if (!extension || size === 0) return "format";
  return signatureMatches(extension, head) ? null : "format";
}

/** Taille lisible : « 1,2 Mo », « 340 Ko » (FR) / "1.2 MB", "340 KB" (EN). */
export function formatFileSize(bytes: number, locale: string): string {
  const fr = locale === "fr";
  if (bytes >= 1024 * 1024) {
    const value = (bytes / (1024 * 1024)).toLocaleString(locale, { maximumFractionDigits: 1 });
    return `${value} ${fr ? "Mo" : "MB"}`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} ${fr ? "Ko" : "KB"}`;
}
