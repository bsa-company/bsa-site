import "server-only";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fichierGarde } from "./cache";
import { noterMails } from "./donnees";
import { nomDuBon, PDF_OFFRE, VERSION_PDF_OFFRE } from "./format";
import { mailCommande, type NatureMail } from "./mails/commande";
import { adresseDuSite } from "./mails/commun";
import { mailOffre } from "./mails/offre";
import { lireFiche } from "./fiches-techniques";
import { ajouterFiches } from "./pdf/assemblage";
import { pdfBon } from "./pdf/bon";
import { pdfFiches } from "./pdf/fiche";
import { photoReduite } from "./photos";
import { stockage, type Fait, type MailCommande, type Refus } from "./stockage";
import type { CommandeComplete, EtatMail, OffreGestion, ProduitOffre } from "./types";

/** Fabrique les PDF et les mails, puis les confie au script, qui choisit les destinataires et évite les doublons. */

/** Champs imprimés, toujours dans le même ordre : deux offres au contenu identique ont la même clé. */
const contenu = (p: ProduitOffre) => [
  p.id, p.nom, p.description, p.caracteristiques, p.conditionnement, p.prixPiece, p.piecesParCarton, p.minimum, p.tva, p.paiement,
  p.livraisonMin, p.livraisonMax, p.prixConseille, p.photo, p.supplements.map((s) => [s.photo, s.legende]), p.ficheTechnique,
];

/**
 * PDF de l'offre (bon de commande vierge, puis chaque produit suivi de sa fiche technique), gardé sous une clé tirée de son contenu exact : un prix changé donne
 * un autre PDF. Chaque mise en ligne du site le refait, et chaque VERSION_PDF_OFFRE. Un PDF où une photo ou une fiche technique
 * manque n'est pas gardé. `retirees` : rangs des produits dont la fiche technique ferait dépasser le poids d'une pièce jointe.
 */
export async function pieceJointe(offre: Pick<OffreGestion, "produits">): Promise<{ octets: Buffer; retirees: number[] }> {
  const version = process.env.VERCEL_GIT_COMMIT_SHA ?? "";
  const cle = createHash("sha256").update(JSON.stringify([VERSION_PDF_OFFRE, version, offre.produits.map(contenu)])).digest("hex");
  const garde = await fichierGarde(`pdf:${cle}`, async () => {
    let entier = true;
    const manque = () => {
      entier = false;
      return null;
    };
    const [base, fiches] = await Promise.all([
      pdfFiches(offre.produits, (id, cote, qualite) => photoReduite(id, cote, qualite, true).catch(manque)),
      Promise.all(offre.produits.map(({ ficheTechnique }) => (ficheTechnique ? lireFiche(ficheTechnique, true).catch(manque) : null))),
    ]);
    const { octets, retirees, illisibles } = await ajouterFiches(base, fiches);
    if (illisibles.length) manque();
    // Un seul fichier gardé : la liste des fiches retirées sur la première ligne, puis le PDF.
    return { octets: Buffer.concat([Buffer.from(`${JSON.stringify(retirees)}\n`), octets]), garder: entier };
  });
  const fin = garde.indexOf("\n");
  return { octets: garde.subarray(fin + 1), retirees: JSON.parse(garde.subarray(0, fin).toString()) as number[] };
}
export const pdfOffre = async (offre: Pick<OffreGestion, "produits">) => (await pieceJointe(offre)).octets;

const CIBLES: Record<NatureMail, MailCommande["cible"]> = { reception: "magasin", confirmation: "magasin", alerte: "bsa" };

/**
 * Envoie les mails d'une commande DÉJÀ enregistrée, sans la relire. Ne lève jamais d'erreur : un PDF ou un mail en panne
 * passe l'état à « Échec » dans le Sheet (« Renvoyer » dans /gestion), sans toucher à la commande. Le script n'envoie
 * jamais deux fois le même mail. null : il n'a pas répondu.
 */
export async function envoyerMails(
  commande: CommandeComplete,
  natures: NatureMail[],
  forcer = false,
): Promise<{ mailMagasin: EtatMail; mailBsa: EtatMail } | null> {
  const { numero } = commande;
  let etats: { mailMagasin: EtatMail; mailBsa: EtatMail } | null = null;
  try {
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
    const reponse = await stockage.envoyerMailsCommande({ numero, paiements: commande.lignes.map((l) => l.paiement).join("|"), mails, pdf, forcer });
    if (reponse.ok) etats = { mailMagasin: reponse.mailMagasin, mailBsa: reponse.mailBsa };
  } catch (erreur) {
    console.error(`[offres] mails de ${numero} : ${(erreur as Error)?.message}`);
  }
  await noterMails(commande, etats).catch(() => {});
  return etats;
}

/** Mail attendu par le magasin selon le statut (même règle que le script). */
export const natureMagasin = (commande: Pick<CommandeComplete, "statut">): NatureMail =>
  commande.statut === "Confirmée" || commande.statut === "Livrée" ? "confirmation" : "reception";

const LOGO_MAIL = "public/brand/bsa-company-mail.png";

/** Mail d'offre complet, avec son PDF, vers la seule adresse de test (choisie par le script). */
export async function envoyerTest(offre: OffreGestion): Promise<Fait | Refus> {
  const logo = await readFile(path.join(/* turbopackIgnore: true */ process.cwd(), LOGO_MAIL));
  // Une photo illisible : le mail part sans elle.
  const photos = await Promise.all(
    offre.produits.map(async ({ id, photo }) => ({ id, jpeg: photo ? await photoReduite(photo, 1200, 74, true).catch(() => null) : null })),
  );
  const lisibles = photos.flatMap(({ id, jpeg }) => (jpeg ? [{ id, jpeg }] : []));
  const cids = new Map(lisibles.map(({ id }, i) => [id, `photo${i + 1}`]));
  const images = [
    { cid: "logo", type: "image/png", base64: logo.toString("base64") },
    ...lisibles.map(({ id, jpeg }) => ({ cid: cids.get(id)!, type: "image/jpeg", base64: jpeg.toString("base64") })),
  ];
  const mail = mailOffre({
    ...offre,
    lien: `${adresseDuSite()}/gestion/apercu`,
    photo: (produit) => (cids.has(produit.id) ? `cid:${cids.get(produit.id)}` : null),
    fiche: (id) => `${adresseDuSite()}/api/offres/fiche-technique/${id}`,
    logo: "cid:logo",
  });
  const pdf = { nom: PDF_OFFRE, base64: (await pdfOffre(offre)).toString("base64") };
  return stockage.envoyerMailTest({ ...mail, pdf, images });
}
