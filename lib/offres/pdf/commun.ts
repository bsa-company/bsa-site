import { readFileSync } from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { company, site } from "@/lib/site";
import { NUIT } from "../couleurs";

/**
 * Éléments communs des PDF (fiche produit, bon de commande) : A4 portrait, Fira Sans, couleurs du modèle de BSA. C'est le
 * seul endroit de l'outil, avec le logo, où le violet est utilisé. Unités en points (1 pt = 1/72 de pouce).
 */
export const C = {
  nuit: NUIT, violet: "#5B3FAE", clair: "#C9B4F0", lavande: "#F2EEFA", champ: "#F6F3FC", gris: "#3A3752",
  filet: "#D8D0EC", blanc: "#FFFFFF", logo: "#4324A0",
};
export const PAGE = { largeur: 595.28, hauteur: 841.89, gauche: 45, droite: 550.28 };
export const LARGEUR = PAGE.droite - PAGE.gauche;
/** Deux colonnes des bons de commande. */
export const DEMI = (LARGEUR - 26) / 2;
export const DROITE = PAGE.gauche + DEMI + 26;
/** Deux champs dans une colonne. */
export const ECART = 10;
export const QUART = (DEMI - ECART) / 2;
export const EMAIL = "raphael@bsa-company.com";
export const TELEPHONE = site.phone.display.replaceAll(" ", "\u00a0");
export const CONTACT = `BSA Company • ${company.street}, ${company.postalCode} ${company.city} • ${EMAIL} • ${TELEPHONE}`;

export type Doc = PDFKit.PDFDocument;
type Police = "normal" | "demi" | "gras";

const lire = (...morceaux: string[]) => readFileSync(path.join(/* turbopackIgnore: true */ process.cwd(), ...morceaux));
let ressources: { normal: Buffer; demi: Buffer; gras: Buffer; logo: { viewBox: number[]; traces: string[]; coupes: number[][] } } | null = null;
/** Polices (polices/fira-sans, licence OFL à côté) et logo violet actuel du site, lus une fois. */
function charger() {
  if (ressources) return ressources;
  const svg = lire("public/brand/bsa-company-violet-petit.svg").toString("utf8");
  const [masque, dessin] = svg.split("</mask>");
  return (ressources = {
    normal: lire("polices/fira-sans/FiraSans-Regular.ttf"),
    demi: lire("polices/fira-sans/FiraSans-SemiBold.ttf"),
    gras: lire("polices/fira-sans/FiraSans-Bold.ttf"),
    logo: {
      viewBox: svg.match(/viewBox="([^"]+)"/)![1].split(" ").map(Number),
      traces: [...dessin.matchAll(/ d="([^"]+)"/g)].map((trace) => trace[1]),
      // Coupes verticales des lettres (masque du SVG, sans le fond blanc) : redessinées en blanc sur le papier blanc.
      coupes: [...masque.matchAll(/<rect width="([\d.]+)" height="([\d.]+)" x="([\d.-]+)" y="([\d.-]+)"\/>/g)].map((c) => c.slice(1).map(Number)),
    },
  });
}

export function creerDocument(titre: string): Doc {
  const { normal, demi, gras } = charger();
  const doc = new PDFDocument({
    size: "A4", margin: 0, autoFirstPage: false, bufferPages: true, lang: "fr-FR",
    info: { Title: titre, Author: "BSA Company", Creator: "BSA Company", Producer: "BSA Company" },
  });
  doc.registerFont("normal", normal);
  doc.registerFont("demi", demi);
  doc.registerFont("gras", gras);
  return doc;
}

export function terminer(doc: Doc): Promise<Buffer> {
  return new Promise((resoudre, rejeter) => {
    const morceaux: Buffer[] = [];
    doc.on("data", (morceau: Buffer) => morceaux.push(morceau));
    doc.on("end", () => resoudre(Buffer.concat(morceaux)));
    doc.on("error", rejeter);
    doc.end();
  });
}

