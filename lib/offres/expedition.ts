import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { nomDuBon, PDF_OFFRE } from "./format";
import { mailCommande, type NatureMail } from "./mails/commande";
import { adresseDuSite } from "./mails/commun";
import { mailOffre } from "./mails/offre";
import { pdfBon } from "./pdf/bon";
import { pdfFiches, type LirePhoto } from "./pdf/fiche";
import { photoReduite } from "./photos";
import { stockage, type Fait, type MailCommande, type Refus } from "./stockage";
import type { CommandeComplete, EtatMail, OffreGestion } from "./types";

/** Fabrique les PDF et les mails, puis les confie au script, qui choisit les destinataires et évite les doublons. */
const photo: LirePhoto = (id, cote, qualite) => photoReduite(id, cote, qualite, true);
export const pdfOffre = (offre: Pick<OffreGestion, "produits">) => pdfFiches(offre.produits, photo);

const CIBLES: Record<NatureMail, MailCommande["cible"]> = { reception: "magasin", confirmation: "magasin", alerte: "bsa" };

/**
 * Envoie les mails d'une commande DÉJÀ enregistrée. Ne lève jamais d'erreur : un PDF ou un mail en panne passe l'état à
 * « Échec » dans le Sheet (« Renvoyer » dans /gestion), sans toucher à la commande. null : le script n'a pas répondu.
 */
export async function envoyerMails(
  numero: string,
  natures: NatureMail[],
  forcer = false,
): Promise<{ mailMagasin: EtatMail; mailBsa: EtatMail } | null> {
  try {
    const commande = await stockage.lireCommande(numero);
    if (!commande) return null;
    let pdf: { nom: string; base64: string } | undefined;
    let fabriques = false;
    try {
      if (natures.some((nature) => nature !== "confirmation")) {
        pdf = { nom: nomDuBon(numero), base64: (await pdfBon(commande)).toString("base64") };
      }
      fabriques = true;
    } catch (erreur) {
      console.error(`[offres] bon de commande de ${numero} : ${(erreur as Error)?.message}`);
    }
    const mails = natures.map((nature) => ({ cible: CIBLES[nature], nature, ...(fabriques && mailCommande(commande, nature)) }));
    const reponse = await stockage.envoyerMailsCommande({ numero, mails, pdf, forcer });
    return reponse.ok ? { mailMagasin: reponse.mailMagasin, mailBsa: reponse.mailBsa } : null;
  } catch (erreur) {
    console.error(`[offres] mails de ${numero} : ${(erreur as Error)?.message}`);
    return null;
  }
}

/** Mail attendu par le magasin selon le statut (même règle que le script). */
export const natureMagasin = (commande: Pick<CommandeComplete, "statut">): NatureMail =>
  commande.statut === "Confirmée" || commande.statut === "Livrée" ? "confirmation" : "reception";

const LOGO_MAIL = "public/brand/bsa-company-mail.png";

/** Mail d'offre complet, avec son PDF, vers la seule adresse de test (choisie par le script). */
export async function envoyerTest(offre: OffreGestion): Promise<Fait | Refus> {
  const images: { cid: string; type: string; base64: string }[] = [
    { cid: "logo", type: "image/png", base64: (await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), LOGO_MAIL))).toString("base64") },
  ];
  const cids = new Map<string, string>();
  for (const produit of offre.produits) {
    if (!produit.photo) continue;
    try {
      const jpeg = await photoReduite(produit.photo, 1200, 74, true);
      cids.set(produit.id, `photo${images.length}`);
      images.push({ cid: `photo${images.length}`, type: "image/jpeg", base64: jpeg.toString("base64") });
    } catch {
      // Photo illisible : le mail part sans elle.
    }
  }
  const mail = mailOffre({
    ...offre,
    lien: `${adresseDuSite()}/gestion/apercu`,
    photo: (produit) => (cids.has(produit.id) ? `cid:${cids.get(produit.id)}` : null),
    logo: "cid:logo",
  });
  const pdf = { nom: PDF_OFFRE, base64: (await pdfOffre(offre)).toString("base64") };
  return stockage.envoyerMailTest({ ...mail, pdf, images });
}
