import { margeParPiece, prixCarton } from "../calcul";
import { enLignes, euros, pluriel, pourcentage } from "../format";
import type { ProduitOffre } from "../types";
import { dessinerBonVierge } from "./bon-vierge";
import {
  C, CONTACT, creerDocument, entete, filet, hauteurDe, LARGEUR, ligne, ouvrirImage, PAGE, paragraphe, paragrapheBorne, placerImage,
  propre, rectangle, TELEPHONE, terminer, type Doc, type ImagePdf,
} from "./commun";

/** Photo (JPEG) d'un identifiant, ou null si elle est absente ou illisible. */
export type LirePhoto = (id: string, cote: number, qualite: number) => Promise<Buffer | null>;

const BLOC = { largeur: 194, marge: 17 };
const PHOTO = { largeur: LARGEUR - BLOC.largeur - 18, hauteurMin: 206 };
/** Bas de la zone libre, au-dessus de l'encadré « Pour commander ». */
const BAS = 694;

/**
 * PDF de l'offre : bon de commande vierge, puis une page par produit, dans l'ordre reçu. Une photo qui manque n'empêche
 * jamais la fiche. Chaque photo est ouverte une seule fois : le bon et la fiche partagent la même image dans le fichier.
 */
export async function pdfFiches(produits: ProduitOffre[], lirePhoto: LirePhoto, titre = "Les offres de la semaine"): Promise<Buffer> {
  // Moins de 4 Mo pour 12 produits : les photos sont plus légères quand il y en a beaucoup.
  const leger = produits.length > 6;
  const photos = new Map<string, Buffer | null>();
  const demandes = produits.flatMap((produit) => [
    ...(produit.photo ? [{ id: produit.photo, cle: `${produit.photo}:g`, cote: leger ? 820 : 1100 }] : []),
    ...produit.supplements.map(({ photo }) => ({ id: photo, cle: `${photo}:p`, cote: leger ? 440 : 640 })),
  ]);
  // Six lectures à la fois au plus : le script Google a une limite d'exécutions simultanées.
  const file = demandes.values();
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (const { id, cle, cote } of file) photos.set(cle, await lirePhoto(id, cote, leger ? 72 : 80).catch(() => null));
    }),
  );

  const doc = creerDocument(titre);
  const images = new Map(Array.from(photos, ([cle, octets]) => [cle, octets && ouvrirImage(doc, octets)]));
  const couverture = ({ photo }: ProduitOffre) => (photo ? (images.get(`${photo}:g`) ?? null) : null);
  dessinerBonVierge(doc, produits, couverture);
  for (const produit of produits) {
    doc.addPage();
    fiche(doc, produit, couverture(produit), produit.supplements.map((s) => ({
      image: images.get(`${s.photo}:p`) ?? null,
      legende: propre(doc, s.legende),
    })));
  }
  return terminer(doc);
}

function fiche(doc: Doc, produit: ProduitOffre, photo: ImagePdf | null, supplements: { image: ImagePdf | null; legende: string }[]) {
  const { gauche } = PAGE;
  entete(doc, "OFFRE RÉSERVÉE AUX MAGASINS");

  let y = paragrapheBorne(doc, propre(doc, produit.nom), gauche, 120, LARGEUR, { police: "gras", taille: 24, couleur: C.nuit }, 60, 13);
  const description = propre(doc, produit.description);
  if (description) y = paragrapheBorne(doc, description, gauche, y + 3, LARGEUR, { taille: 11 }, 42, 8);
  y += 16;

  const hauteur = blocPrix(doc, produit, PAGE.droite - BLOC.largeur, y);
  if (photo) placerImage(doc, photo, gauche, y, PHOTO.largeur, hauteur);
  else {
    rectangle(doc, gauche, y, PHOTO.largeur, hauteur, C.lavande, 10);
    ligne(doc, "Visuel non disponible", gauche + 20, y + hauteur / 2 - 6, PHOTO.largeur - 40, { taille: 10, aligne: "center" });
  }
  y += hauteur + 22;

  const colonnes = [
    { titre: "Caractéristiques", lignes: enLignes(produit.caracteristiques) },
    { titre: "Conditionnement", lignes: enLignes(produit.conditionnement) },
  ]
    .map((colonne) => ({ ...colonne, lignes: colonne.lignes.map((texte) => propre(doc, texte)).filter(Boolean) }))
    .filter((colonne) => colonne.lignes.length);
  const largeurColonne = colonnes.length > 1 ? (LARGEUR - 26) / 2 : LARGEUR;
  const hauteurListes = (taille: number) => Math.max(0, ...colonnes.map((colonne) => hauteurListe(doc, colonne.lignes, largeurColonne, taille)));

  const visibles = supplements.filter((supplement) => supplement.image);
  if (visibles.length) {
    // La bande des photos laisse d'abord sa place aux textes.
    const libre = BAS - y - (colonnes.length ? hauteurListes(10) + 22 : 0);
    const bande = Math.min(150, Math.max(96, libre));
    rectangle(doc, gauche, y, LARGEUR, bande, C.lavande, 8);
    const part = LARGEUR / visibles.length;
    visibles.forEach(({ image, legende }, i) => {
      const x = gauche + i * part + 14;
      placerImage(doc, image!, x, y + 11, part - 28, bande - (legende ? 36 : 22));
      if (legende) ligne(doc, legende, x, y + bande - 19, part - 28, { police: "demi", taille: 9.5, couleur: C.nuit, aligne: "center" }, 7);
    });
    y += bande + 22;
  }

  let taille = 10;
  while (taille > 6.5 && y + hauteurListes(taille) > BAS) taille -= 0.5;
  colonnes.forEach((colonne, i) => liste(doc, colonne, gauche + i * (largeurColonne + 26), y, largeurColonne, taille));

  doc.roundedRect(gauche, 706, LARGEUR, 58, 8).lineWidth(1.4).stroke(C.violet);
  ligne(doc, "Pour commander", gauche + 17, 713, LARGEUR - 34, { police: "gras", taille: 11.5, couleur: C.nuit });
  paragraphe(
    doc,
    `Cliquez sur "Voir les offres et commander" dans le mail, remplissez le bon de commande joint, ou appelez le ${TELEPHONE}.`,
    gauche + 17, 731, LARGEUR - 34, { taille: 10 },
  );
  ligne(
    doc,
    `Prix hors taxes, TVA ${pourcentage(produit.tva)} en sus. Visuels non contractuels. Offre valable dans la limite des stocks disponibles.`,
    gauche, 790, LARGEUR, { taille: 7.5 },
  );
  ligne(doc, CONTACT, gauche, 805, LARGEUR, { taille: 8 });
}

