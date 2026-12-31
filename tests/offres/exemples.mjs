// Produits et commandes d'exemple (tout est inventé) : tests des PDF et des mails, et rendu à regarder.
//   node --experimental-strip-types --import ./tests/offres/charger.mjs tests/offres/exemples.mjs <dossier>
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import sharp from "sharp";
import { PDFDocument, PDFName } from "@cantoo/pdf-lib";
import { calculerTotaux } from "../../lib/offres/calcul.ts";

const LONG = "Coffret découverte très grand format de biscuits assortis au beurre et au chocolat, boîte métal";
export const produit = (plus = {}) => ({
  id: "DEMOproduit000000001", nom: "DEMO Boîte à goûter", description: "", caracteristiques: "", conditionnement: "", prixPiece: 349,
  piecesParCarton: 48, minimum: 4, tva: 200, paiement: "À 30 jours", livraisonMin: 7, livraisonMax: 10, prixConseille: null, photo: null, supplements: [], ficheTechnique: null, ...plus,
});
export const COMPLET = produit({
  description: "Une boîte d'exemple avec un compartiment amovible et un couvercle à clips. Livrée en vrac.",
  caracteristiques: "Dimensions : 18 × 12 × 7 cm\nMatière : exemple\nAssortiment : 3 couleurs\nContenance : 1 L",
  conditionnement: "Pièces en vrac, séparées par un intercalaire\nÉtiquette sur chaque pièce\nCarton : 40 × 40 × 50 cm, 9 kg brut",
  prixConseille: 699, photo: "paysage", supplements: [{ photo: "carre", legende: "Fermée" }, { photo: "portrait", legende: "Ouverte" }],
});
export const DEMESURE = produit({
  nom: `${LONG} DEMO`.slice(0, 80), description: "Texte de description ".repeat(9).slice(0, 160),
  caracteristiques: "Une caractéristique assez longue pour passer à la ligne dans sa colonne, sans déborder\n".repeat(7).slice(0, 600),
  conditionnement: `${"Motsansaucunespace".repeat(8)}\n${"x\n".repeat(60)}`, prixPiece: 9999999, piecesParCarton: 10000, minimum: 999, prixConseille: 99999999,
  photo: "portrait", supplements: [{ photo: "carre", legende: "Une légende bien trop longue pour tenir sous la photo sans être réduite".slice(0, 60) }],
});
export const HOSTILE = produit({
  nom: "<script>alert(1)</script> =1+1 😀 \u202e", description: "=HYPERLINK(\"http://x.example\")\u0000", caracteristiques: "<img src=x onerror=alert(1)>\n😀",
  conditionnement: "\"><b>gras</b>", photo: "illisible",
});

/** Douze produits différents, 36 photos toutes différentes. */
const NOMS = ["DEMO Boîte à goûter", "DEMO Gourde isotherme 500 ml", `${LONG} DEMO`.slice(0, 80), "DEMO Biscuits"];
export const produitsDOffre = (nombre) =>
  Array.from({ length: nombre }, (_, i) => ({
    ...COMPLET, id: `p${i}`, nom: i < 4 ? NOMS[i] : `DEMO Produit numéro ${i + 1}`, prixPiece: 349 + i * 111, tva: [200, 55, 100][i % 3],
    paiement: ["À 30 jours", "À la livraison", "À la commande", "À 45 jours", "À 60 jours"][i % 5], livraisonMin: [7, 2, 1][i % 3], livraisonMax: [10, 2, 1][i % 3], photo: `${["paysage", "portrait", "carre"][i % 3]}-${i}`,
    supplements: [{ photo: `carre-s${i}`, legende: "Fermée" }, { photo: `portrait-s${i}`, legende: "Ouverte" }],
  }));

/** Fausses photos, tirées au bruit : le pire cas pour le poids d'un JPEG. */
const TAILLES = { paysage: [2000, 1500], carre: [1500, 1500], portrait: [1200, 2000] };
export async function lirePhoto(id, cote, qualite) {
  if (id === "illisible") return Buffer.from("pas une image");
  const [width, height] = TAILLES[id.split("-")[0]];
  const cadre = Buffer.from(
    `<svg width="${width}" height="${height}"><rect width="100%" height="100%" fill="#f4b41a"/><circle cx="50%" cy="50%" r="${width / 3}" fill="#1769aa"/>` +
    `<rect x="20" y="20" width="${width - 40}" height="${height - 40}" fill="none" stroke="#c00" stroke-width="30"/></svg>`,
  );
  const bruit = await sharp({ create: { width, height, channels: 3, background: "#888", noise: { type: "gaussian", mean: 128, sigma: 24 } } }).png().toBuffer();
  const photo = await sharp(cadre).composite([{ input: bruit, blend: "soft-light" }]).png().toBuffer();
  return sharp(photo).resize({ width: cote, height: cote, fit: "inside" }).flatten({ background: "#fff" }).jpeg({ quality: qualite, mozjpeg: true }).toBuffer();
}

