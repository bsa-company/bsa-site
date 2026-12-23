import { margeParPiece, prixCarton } from "../calcul";
import { euros, libellePaiement, pluriel } from "../format";
import type { ProduitOffre } from "../types";
import { bouton, echapper, echapperLignes, enObjet, gabarit, POLICE, rangee, signature, signatureTexte, type Mail } from "./commun";

/**
 * Mail d'offre aux magasins (envoyé par Brevo au jour 3 ; aujourd'hui : aperçu et mail de test). Un mail personnel et
 * signé, pas une newsletter : ni bandeau, ni menu, ni violet dans le corps (sauf le logo de la signature).
 */
export const objetPropose = (produits: ProduitOffre[]) =>
  enObjet(
    produits.length === 1
      ? `${produits[0].nom} – ${euros(produits[0].prixPiece)} HT, livré franco en 7 à 10\u00a0jours`
      : `${produits.length} produits en stock cette semaine, livrés franco en 7 à 10\u00a0jours`,
  );
export const introductionProposee = (produits: ProduitOffre[]) =>
  produits.length === 1 ? "Voici un produit que nous avons en stock cette semaine." : "Voici les produits que nous avons en stock cette semaine.";

/** Balise Brevo du jour 3 (`{{ unsubscribe }}`) : tant qu'il n'y a pas de lien, le texte seul est affiché. */
export type OptionsMailOffre = {
  produits: ProduitOffre[];
  objet: string;
  introduction: string;
  /** Page de commande du magasin. */
  lien: string;
  /** Adresse de la photo d'un produit (page du site, ou `cid:` dans un mail de test), ou null. */
  photo: (produit: ProduitOffre) => string | null;
  logo: string;
  lienDesinscription?: string;
};

const COMMANDER = "Voir les offres et commander";

function details(produit: ProduitOffre): string[] {
  const marge = margeParPiece(produit);
  return [
    `Carton de ${pluriel(produit.piecesParCarton, "pièce")} : ${euros(prixCarton(produit))} HT`,
    `Minimum ${pluriel(produit.minimum, "carton")} : ${euros(prixCarton(produit) * produit.minimum)} HT`,
    libellePaiement(produit.paiement),
    ...(marge ? [`Votre marge : ${euros(marge)} HT par pièce (prix de vente conseillé ${euros(produit.prixConseille!)} TTC)`] : []),
  ].map((texte) => texte.replace(" :", "\u00a0:"));
}

export function mailOffre({ produits, objet, introduction, lien, photo, logo, lienDesinscription }: OptionsMailOffre): Mail {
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
      rangee("Livraison franco sous 7 à 10&nbsp;jours.", { haut: 36 }) +
      rangeeBouton(18) +
      rangee("Vous trouverez la présentation complète de chaque produit en pièce jointe.", { haut: 22 }) +
      signature(logo) +
      rangee(desinscription, { haut: 28, taille: 12, interligne: 18, classe: "gris", plus: "color:#525252;" }),
  );
  const texte = [
    "Bonjour,",
    intro,
    ...produits.map((produit) => [produit.nom, `${euros(produit.prixPiece)} HT la pièce`, ...details(produit)].join("\n")),
    "Livraison franco sous 7 à 10\u00a0jours.",
    `${COMMANDER} :\n${lien}`,
    "Vous trouverez la présentation complète de chaque produit en pièce jointe.",
    signatureTexte,
    lienDesinscription ? `Se désinscrire : ${lienDesinscription}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
  return { objet: objetFinal, html, texte };
}