/** Bloc bleu nuit. Rend sa hauteur, qui est aussi celle de la photo. Chaque texte est mesuré : rien ne touche le bord. */
function blocPrix(doc: Doc, produit: ProduitOffre, x: number, y: number): number {
  const carton = prixCarton(produit);
  const marge = margeParPiece(produit);
  const rangees: [string, string, string?][] = [
    ["Livraison", "franco, 7 à 10\u00a0jours"],
    ["Carton", pluriel(produit.piecesParCarton, "pièce"), `${euros(carton)} HT`],
    ["Minimum", pluriel(produit.minimum, "carton"), `${pluriel(produit.minimum * produit.piecesParCarton, "pièce")}, ${euros(carton * produit.minimum)} HT`],
    ["Paiement", produit.paiement.replace("À", "à")],
    ...(produit.prixConseille ? ([["Conseillé", `${euros(produit.prixConseille)} TTC`]] as [string, string][]) : []),
    ...(marge ? ([["Votre marge", `${euros(marge)} HT`, "par pièce"]] as [string, string, string][]) : []),
  ];
  const contenu = 96 + rangees.reduce((total, [, , detail]) => total + (detail ? 28 : 17), 0);
  const hauteur = Math.max(PHOTO.hauteurMin, contenu + 12);
  const gauche = x + BLOC.marge;
  const largeur = BLOC.largeur - 2 * BLOC.marge;
  const blanc = { couleur: C.blanc };

  rectangle(doc, x, y, BLOC.largeur, hauteur, C.nuit, 12);
  ligne(doc, "PRIX MAGASIN", gauche, y + 17, largeur, { police: "demi", taille: 9, couleur: C.clair });
  ligne(doc, `${euros(produit.prixPiece)} HT`, gauche, y + 28, largeur, { police: "gras", taille: 30, ...blanc }, 12);
  ligne(doc, "par pièce", gauche, y + 64, largeur, { taille: 10, ...blanc });
  filet(doc, gauche, y + 85, gauche + largeur, y + 85, "#5A4F96");
  let ligneY = y + 96;
  for (const [intitule, valeur, detail] of rangees) {
    ligne(doc, intitule, gauche, ligneY, 56, { police: "demi", taille: 9.5, couleur: C.clair });
    ligne(doc, valeur, gauche + 60, ligneY, largeur - 60, { police: "demi", taille: 9.5, ...blanc });
    if (detail) ligne(doc, detail, gauche + 60, ligneY + 12, largeur - 60, { taille: 8.5, ...blanc });
    ligneY += detail ? 28 : 17;
  }
  return hauteur;
}

const TITRE_LISTE = 21;
const ecart = (taille: number) => taille * 0.45;
const hauteurListe = (doc: Doc, lignes: string[], largeur: number, taille: number) =>
  TITRE_LISTE + lignes.reduce((total, texte) => total + hauteurDe(doc, texte, largeur - 13, { taille }) + ecart(taille), 0);

function liste(doc: Doc, { titre, lignes }: { titre: string; lignes: string[] }, x: number, y: number, largeur: number, taille: number) {
  ligne(doc, titre, x, y, largeur, { police: "gras", taille: 12, couleur: C.nuit });
  let ligneY = y + TITRE_LISTE;
  for (const texte of lignes) {
    const style = { taille, couleur: C.gris };
    // Dernier recours (texte démesuré) : on s'arrête avant l'encadré du bas.
    if (ligneY + hauteurDe(doc, texte, largeur - 13, style) > BAS + 6) {
      if (ligneY + taille * 1.3 <= BAS + 6) ligne(doc, "…", x + 13, ligneY, largeur - 13, style);
      return;
    }
    doc.circle(x + 3, ligneY + taille * 0.62, 2.4).fill(C.violet);
    ligneY = paragraphe(doc, texte, x + 13, ligneY, largeur - 13, style) + ecart(taille);
  }
}