/** Fiche technique inventée : `pages` pages, et du bruit incompressible pour atteindre à peu près `poids` octets. */
export async function ficheExemple({ pages = 2, poids = 0, titre = "DEMO Fiche technique", proteger = false } = {}) {
  const doc = await PDFDocument.create();
  const police = await doc.embedFont("Helvetica");
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage(i % 2 ? [841.89, 595.28] : [595.28, 841.89]);
    page.drawText(`${titre}, page ${i + 1}`, { x: 60, y: page.getHeight() - 90, size: 22, font: police });
    ["Matiere : exemple", "Temperature maximale : exemple", "Entretien : exemple"].forEach((texte, j) =>
      page.drawText(texte, { x: 60, y: page.getHeight() - 140 - j * 24, size: 12, font: police }));
    page.drawRectangle({ x: 60, y: 80, width: 200, height: 120, borderWidth: 1 });
  }
  if (poids) {
    const bruit = doc.context.register(doc.context.stream(randomBytes(poids)));
    doc.getPage(0).node.set(PDFName.of("Bruit"), bruit);
  }
  if (proteger) doc.encrypt({ userPassword: "secret", ownerPassword: "secret" });
  return Buffer.from(await doc.save());
}

export const COORDONNEES = {
  magasin: "DEMO Magasin Exemple", societe: "Exemple Distribution SAS", siret: "01234567890123", contact: "Claude Exemple", portable: "06 99 00 12 34", telephone: "01 99 00 12 34",
  email: "achats@magasin.example", adresse: "12 rue du Marché", codePostal: "01000", ville: "Exempleville", facturationAdresse: "", facturationCodePostal: "",
  facturationVille: "", observations: "",
};
export function commande(lignes, plus = {}) {
  const avecId = lignes.map((ligne, i) => ({ ...produit(), id: `DEMOproduit0000000${String(i).padStart(2, "0")}`, cartons: 4, ...ligne }));
  const totaux = calculerTotaux(avecId);
  return {
    numero: "CMD-2026-0001", date: "2026-12-23T22:42:00.000Z", type: "En ligne", statut: "À confirmer", confirmeeLe: null, demo: true, mailMagasin: "", mailBsa: "",
    coordonnees: COORDONNEES, magasin: COORDONNEES.magasin, ville: COORDONNEES.ville, cartons: totaux.cartons, totalHt: totaux.ht, lignes: avecId, ...plus,
  };
}
const MODES = ["À 30 jours", "À la livraison", "À la commande", "À 45 jours", "À 60 jours"];
/** Commande d'avant le paiement au choix : un mode par produit. */
export const DOUZE = Array.from({ length: 12 }, (_, i) => ({
  nom: i % 3 ? `DEMO Produit numéro ${i + 1}` : `DEMO ${LONG} ${i + 1}`, prixPiece: 349 + i * 111, piecesParCarton: 6 + i, cartons: 4 + i * 7,
  tva: [200, 55, 100][i % 3], paiement: MODES[i % 5],
}));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { pdfFiches } = await import("../../lib/offres/pdf/fiche.ts");
  const { pdfBon } = await import("../../lib/offres/pdf/bon.ts");
  const dossier = process.argv[2];
  mkdirSync(dossier, { recursive: true });
  const ecrire = async (nom, pdf) => {
    const octets = await pdf;
    writeFileSync(path.join(dossier, `${nom}.pdf`), octets);
    console.log(`${nom}.pdf : ${Math.round(octets.length / 1024)} Ko`);
  };
  await ecrire("fiches", pdfFiches([COMPLET, produit({ nom: "DEMO Produit minimal" }), DEMESURE, HOSTILE, { ...COMPLET, photo: "portrait", tva: 55, supplements: [{ photo: "carre", legende: "" }], conditionnement: "" }], lirePhoto));
  for (const nombre of [1, 3, 4, 12]) await ecrire(`offre-${nombre}`, pdfFiches(produitsDOffre(nombre), lirePhoto));
  await ecrire("offre-extremes", pdfFiches([DEMESURE, HOSTILE, produit({ nom: "M".repeat(80), photo: null })], lirePhoto));
  await ecrire("bon-1", pdfBon(commande([{}])));
  await ecrire("bon-portable-seul", pdfBon(commande([{ paiement: "À la livraison" }], { coordonnees: { ...COORDONNEES, telephone: "" } })));
  await ecrire("bon-ancien-45-jours", pdfBon(commande([{ paiement: "À 45 jours" }], { coordonnees: { ...COORDONNEES, portable: "" } })));
  const { ajouterFiches } = await import("../../lib/offres/pdf/assemblage.ts");
  const fiche = await ficheExemple();
  await ecrire("offre-avec-fiche", (async () => (await ajouterFiches(await pdfFiches(produitsDOffre(3), lirePhoto), [fiche, null, null])).octets)());
  await ecrire("bon-3-delais", pdfBon(commande(produitsDOffre(3).map((p) => ({ ...p, cartons: 4, paiement: "À 45 jours" })), { type: "Bon à signer" })));
  await ecrire("bon-deux-tva", pdfBon(commande([{}, { nom: "DEMO Biscuits", prixPiece: 85, piecesParCarton: 24, tva: 55, paiement: "À la livraison" }], { type: "Bon à signer" })));
  const longues = { ...COORDONNEES, magasin: "Magasin au nom volontairement très long ".repeat(4), email: `${"adresse".repeat(12)}@magasin.example`, adresse: "Zone commerciale, bâtiment ".repeat(11).slice(0, 300), facturationAdresse: "1 rue de la Facture", facturationCodePostal: "69000", facturationVille: "Lyon", observations: "Livraison le matin uniquement. ".repeat(17).slice(0, 500), contact: "Nom ".repeat(30) };
  await ecrire("bon-12-signer", pdfBon(commande(DOUZE, { type: "Bon à signer", coordonnees: longues })));
  await ecrire("bon-12-ligne", pdfBon(commande(DOUZE, { coordonnees: longues })));
}
