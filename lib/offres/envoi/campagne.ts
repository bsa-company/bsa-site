import "server-only";
import { createHash } from "node:crypto";
import { siteUrl } from "@/lib/site";
import { mailOffre, objetPropose, introductionProposee } from "../mails/offre";
import { echapper, gabarit, LOGO_MAIL, rangee, type Mail } from "../mails/commun";
import { PDF_OFFRE, VERSION_PDF_OFFRE } from "../format";
import type { OffreGestion, ProduitOffre } from "../types";
import { ATTRIBUT_CODE } from "./brevo";

/** Contenu des campagnes. Les balises Brevo sont celles de help.brevo.com (articles 4402386448530 et 209553645). */
export const BALISE_CODE = `{{ contact.${ATTRIBUT_CODE} }}`;
export const BALISE_DESINSCRIPTION = "{{ unsubscribe }}";

/** Les campagnes citent toujours l'adresse officielle : c'est elle que Brevo et les magasins ouvrent. */
export const adressePdf = (idOffre: string) => `${siteUrl}/api/offres/pdf/${idOffre}/${PDF_OFFRE}`;
export const lienMagasin = (idOffre: string) => `${siteUrl}/offres?o=${idOffre}&m=${BALISE_CODE}`;

const REPERES = { lien: "https://lien.invalid/magasin", desinscription: "https://lien.invalid/desinscription" };
/** Un nom de produit ne doit jamais être lu comme une balise Brevo. */
const inerte = (texte: string, ouvrante: string) => texte.replace(/\{(?=[{%#])/g, ouvrante);

export function mailCampagne(offre: Pick<OffreGestion, "id" | "produits" | "objet" | "introduction">): { objet: string; html: string } {
  const mail = mailOffre({
    ...offre,
    lien: REPERES.lien,
    lienDesinscription: REPERES.desinscription,
    photo: ({ photo }) => (photo ? `${siteUrl}/api/offres/photo/${photo}?l=1200` : null),
    fiche: (id) => `${siteUrl}/api/offres/fiche-technique/${id}`,
    logo: LOGO_MAIL,
  });
  const html = inerte(mail.html, "&#123;")
    .replaceAll(echapper(REPERES.lien), lienMagasin(offre.id).replace("&", "&amp;"))
    .replaceAll(echapper(REPERES.desinscription), BALISE_DESINSCRIPTION);
  return { objet: inerte(mail.objet, "{ "), html };
}
/** Vrai si le contenu relu dans Brevo porte encore le lien du magasin et la désinscription, et rien d'inachevé. */
export const contenuIntact = (html: string, idOffre: string) =>
  html.includes(`o=${idOffre}`) && /m=\{\{\s*contact\.CODE_OFFRES\s*\}\}/.test(html) && /\{\{\s*unsubscribe\s*\}\}/.test(html) && !html.includes("lien.invalid");

const contenu = (p: ProduitOffre) => [
  p.id, p.nom, p.description, p.caracteristiques, p.conditionnement, p.prixPiece, p.piecesParCarton, p.minimum, p.tva, p.paiement,
  p.livraisonMin, p.livraisonMax, p.prixConseille, p.photo, p.supplements.map((s) => [s.photo, s.legende]), p.ficheTechnique,
];
/**
 * Version exacte de l'offre : le moindre changement de texte, de prix, de photo ou de mise en page du PDF en donne une autre.
 * Comparée avant la validation d'un envoi seulement, jamais pendant : un envoi en cours n'en dépend pas.
 */
export const empreinteOffre = (offre: Pick<OffreGestion, "id" | "produits" | "objet" | "introduction">) =>
  createHash("sha256")
    .update(
      JSON.stringify([
        offre.id, offre.objet.trim() || objetPropose(offre.produits), offre.introduction.trim() || introductionProposee(offre.produits),
        offre.produits.map(contenu), VERSION_PDF_OFFRE,
      ]),
    )
    .digest("hex");

/** Mail d'arrêt, envoyé par le script à DESTINATAIRE_TEST. Ni magasin, ni adresse. */
export function mailArret(objet: string, raison: string, chiffres: string[]): Mail {
  const lignes = [`L'envoi « ${objet} » est arrêté.`, `Raison : ${raison}`, ...chiffres, "Plus aucun mail ne partira sans votre accord. Les magasins qui ont reçu le mail peuvent toujours commander."];
  const titre = `Envoi arrêté : ${raison}`;
  return {
    objet: titre,
    html: gabarit(titre, lignes.map((ligne, i) => rangee(echapper(ligne), { haut: i ? 12 : 0 })).join("")),
    texte: lignes.join("\n\n"),
  };
}