/** Texte sans caractère de contrôle ni signe absent de la police (émoji) : jamais de carré vide dans le PDF. */
export function propre(doc: Doc, texte: string): string {
  doc.font("normal");
  const police = (doc as unknown as { _font: { font: { hasGlyphForCodePoint(code: number): boolean } } })._font.font;
  return Array.from(texte.normalize("NFC").replace(/[\u202f\u2009]/g, "\u00a0").replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e\ufe0f]/g, " "))
    .filter((signe) => police.hasGlyphForCodePoint(signe.codePointAt(0)!))
    .join("")
    .replace(/ {2,}/g, " ")
    .trim();
}

export type Style = { police?: Police; taille: number; couleur?: string; interligne?: number; aligne?: "left" | "right" | "center" };

/** Taille qui fait tenir le texte sur une ligne de `largeur`, sans descendre sous `min`. */
export function tailleUneLigne(doc: Doc, texte: string, { police = "normal", taille }: Style, largeur: number, min = 6): number {
  const mesure = doc.font(police).fontSize(taille).widthOfString(texte);
  return mesure <= largeur ? taille : Math.max(min, Math.floor(((taille * largeur) / mesure) * 10) / 10);
}

/** Une ligne, réduite pour tenir, coupée par « … » en dernier recours. */
export function ligne(doc: Doc, texte: string, x: number, y: number, largeur: number, style: Style, min?: number) {
  const { police = "normal", couleur = C.gris, aligne = "left" } = style;
  const taille = tailleUneLigne(doc, texte, style, largeur, min);
  let affiche = texte;
  doc.font(police).fontSize(taille).fillColor(couleur);
  while (affiche && doc.widthOfString(affiche) > largeur + 0.5) affiche = `${affiche.replace(/…$/, "").slice(0, -1).trimEnd()}…`;
  const decalage = aligne === "left" ? 0 : (largeur - doc.widthOfString(affiche)) / (aligne === "right" ? 1 : 2);
  doc.text(affiche, x + decalage, y, { lineBreak: false });
}

const options = (largeur: number, { interligne = 0, aligne = "left" }: Style) => ({ width: largeur, lineGap: interligne, align: aligne });
export const hauteurDe = (doc: Doc, texte: string, largeur: number, style: Style) =>
  doc.font(style.police ?? "normal").fontSize(style.taille).heightOfString(texte, options(largeur, style));

/** Paragraphe déjà mesuré ; rend l'ordonnée du dessous. */
export function paragraphe(doc: Doc, texte: string, x: number, y: number, largeur: number, style: Style): number {
  const hauteur = hauteurDe(doc, texte, largeur, style);
  doc.fillColor(style.couleur ?? C.gris).text(texte, x, y, options(largeur, style));
  return y + hauteur;
}

/** Paragraphe réduit pour tenir dans `max` points de haut, coupé par « … » en dernier recours. */
export function paragrapheBorne(doc: Doc, texte: string, x: number, y: number, largeur: number, style: Style, max: number, min: number): number {
  let taille = style.taille;
  while (taille > min && hauteurDe(doc, texte, largeur, { ...style, taille }) > max) taille -= 0.5;
  let affiche = texte;
  while (affiche.length > 1 && hauteurDe(doc, affiche, largeur, { ...style, taille }) > max) {
    affiche = `${affiche.slice(0, Math.floor(affiche.length * 0.95) - 1).trimEnd()}…`;
  }
  return paragraphe(doc, affiche, x, y, largeur, { ...style, taille });
}

export function rectangle(doc: Doc, x: number, y: number, largeur: number, hauteur: number, couleur: string, rayon = 0) {
  if (rayon) doc.roundedRect(x, y, largeur, hauteur, rayon).fill(couleur);
  else doc.rect(x, y, largeur, hauteur).fill(couleur);
}
export const filet = (doc: Doc, x1: number, y1: number, x2: number, y2: number, couleur = C.filet, epaisseur = 0.8) =>
  doc.moveTo(x1, y1).lineTo(x2, y2).lineWidth(epaisseur).stroke(couleur);

