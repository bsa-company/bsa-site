import { margeParPiece, prixCarton } from "../calcul";
import { delaiCommun, euros, livraisonFranco, pluriel } from "../format";
import type { ProduitOffre } from "../types";
import { bouton, echapper, echapperLignes, enObjet, gabarit, POLICE, rangee, signature, signatureTexte, type Mail } from "./commun";

/**
 * Mail d'offre aux magasins : aperçu, mail de test et campagne Brevo (envoi/campagne.ts). Un mail personnel et
 * signé, pas une newsletter : ni bandeau, ni menu, ni violet dans le corps (sauf le logo de la signature).
 */
export function objetPropose(produits: ProduitOffre[]): string {
  const commun = delaiCommun(produits);
  const livraison = `livraison franco${commun ? ` en ${commun}` : ""}`;
  return enObjet(
    produits.length === 1
      ? `${produits[0].nom} – ${euros(produits[0].prixPiece)} HT, ${livraison}`
      : `${produits.length} produits en stock cette semaine, ${livraison}`,
  );
}
export const introductionProposee = (produits: ProduitOffre[]) =>
  produits.length === 1 ? "Voici un produit que nous avons en stock cette semaine." : "Voici les produits que nous avons en stock cette semaine.";

export type OptionsMailOffre = {
  produits: ProduitOffre[];
  objet: string;
  introduction: string;
  /** Page de commande du magasin. */
  lien: string;
  /** Adresse de la photo d'un produit (page du site, ou `cid:` dans un mail de test), ou null. */
  photo: (produit: ProduitOffre) => string | null;
  /** Adresse d'une fiche technique, d'après son identifiant. */
  fiche: (id: string) => string;
  logo: string;
  /** Absent (aperçu, mail de test) : le texte seul est affiché. */
  lienDesinscription?: string;
};

const COMMANDER = "Voir les offres et commander";
const FICHE = "Voir la fiche technique (PDF)";
const PAIEMENT = "Paiement au choix\u00a0: à la commande, à la livraison ou à 30\u00a0jours.";
const PIECE_JOINTE = "Vous préférez le papier\u00a0? Le bon de commande à remplir et la présentation de chaque produit sont en pièce jointe.";

function details(produit: ProduitOffre): string[] {
  const marge = margeParPiece(produit);
  return [
    `Carton de ${pluriel(produit.piecesParCarton, "pièce")} : ${euros(prixCarton(produit))} HT`,
    `Minimum ${pluriel(produit.minimum, "carton")} : ${euros(prixCarton(produit) * produit.minimum)} HT`,
    livraisonFranco(produit),
    ...(marge ? [`Votre marge : ${euros(marge)} HT par pièce (prix de vente conseillé ${euros(produit.prixConseille!)} TTC)`] : []),
  ].map((texte) => texte.replace(" :", "\u00a0:"));
}

export function mailOffre({ produits, objet, introduction, lien, photo, fiche, logo, lienDesinscription }: OptionsMailOffre): Mail {
  const objetFinal = enObjet(objet) || objetPropose(produits);
  const intro = introduction.trim() || introductionProposee(produits);
  const rangeeBouton = (haut: number) => `<tr><td align="left" style="padding-top:${haut}px;">${bouton(COMMANDER, lien, 320)}</td></tr>`;

  const blocs = produits.map((produit, i) => {
    const nom = echapper(produit.nom);
    const source = photo(produit);
    const image = source
      ? `<tr><td style="padding-top:${i ? 40 : 28}px;"><img src="${echapper(source)}" width="600" alt="${nom}" style="${POLICE}display:block;width:100%;max-width:600px;height:auto;border-radius:12px;background-color:#ffffff;color:#525252;font-size:14px;line-height:20px;"></td></tr>`
      : "";
    return (
      image +
      rangee(`<strong>${nom}</strong>`, { haut: source ? 16 : i ? 40 : 28, taille: 20, interligne: 27 }) +
      rangee(
        `<span class="prix" style="font-size:28px;line-height:36px;font-weight:700;color:#c8161d;">${euros(produit.prixPiece)}</span> <span class="gris" style="font-size:16px;color:#525252;">HT la pièce</span>`,
        { haut: 4, interligne: 36 },
      ) +
      rangee(details(produit).join("<br>"), { haut: 6, taille: 15, interligne: 24 }) +
      (produit.ficheTechnique
        ? rangee(`<a href="${echapper(fiche(produit.ficheTechnique))}" target="_blank" style="color:#0a0a0a;text-decoration:underline;">${FICHE}</a>`, { haut: 6, taille: 15, interligne: 24 })
        : "") +
      (produits.length >= 4 && i === 1 ? rangeeBouton(24) : "")
    );
  });

  const desinscription = lienDesinscription
    ? `<a href="${echapper(lienDesinscription)}" style="color:#525252;">Se désinscrire</a>`
    : `<span style="text-decoration:underline;">Se désinscrire</span>`;
  const html = gabarit(
    objetFinal,
    rangee("Bonjour,") +
      rangee(echapperLignes(intro), { haut: 14 }) +
      blocs.join("\n") +
      rangee(PAIEMENT, { haut: 36 }) +
      rangeeBouton(18) +
      rangee(PIECE_JOINTE, { haut: 22 }) +
      signature(logo) +
      rangee(desinscription, { haut: 28, taille: 12, interligne: 18, classe: "gris", plus: "color:#525252;" }),
  );
  const texte = [
    "Bonjour,",
    intro,
    ...produits.map((produit) => [produit.nom, `${euros(produit.prixPiece)} HT la pièce`, ...details(produit), ...(produit.ficheTechnique ? [`${FICHE} : ${fiche(produit.ficheTechnique)}`] : [])].join("\n")),
    PAIEMENT,
    `${COMMANDER} :\n${lien}`,
    PIECE_JOINTE,
    signatureTexte,
    lienDesinscription ? `Se désinscrire : ${lienDesinscription}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  return { objet: objetFinal, html, texte };
}
