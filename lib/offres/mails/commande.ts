import { calculerTotaux, montantLigne } from "../calcul";
import { euros, jour, libellePaiement, lienTel, livraisonFranco, numerosDe, paiementChoisi, phraseLivraison, pluriel, pourcentage, siretLisible } from "../format";
import type { CommandeComplete } from "../types";
import { adresseDuSite, bouton, echapper, echapperLignes, EMAIL, enObjet, gabarit, LOGO_MAIL, POLICE, rangee, signature, signatureTexte, TELEPHONE, type Mail } from "./commun";

export type NatureMail = "reception" | "alerte" | "confirmation";

const cellule = `${POLICE}padding:10px 0;border-bottom:1px solid #e5e5e5;vertical-align:top;`;
function recapitulatif(commande: CommandeComplete): { html: string; texte: string } {
  const totaux = calculerTotaux(commande.lignes);
  const sommes: [string, string][] = [
    ["Total HT", euros(totaux.ht)],
    ...totaux.tva.map((part): [string, string] => [`TVA ${pourcentage(part.taux)}`, euros(part.montant)]),
    ["Total TTC", euros(totaux.ttc)],
  ];
  // Un seul mode par commande ; les commandes d'avant le paiement au choix peuvent en mêler plusieurs.
  const plusieurs = totaux.paiements.length > 1;
  const paiements = totaux.paiements.map((part) =>
    plusieurs ? `${libellePaiement(part.mode)}\u00a0: ${euros(part.ttc)} TTC` : paiementChoisi(part.mode),
  );
  const ligneHtml = (gauche: string, droite: string, gras = false) =>
    `<tr><td class="texte filet" style="${cellule}color:#0a0a0a;${gras ? "font-weight:700;" : ""}">${gauche}</td><td class="texte filet" align="right" style="${cellule}padding-left:12px;white-space:nowrap;color:#0a0a0a;${gras ? "font-weight:700;" : ""}">${droite}</td></tr>`;
  return {
    html:
      rangee(
        `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="font-size:15px;line-height:22px;">${[
          ...commande.lignes.map((ligne) =>
            ligneHtml(`${echapper(ligne.nom)}<br><span class="gris" style="color:#525252;">${pluriel(ligne.cartons, "carton")} de ${pluriel(ligne.piecesParCarton, "pièce")}<br>${livraisonFranco(ligne)}</span>`, `${euros(montantLigne(ligne))} HT`),
          ),
          ...sommes.map(([intitule, montant]) => ligneHtml(intitule, montant, intitule === "Total TTC")),
        ].join("")}</table>`,
        { haut: 16 },
      ) + rangee(plusieurs ? paiements.join("<br>") : `<strong>${paiements[0]}</strong>`, { haut: 16, taille: plusieurs ? 15 : 18, interligne: plusieurs ? 23 : 26 }),
    texte: [
      ...commande.lignes.map((ligne) => `- ${ligne.nom} : ${pluriel(ligne.cartons, "carton")}, ${euros(montantLigne(ligne))} HT. ${livraisonFranco(ligne)}`),
      ...sommes.map(([intitule, montant]) => `${intitule} : ${montant}`),
      ...paiements,
    ].join("\n"),
  };
}

/** Mails d'une commande. Le destinataire est choisi par le script, jamais ici. */
export function mailCommande(commande: CommandeComplete, nature: NatureMail): Mail {
  const { numero, coordonnees } = commande;
  const aSigner = commande.type === "Bon à signer";
  const recap = recapitulatif(commande);
  const assembler = (objet: string, avant: string[], apres: string[], extra = { html: "", texte: "" }): Mail => ({
    objet: enObjet(objet),
    html: gabarit(
      objet,
      avant.map((texte, i) => rangee(echapperLignes(texte), { haut: i ? 14 : 0 })).join("") +
        extra.html + recap.html +
        apres.map((texte) => rangee(echapperLignes(texte), { haut: 18 })).join("") +
        (nature === "alerte" ? "" : signature(LOGO_MAIL)),
    ),
    texte: [...avant, extra.texte, recap.texte, ...apres, nature === "alerte" ? "" : signatureTexte].filter(Boolean).join("\n\n"),
  });

  if (nature === "alerte") {
    const total = euros(commande.totalHt);
    const lien = `${adresseDuSite()}/gestion/commandes/${numero}`;
    const facturation = coordonnees.facturationAdresse
      ? `${coordonnees.facturationAdresse}, ${coordonnees.facturationCodePostal} ${coordonnees.facturationVille}`
      : "";
    const numeros = numerosDe(coordonnees);
    const fiche: [string, string][] = [
      ["Magasin", coordonnees.magasin], ["Société", coordonnees.societe], ["SIRET", siretLisible(coordonnees.siret)], ["Contact", coordonnees.contact],
      ...numeros.map(({ intitule, numero }): [string, string] => [intitule, numero]), ["E-mail", coordonnees.email], ["Livraison", `${coordonnees.adresse}, ${coordonnees.codePostal} ${coordonnees.ville}`],
      ["Facturation", facturation], ["Observations", coordonnees.observations],
    ];
    const remplies = fiche.filter(([, valeur]) => valeur);
    const enHtml = (intitule: string, valeur: string) =>
      numeros.some((n) => n.intitule === intitule) ? `<a href="${lienTel(valeur)}" style="color:#0a0a0a;">${echapper(valeur)}</a>` : echapperLignes(valeur);
    return assembler(
      aSigner ? `Bon à signer téléchargé : ${coordonnees.magasin}, ${total} HT` : `Nouvelle commande : ${coordonnees.magasin}, ${total} HT`,
      [aSigner ? `Bon à signer ${numero}, demandé le ${jour(commande.date)}. La commande sera validée à la réception du bon signé.` : `Commande ferme ${numero}, passée en ligne le ${jour(commande.date)}.`],
      ["Le bon de commande est en pièce jointe. Répondre à ce mail écrit au magasin."],
      {
        html:
          `<tr><td align="left" style="padding-top:18px;">${bouton("Ouvrir la commande", lien, 260)}</td></tr>` +
          rangee(remplies.map(([intitule, valeur]) => `<strong>${intitule}</strong>&nbsp;: ${enHtml(intitule, valeur)}`).join("<br>"), { haut: 20, taille: 15, interligne: 24 }),
        texte: `Ouvrir la commande : ${lien}\n\n${remplies.map(([intitule, valeur]) => `${intitule} : ${valeur}`).join("\n")}`,
      },
    );
  }
  if (nature === "confirmation") {
    return assembler(
      `Votre commande est confirmée : ${numero}`,
      ["Bonjour,", `Votre commande est confirmée. Elle porte le numéro ${numero}.`, phraseLivraison(commande.lignes)],
      [`Une question ? Répondez à ce mail ou appelez le ${TELEPHONE.affiche}.`.replace(" ?", "\u00a0?")],
    );
  }
  return aSigner
    ? assembler(
        `Votre bon de commande ${numero} à signer`,
        ["Bonjour,", `Voici votre bon de commande ${numero}, en pièce jointe.`, `Signez-le et renvoyez-le à ${EMAIL}. La commande sera validée à sa réception.`],
        [phraseLivraison(commande.lignes)],
      )
    : assembler(
        `Votre commande ${numero} est bien reçue`,
        ["Bonjour,", `Votre commande ${numero} est bien reçue. Le bon de commande est en pièce jointe.`],
        ["Nous vous confirmons la livraison rapidement."],
      );
}
