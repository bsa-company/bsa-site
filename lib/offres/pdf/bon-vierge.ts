import { MODES_PROPOSES, prixCarton } from "../calcul";
import { delai, euros, modeEnPhrase, pluriel, pourcentage } from "../format";
import type { ProduitOffre } from "../types";
import {
  C, cadreAccord, champ, CONTACT, DEMI, DROITE, ECART, EMAIL, entete, filet, hauteurDe, LARGEUR, ligne, PAGE, paragrapheBorne, placerImage, propre, QUART,
  rectangle, titreDePartie, type Doc, type ImagePdf, type Style,
} from "./commun";

/** Bas de la zone libre, au-dessus du pied de page. */
const BAS = 790;
/** Hauteurs fixes, prévues pour écrire à la main : 3 produits et la signature tiennent toujours sur une page. */
const CHAMP = 20;
const RANGEE = 52;
const VISUEL = 44;
const CADRE = 108;
/** Case à cocher à la main. */
const CASE = 9;
/** Total (12 + 27 + 14), titre de la partie 03 (19), cadre, puis « À renvoyer ». */
const FIN = 53 + 19 + CADRE + 25;

const COLONNES = [
  { titre: "VISUEL", largeur: 56 },
  { titre: "PRODUIT", largeur: 157 },
  { titre: "MINIMUM", largeur: 62 },
  { titre: "PRIX HT CARTON", largeur: 82 },
  { titre: "NB CARTONS", largeur: 64 },
  { titre: "MONTANT HT", largeur: LARGEUR - 421 },
];
const NOM: Style = { police: "demi", taille: 9.5, couleur: C.nuit };

/**
 * Bon de commande vierge, à imprimer et à remplir à la main, dessiné au début du PDF de l'offre. La dernière page porte
 * toujours au moins un produit au-dessus du total et de la signature.
 */
export function dessinerBonVierge(doc: Doc, produits: ProduitOffre[], photoDe: (produit: ProduitOffre) => ImagePdf | null) {
  const premiere = doc.bufferedPageRange().count;
  let y = 0;
  const nouvellePage = () => {
    doc.addPage();
    entete(doc, "OFFRES DE LA SEMAINE • MAGASINS");
  };
  const enteteTableau = () => {
    rectangle(doc, PAGE.gauche, y, LARGEUR, 21, C.nuit);
    let x = PAGE.gauche;
    COLONNES.forEach(({ titre, largeur }, i) => {
      ligne(doc, titre, x + 6, y + 6, largeur - 12, { police: "demi", taille: 7.5, couleur: C.blanc, aligne: i > 1 ? "right" : "left" }, 6);
      x += largeur;
    });
    y += 21;
  };

  nouvellePage();
  ligne(doc, "BON DE COMMANDE", PAGE.gauche, 130, 230, { police: "gras", taille: 22, couleur: C.nuit });
  champ(doc, "N° de commande (facultatif)", "", 289, 120, 141);
  champ(doc, "Date", "", 448, 120, PAGE.droite - 448);

  y = titreDePartie(doc, "01", "COORDONNÉES DU MAGASIN", 168);
  for (const [a, b] of [
    ["Magasin", "Société (raison sociale)"],
    ["Nom du contact", "SIRET"],
    ["Adresse de facturation", "Adresse de livraison (si différente)"],
    ["Code postal et ville (facturation)", "Code postal et ville (livraison)"],
    [["Téléphone portable", "Tél. magasin (facultatif)"], "E-mail"],
  ]) {
    [a].flat().forEach((intitule, i, { length }) => champ(doc, intitule, "", PAGE.gauche + i * (QUART + ECART), y, length > 1 ? QUART : DEMI, CHAMP));
    champ(doc, b as string, "", DROITE, y, DEMI, CHAMP);
    y += CHAMP + 17;
  }

  y = titreDePartie(doc, "02", "COMMANDE", y + 5);
  enteteTableau();
  produits.forEach((produit, i) => {
    if (y + RANGEE + (i === produits.length - 1 ? FIN : 0) > BAS) {
      nouvellePage();
      ligne(doc, "Bon de commande (suite)", PAGE.gauche, 126, LARGEUR, { police: "gras", taille: 12, couleur: C.nuit });
      y = 154;
      enteteTableau();
    }
    rangee(doc, produit, photoDe(produit), y);
    y += RANGEE;
  });

  y += 12;
  const montant = COLONNES[5].largeur;
  ligne(doc, "Prix hors taxes, TVA en sus. Livraison franco de port. Visuels non contractuels.", PAGE.gauche, y + 9, 285, { taille: 7.5 });
  ligne(doc, "TOTAL COMMANDE HT", PAGE.droite - montant - 160, y + 7.5, 150, { police: "gras", taille: 10, couleur: C.nuit, aligne: "right" });
  doc.rect(PAGE.droite - montant, y, montant, 27).lineWidth(1.2).fillAndStroke(C.champ, C.nuit);
  y = titreDePartie(doc, "03", "CONDITIONS ET VALIDATION", y + 41);
  ligne(doc, "Mode de paiement (cochez une case)", PAGE.gauche, y, DEMI, { police: "demi", taille: 8.5, couleur: C.nuit });
  MODES_PROPOSES.forEach((mode, i) => {
    const x = PAGE.gauche + (i % 2) * (DEMI / 2);
    const haut = y + 15 + Math.floor(i / 2) * 15;
    doc.rect(x + 0.5, haut, CASE, CASE).lineWidth(0.9).fillAndStroke(C.blanc, C.nuit);
    ligne(doc, modeEnPhrase(mode).replace("à", "À"), x + CASE + 6, haut - 0.5, DEMI / 2 - CASE - 8, { taille: 9 });
  });
  champ(doc, "Observations", "", PAGE.gauche, y + 48, DEMI, CADRE - 59);
  cadreAccord(doc, y, CADRE, true);
  ligne(doc, `À renvoyer rempli et signé à ${EMAIL}`, PAGE.gauche, y + CADRE + 10, LARGEUR, { police: "demi", taille: 10.5, couleur: C.violet, aligne: "center" });

  const pages = doc.bufferedPageRange().count - premiere;
  for (let i = 0; i < pages; i++) {
    doc.switchToPage(premiere + i);
    ligne(doc, CONTACT, PAGE.gauche, 805, LARGEUR - 60, { taille: 8 });
    if (pages > 1) ligne(doc, `Page ${i + 1} / ${pages}`, PAGE.droite - 58, 805, 58, { taille: 8, aligne: "right" });
  }
}