function logo(doc: Doc, x: number, y: number, hauteur: number) {
  const { viewBox, traces, coupes } = charger().logo;
  const echelle = hauteur / viewBox[3];
  // Le cadre du SVG contient déjà une marge : les lettres s'alignent sur la marge de la page.
  doc.save().translate(x - 7.25 * echelle, y).scale(echelle).translate(-viewBox[0], -viewBox[1]);
  traces.slice(0, 3).forEach((trace) => doc.path(trace).fill(C.logo));
  coupes.forEach(([largeur, haut, cx, cy]) => doc.rect(cx, cy, largeur, haut).fill(C.blanc));
  traces.slice(3).forEach((trace) => doc.path(trace).fill(C.logo));
  doc.restore();
}

const VALEUR: Style = { police: "demi", taille: 9.5, couleur: C.nuit };
export const hauteurValeur = (doc: Doc, valeur: string, largeur: number) => Math.max(18, hauteurDe(doc, valeur || " ", largeur - 12, VALEUR) + 7);

/** Intitulé, puis valeur sur fond lavande ; une valeur longue passe à la ligne et agrandit le champ. Vide : à remplir à la main. */
export function champ(doc: Doc, intitule: string, valeur: string, x: number, y: number, largeur: number, hauteur = 18) {
  ligne(doc, intitule, x, y, largeur, { taille: 8 });
  rectangle(doc, x, y + 11, largeur, hauteur, C.champ);
  filet(doc, x, y + 11 + hauteur, x + largeur, y + 11 + hauteur);
  if (valeur) paragraphe(doc, valeur, x + 6, y + 14.5, largeur - 12, VALEUR);
}

/** Titre numéroté d'une partie d'un bon ; rend l'ordonnée du dessous. */
export function titreDePartie(doc: Doc, rang: string, titre: string, y: number): number {
  ligne(doc, rang, PAGE.gauche, y, 20, { police: "gras", taille: 10.5, couleur: C.violet });
  ligne(doc, titre, PAGE.gauche + 23, y, LARGEUR - 23, { police: "gras", taille: 10.5, couleur: C.nuit });
  return y + 19;
}

/** Cadre « BON POUR ACCORD » de la colonne de droite. À signer : cachet, lieu et date à remplir. */
export function cadreAccord(doc: Doc, y: number, hauteur: number, aSigner: boolean) {
  doc.rect(DROITE, y + 1, DEMI, hauteur - 1).lineWidth(0.8).stroke(C.clair);
  const interieur = DEMI - 20;
  ligne(doc, "BON POUR ACCORD", DROITE + 10, y + 9, interieur, { police: "demi", taille: 9, couleur: C.nuit });
  if (!aSigner) return;
  ligne(doc, "Cachet et signature", DROITE + 10, y + 23, interieur, { taille: 8 });
  ligne(doc, "Fait à", DROITE + 10, y + hauteur - 17, 24, { taille: 8.5 });
  filet(doc, DROITE + 35, y + hauteur - 8, DROITE + 142, y + hauteur - 8, C.gris, 0.5);
  ligne(doc, "le", DROITE + 148, y + hauteur - 17, 10, { taille: 8.5 });
  filet(doc, DROITE + 159, y + hauteur - 8, DROITE + DEMI - 10, y + hauteur - 8, C.gris, 0.5);
}

/** Logo à gauche, mention à droite, filet. */
export function entete(doc: Doc, mention: string) {
  logo(doc, PAGE.gauche, 38, 62);
  ligne(doc, mention, 250, 56, PAGE.droite - 250, { police: "demi", taille: 9, couleur: C.violet, aligne: "right" });
  filet(doc, PAGE.gauche, 111, PAGE.droite, 111);
}

/** Photo ouverte une fois, puis placée autant de fois qu'il faut : le fichier ne la contient qu'une fois. */
export type ImagePdf = { width: number; height: number };
/** null si le PDF ne sait pas la lire. */
export function ouvrirImage(doc: Doc, octets: Buffer): ImagePdf | null {
  try {
    return (doc as unknown as { openImage(source: Buffer): ImagePdf }).openImage(octets);
  } catch {
    return null;
  }
}
/** Photo entière, centrée dans son cadre, sans recadrage. */
export const placerImage = (doc: Doc, image: ImagePdf, x: number, y: number, largeur: number, hauteur: number) =>
  doc.image(image as unknown as Buffer, x, y, { fit: [largeur, hauteur], align: "center", valign: "center" });
