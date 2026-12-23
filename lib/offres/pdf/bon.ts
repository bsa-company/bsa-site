import { calculerTotaux, montantLigne, prixCarton } from "../calcul";
import { euros, heure, jour, libellePaiement, pluriel, pourcentage, siretLisible } from "../format";
import type { CommandeComplete } from "../types";
import {
  C, CONTACT, creerDocument, EMAIL, entete, filet, hauteurDe, LARGEUR, ligne, PAGE, paragraphe, propre, rectangle, terminer, type Doc, type Style,
} from "./commun";

/** Bas de la zone libre, au-dessus du pied de page. */
const BAS = 772;
const DEMI = (LARGEUR - 26) / 2;
const DROITE = PAGE.gauche + DEMI + 26;
const VALEUR: Style = { police: "demi", taille: 9.5, couleur: C.nuit };

const COLONNES = [
  { titre: "PRODUIT", largeur: 183 },
  { titre: "PRIX HT CARTON", largeur: 74 },
  { titre: "CARTONS", largeur: 50 },
  { titre: "TVA", largeur: 42 },
  { titre: "PAIEMENT", largeur: 74 },
  { titre: "MONTANT HT", largeur: LARGEUR - 423 },
];

/** Bon de commande rempli depuis la commande enregistrée. Tient sur autant de pages qu'il faut. */
export async function pdfBon(commande: CommandeComplete): Promise<Buffer> {
  const { numero, coordonnees, lignes, type } = commande;
  const aSigner = type === "Bon à signer";
  const doc = creerDocument(`Bon de commande ${numero}`);
  const totaux = calculerTotaux(lignes);
  const lu = Object.fromEntries(Object.entries(coordonnees).map(([cle, valeur]) => [cle, propre(doc, valeur)])) as typeof coordonnees;
  let y = 0;

  const nouvellePage = () => {
    doc.addPage();
    entete(doc, "OFFRES DE LA SEMAINE • MAGASINS");
    y = 126;
  };
  /** Passe à la page suivante si `hauteur` ne tient pas sous `y`. */
  const reserver = (hauteur: number) => {
    if (y + hauteur <= BAS) return false;
    nouvellePage();
    ligne(doc, `Bon de commande ${numero} (suite)`, PAGE.gauche, y, LARGEUR, { police: "gras", taille: 12, couleur: C.nuit });
    y += 28;
    return true;
  };
  const section = (rang: string, titre: string) => {
    ligne(doc, rang, PAGE.gauche, y, 20, { police: "gras", taille: 10.5, couleur: C.violet });
    ligne(doc, titre, PAGE.gauche + 23, y, LARGEUR - 23, { police: "gras", taille: 10.5, couleur: C.nuit });
    y += 19;
  };

  nouvellePage();
  ligne(doc, "BON DE COMMANDE", PAGE.gauche, 130, 230, { police: "gras", taille: 22, couleur: C.nuit });
  champ(doc, "N° de commande", numero, 289, 120, 141);
  champ(doc, "Date", jour(commande.date), 448, 120, PAGE.droite - 448);
  y = 170;

  section("01", "COORDONNÉES DU MAGASIN");
  const facturation = lu.facturationAdresse
    ? [lu.facturationAdresse, `${lu.facturationCodePostal} ${lu.facturationVille}`]
    : [lu.adresse, `${lu.codePostal} ${lu.ville}`];
  for (const [a, b] of [
    [["Magasin", lu.magasin], ["Société (raison sociale)", lu.societe]],
    [["Nom du contact", lu.contact], ["SIRET", siretLisible(lu.siret)]],
    [["Adresse de facturation", facturation[0]], ["Adresse de livraison", lu.adresse]],
    [["Code postal et ville (facturation)", facturation[1]], ["Code postal et ville (livraison)", `${lu.codePostal} ${lu.ville}`]],
    [["Téléphone", lu.telephone], ["E-mail", lu.email]],
  ]) {
    const hauteur = Math.max(hauteurValeur(doc, a[1], DEMI), hauteurValeur(doc, b[1], DEMI));
    champ(doc, a[0], a[1], PAGE.gauche, y, DEMI, hauteur);
    champ(doc, b[0], b[1], DROITE, y, DEMI, hauteur);
    y += hauteur + 18;
  }

  y += 6;
  const enteteTableau = () => {
    rectangle(doc, PAGE.gauche, y, LARGEUR, 21, C.nuit);
    let x = PAGE.gauche;
    COLONNES.forEach(({ titre, largeur }, i) => {
      ligne(doc, titre, x + 7, y + 6, largeur - 14, { police: "demi", taille: 7.5, couleur: C.blanc, aligne: i ? "right" : "left" }, 6);
      x += largeur;
    });
    y += 21;
  };
  section("02", "COMMANDE");
  enteteTableau();
  for (const article of lignes) {
    const nom = propre(doc, article.nom);
    const styleNom: Style = { police: "demi", taille: 9.5, couleur: C.nuit };
    const largeurNom = COLONNES[0].largeur - 14;
    const hauteurNom = hauteurDe(doc, nom, largeurNom, styleNom);
    const hauteur = hauteurNom + 25;
    if (reserver(hauteur)) enteteTableau();
    paragraphe(doc, nom, PAGE.gauche + 7, y + 6, largeurNom, styleNom);
    ligne(doc, `Carton de ${pluriel(article.piecesParCarton, "pièce")}, ${euros(article.prixPiece)} HT la pièce`, PAGE.gauche + 7, y + 7 + hauteurNom, largeurNom, { taille: 8 });
    const valeurs = [euros(prixCarton(article)), String(article.cartons), pourcentage(article.tva), article.paiement, euros(montantLigne(article))];
    let x = PAGE.gauche + COLONNES[0].largeur;
    valeurs.forEach((valeur, i) => {
      const { largeur } = COLONNES[i + 1];
      const style: Style = { taille: 9, aligne: "right", ...(i === 4 && { police: "demi", couleur: C.nuit }) };
      ligne(doc, valeur, x + 6, y + 6.5, largeur - 13, style);
      filet(doc, x, y, x, y + hauteur);
      x += largeur;
    });
    doc.rect(PAGE.gauche, y, LARGEUR, hauteur).lineWidth(0.8).stroke(C.filet);
    y += hauteur;
  }

  // Totaux à droite, paiement à gauche : jamais séparés.
  const rangeesTotaux: [string, string][] = [
    ["Total HT", euros(totaux.ht)],
    ...totaux.tva.map((part): [string, string] => [
      `TVA ${pourcentage(part.taux)}${totaux.tva.length > 1 ? ` sur ${euros(part.base)}` : ""}`, euros(part.montant),
    ]),
  ];
  const hauteurTotaux = Math.max(rangeesTotaux.length * 16 + 34, totaux.paiements.length * 16 + 18);
  reserver(hauteurTotaux + 14);
  y += 12;
  const largeurTotaux = 232;
  const xTotaux = PAGE.droite - largeurTotaux;
  ligne(doc, "Paiement", PAGE.gauche, y, 200, { police: "gras", taille: 9.5, couleur: C.nuit });
  totaux.paiements.forEach((part, i) => {
    ligne(doc, libellePaiement(part.mode).replace("Paiement à", "À"), PAGE.gauche, y + 16 + i * 16, 96, { taille: 9 });
    ligne(doc, `${euros(part.ht)} HT, ${euros(part.ttc)} TTC`, PAGE.gauche + 98, y + 16 + i * 16, 156, { police: "demi", taille: 9, couleur: C.nuit });
  });
  rangeesTotaux.forEach(([intitule, montant], i) => {
    ligne(doc, intitule, xTotaux + 12, y + i * 16, 124, { taille: 9.5 });
    ligne(doc, montant, xTotaux + 138, y + i * 16, largeurTotaux - 150, { police: "demi", taille: 9.5, couleur: C.nuit, aligne: "right" });
  });
  const yTtc = y + rangeesTotaux.length * 16 + 3;
  rectangle(doc, xTotaux, yTtc, largeurTotaux, 27, C.nuit, 6);
  ligne(doc, "TOTAL TTC", xTotaux + 12, yTtc + 7.5, 80, { police: "gras", taille: 10, couleur: C.blanc });
  ligne(doc, euros(totaux.ttc), xTotaux + 92, yTtc + 6, largeurTotaux - 104, { police: "gras", taille: 12, couleur: C.blanc, aligne: "right" });
  y += hauteurTotaux + 14;

  // Conditions et signature : un seul bloc, jamais coupé.
  const observations = lu.observations || "Aucune";
  const hauteurObservations = Math.max(34, hauteurValeur(doc, observations, DEMI));
  const hauteurGauche = 34 + 14 + hauteurObservations;
  const hauteurCadre = Math.max(aSigner ? 108 : 70, hauteurGauche);
  reserver(19 + hauteurCadre + (aSigner ? 26 : 0));
  section("03", "CONDITIONS ET VALIDATION");
  champ(doc, "Livraison", "Livraison franco de port, sous 7 à 10\u00a0jours", PAGE.gauche, y, DEMI);
  champ(doc, "Observations", observations, PAGE.gauche, y + 36, DEMI, hauteurCadre - 48);
  doc.rect(DROITE, y + 1, DEMI, hauteurCadre - 1).lineWidth(0.8).stroke(C.clair);
  const interieur = DEMI - 20;
  ligne(doc, "BON POUR ACCORD", DROITE + 10, y + 9, interieur, { police: "demi", taille: 9, couleur: C.nuit });
  if (aSigner) {
    ligne(doc, "Cachet et signature", DROITE + 10, y + 23, interieur, { taille: 8 });
    ligne(doc, "Fait à", DROITE + 10, y + hauteurCadre - 17, 24, { taille: 8.5 });
    filet(doc, DROITE + 35, y + hauteurCadre - 8, DROITE + 142, y + hauteurCadre - 8, C.gris, 0.5);
    ligne(doc, "le", DROITE + 148, y + hauteurCadre - 17, 10, { taille: 8.5 });
    filet(doc, DROITE + 159, y + hauteurCadre - 8, DROITE + DEMI - 10, y + hauteurCadre - 8, C.gris, 0.5);
    ligne(doc, `À renvoyer signé à ${EMAIL}`, PAGE.gauche, y + hauteurCadre + 11, LARGEUR, { police: "demi", taille: 10.5, couleur: C.violet, aligne: "center" });
  } else {
    let texte = `Validé en ligne par ${lu.contact}, le ${jour(commande.date)} à ${heure(commande.date)}`;
    const style: Style = { taille: 9.5 };
    while (texte.length > 60 && hauteurDe(doc, texte, interieur, style) > hauteurCadre - 30) style.taille -= 0.5;
    if (!commande.date) texte = `Validé en ligne par ${lu.contact}`;
    paragraphe(doc, texte, DROITE + 10, y + 25, interieur, style);
  }

  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    ligne(doc, "Prix hors taxes, TVA en sus.", PAGE.gauche, 791, 300, { taille: 7.5 });
    ligne(doc, CONTACT, PAGE.gauche, 805, LARGEUR - 60, { taille: 8 });
    ligne(doc, `Page ${i + 1} / ${count}`, PAGE.droite - 58, 805, 58, { taille: 8, aligne: "right" });
  }
  return terminer(doc);
}

const hauteurValeur = (doc: Doc, valeur: string, largeur: number) => Math.max(18, hauteurDe(doc, valeur || " ", largeur - 12, VALEUR) + 7);

/** Intitulé, puis valeur sur fond lavande ; une valeur longue passe à la ligne et agrandit le champ. */
function champ(doc: Doc, intitule: string, valeur: string, x: number, y: number, largeur: number, hauteur = 18) {
  ligne(doc, intitule, x, y, largeur, { taille: 8 });
  rectangle(doc, x, y + 11, largeur, hauteur, C.champ);
  filet(doc, x, y + 11 + hauteur, x + largeur, y + 11 + hauteur);
  paragraphe(doc, valeur, x + 6, y + 14.5, largeur - 12, VALEUR);
}