function rangee(doc: Doc, produit: ProduitOffre, photo: ImagePdf | null, y: number) {
  const x = COLONNES.map((_, i) => PAGE.gauche + COLONNES.slice(0, i).reduce((total, { largeur }) => total + largeur, 0));
  // Cases à remplir à la main.
  rectangle(doc, x[4], y, PAGE.droite - x[4], RANGEE, C.champ);
  if (photo) placerImage(doc, photo, x[0] + (COLONNES[0].largeur - VISUEL) / 2, y + (RANGEE - VISUEL) / 2, VISUEL, VISUEL);

  // Deux lignes au plus pour le nom : au-delà, il se réduit. Le tout est centré dans la hauteur de la rangée.
  const largeur = COLONNES[1].largeur - 12;
  const nom = propre(doc, produit.nom);
  const hauteurNom = Math.min(24, hauteurDe(doc, nom, largeur, NOM));
  const haut = y + (RANGEE - hauteurNom - 21) / 2;
  const dessous = paragrapheBorne(doc, nom, x[1] + 6, haut, largeur, NOM, 24, 6.5) + 1;
  ligne(doc, `Carton de ${pluriel(produit.piecesParCarton, "pièce")}`, x[1] + 6, dessous, largeur, { taille: 8 });
  ligne(doc, `TVA ${pourcentage(produit.tva)}, livraison ${delai(produit)}`, x[1] + 6, dessous + 10, largeur, { taille: 8 });

  const chiffres = [
    [pluriel(produit.minimum, "carton"), pluriel(produit.minimum * produit.piecesParCarton, "pièce")],
    [euros(prixCarton(produit)), `${euros(produit.prixPiece)} la pièce`],
  ];
  chiffres.forEach(([valeur, detail], i) => {
    const place = COLONNES[i + 2].largeur - 12;
    ligne(doc, valeur, x[i + 2] + 6, y + 15, place, { ...NOM, aligne: "right" });
    ligne(doc, detail, x[i + 2] + 6, y + 28, place, { taille: 8, aligne: "right" });
  });
  x.slice(1).forEach((gauche) => filet(doc, gauche, y, gauche, y + RANGEE));
  doc.rect(PAGE.gauche, y, LARGEUR, RANGEE).lineWidth(0.8).stroke(C.filet);
}
