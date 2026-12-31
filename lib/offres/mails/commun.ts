import { company, site, siteUrl } from "@/lib/site";
import { NUIT } from "../couleurs";

/** Texte saisi (produit, magasin) → HTML inerte, y compris dans un attribut. */
export const echapper = (texte: string) =>
  texte.replace(/[&<>"']/g, (signe) => `&#${signe.charCodeAt(0)};`).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
/** Retours à la ligne gardés. */
export const echapperLignes = (texte: string) => echapper(texte).replace(/\r?\n/g, "<br>");
/** Objet d'un mail : une seule ligne. */
export const enObjet = (texte: string) => texte.replace(/[\s\u0000-\u001f]+/g, (vide) => (vide === "\u00a0" ? vide : " ")).trim().slice(0, 200);

/** Adresse du site dans les mails : jamais lue dans la requête (un en-tête Host se falsifie). */
export function adresseDuSite(): string {
  if (process.env.NODE_ENV !== "production") return `http://localhost:${process.env.PORT ?? 3000}`;
  return process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : siteUrl;
}

export const SIGNATAIRE = company.director;
export const EMAIL = "raphael@bsa-company.com";
export const ADRESSE = `${company.street}, ${company.postalCode} ${company.city}`;
export const TELEPHONE = { affiche: site.phone.display.replaceAll(" ", "\u00a0"), href: site.phone.href };
export const POLICE = "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;";

export type Mail = { objet: string; html: string; texte: string };

/** Vrai bouton, y compris dans Outlook (VML). */
export function bouton(texte: string, href: string, largeur: number): string {
  const lien = echapper(href);
  return `<!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${lien}" style="height:52px;v-text-anchor:middle;width:${largeur}px;" arcsize="19%" stroke="f" fillcolor="#0a0a0a"><w:anchorlock/><center style="color:#ffffff;font-family:Arial,sans-serif;font-size:16px;font-weight:bold;">${texte}</center></v:roundrect><![endif]--><!--[if !mso]><!--><a class="bouton" href="${lien}" target="_blank" style="${POLICE}display:inline-block;box-sizing:border-box;width:100%;max-width:${largeur}px;padding:16px 12px;border-radius:10px;background-color:#0a0a0a;color:#ffffff;font-size:16px;line-height:20px;font-weight:600;text-align:center;text-decoration:none;">${texte}</a><!--<![endif]-->`;
}

/** Page du mail : tableau d'une colonne de 600 px, lisible en mode sombre (couleurs explicites partout). */
export function gabarit(titre: string, contenu: string): string {
  return `<!DOCTYPE html>
<html lang="fr" xmlns="http://www.w3.org/1999/xhtml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<meta name="format-detection" content="telephone=no,date=no,address=no,email=no">
<title>${echapper(titre)}</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
body{margin:0;padding:0;-webkit-text-size-adjust:100%}
img{border:0;outline:none}
@media (prefers-color-scheme:dark){
.fond{background-color:#161616!important}
.texte,.texte a{color:#ffffff!important}
.gris,.gris a{color:#d4d4d4!important}
.nuit,.nuit a{color:#ffffff!important}
.trait{background-color:#ffffff!important}
.prix{color:#ff7a7d!important}
.filet{border-color:#525252!important}
.bouton{background-color:#ffffff!important;color:#0a0a0a!important}
}
</style>
</head>
<body class="fond" style="margin:0;padding:0;background-color:#ffffff;">
<table role="presentation" class="fond" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#ffffff;"><tr><td align="center" style="padding:24px 16px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;margin:0 auto;text-align:left;">
${contenu}
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body>
</html>`;
}

const texteStyle = (taille: number, interligne: number, plus = "") =>
  `${POLICE}margin:0;color:#0a0a0a;font-size:${taille}px;line-height:${interligne}px;word-break:break-word;overflow-wrap:anywhere;${plus}`;
/** Paragraphe dans sa rangée. `html` est déjà échappé. */
export const rangee = (html: string, { haut = 0, classe = "texte", taille = 16, interligne = 25, plus = "" } = {}) =>
  `<tr><td class="${classe}" style="padding-top:${haut}px;${texteStyle(taille, interligne, plus)}">${html}</td></tr>`;

/** Logo des mails, à l'adresse officielle : fond blanc opaque, lisible aussi en mode sombre. */
export const LOGO_MAIL = `${siteUrl}/brand/bsa-company-mail.png`;
const SITE = { affiche: "www.bsa-company.com", href: "https://www.bsa-company.com" };

/** Signature : logo, trait vertical, coordonnées. Tableaux et styles en ligne (Outlook) ; deux colonnes aussi sur téléphone. */
export function signature(logo: string): string {
  const vide = "padding:0;font-size:0;line-height:0;";
  const ligne = (html: string, classe: string, taille: number, interligne: number, plus: string, haut = 0) =>
    `<tr><td class="${classe}" style="${POLICE}padding:${haut}px 0 0;font-size:${taille}px;line-height:${interligne}px;${plus}">${html}</td></tr>`;
  const lien = (texte: string, href: string, style: string) => `<a href="${href}" style="${style}">${texte}</a>`;
  const noir = "color:#0a0a0a;text-decoration:none;";
  const bleu = `color:${NUIT};font-weight:700;`;
  const table = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';
  return `<tr><td style="padding-top:32px;"><table ${table} width="100%"><tr><td class="filet" height="1" style="${vide}border-top:1px solid #e5e5e5;">&nbsp;</td></tr></table></td></tr>
<tr><td style="padding-top:24px;"><table ${table}><tr>
<td width="96" valign="top" style="padding:0;width:96px;"><img src="${echapper(logo)}" width="96" height="56" alt="BSA Company" style="display:block;width:96px;height:56px;"></td>
<td width="16" style="${vide}width:16px;">&nbsp;</td><td class="trait" width="2" bgcolor="${NUIT}" style="${vide}width:2px;background-color:${NUIT};">&nbsp;</td><td width="16" style="${vide}width:16px;">&nbsp;</td>
<td valign="top" style="padding:0;"><table ${table}>${[
    ligne(SIGNATAIRE, "nuit", 18, 24, bleu),
    ligne("BSA Company", "texte", 14, 20, "color:#0a0a0a;font-weight:600;"),
    ligne(lien(TELEPHONE.affiche, TELEPHONE.href, noir), "texte", 14, 22, noir, 8),
    ligne(lien(EMAIL, `mailto:${EMAIL}`, noir), "texte", 14, 22, noir),
    ligne(ADRESSE, "gris", 13, 20, "color:#525252;"),
    ligne(lien(SITE.affiche, SITE.href, `${bleu}text-decoration:underline;`), "nuit", 15, 22, bleu, 8),
  ].join("")}</table></td>
</tr></table></td></tr>`;
}
export const signatureTexte = `${SIGNATAIRE}\nBSA Company\n${TELEPHONE.affiche}\n${EMAIL}\n${ADRESSE}\n${SITE.affiche}`;
