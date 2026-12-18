/**
 * Réglages de la partie goodies (session 12, cahier des pages d'Isaac, § 0.2). Un seul fichier : ce qui change avec
 * les réponses de Raphaël (tableau « Informations à fournir ») ou le branchement de la plateforme se règle ici.
 *
 * PHASE 1 (en ligne depuis la session 12) : `PLATFORM_ON` faux (aucune variable BSA_* sur Vercel). Les formulaires
 * partent vers le script Google (onglet « Demandes Entreprises »), le catalogue est en mode secours (les 8 objets du
 * configurateur, pas de pages familles ni fiches). PHASE 2 : `BSA_API_URL` et `BSA_SITE_SECRET` posées sur Vercel →
 * plateforme BSA (demandes, logos, catalogue), le script Google ne sert plus que de secours.
 *
 * Aucune variable de ce fichier ne commence par NEXT_PUBLIC_ : le secret ne va jamais au navigateur.
 */

/** Phase 2 : la plateforme répond au site (lu côté serveur seulement). */
export const PLATFORM_ON = Boolean(process.env.BSA_API_URL && process.env.BSA_SITE_SECRET);

/** Page « Achats et conformité » publiée (points 8 et 9 de Raphaël). Faux : 404, absente du menu, du pied de page, du sitemap. */
export const ACHATS_PUBLISHED = false;

/** Adresse de l'espace client (`https://espace.bsa-company.com` quand elle répond). Vide : liens « Espace client » masqués. */
export const ESPACE_CLIENT_URL = "";

/**
 * Version de la mention de confidentialité affichée sous les formulaires et de la politique mise à jour (C5) :
 * date de mise en ligne, envoyée dans `privacyNotice` de chaque demande, affichée en bas de /confidentialite.
 */
export const PRIVACY_NOTICE_VERSION = "2026-12-18";

/** Nom de l'interlocuteur (point 12) : affiché nulle part tant qu'il est null ; les textes disent « votre interlocuteur ». */
export const INTERLOCUTEUR: string | null = null;

/** Auteur des guides (point 15) : null → « Par l'équipe BSA Company ». */
export const GUIDE_AUTHOR: { name: string; role: string } | null = null;

/** Références imposées par page d'occasion (D6). Vide : choix automatique par mots clés. */
export const OCCASION_REFS: Partial<Record<OccasionKey, string[]>> = {};

export type OccasionKey = "kits" | "seminaires" | "salons" | "finAnnee" | "affaires";

/** Date de mise en ligne de la partie goodies (sitemap, `lastmod`). */
export const GOODIES_ONLINE_DATE = "2026-12-18";

/**
 * Guides publiés (D10). Les chiffres des guides 1 et 2 sont relus sur la source officielle le jour de la publication :
 * un guide dont un chiffre ne peut pas être confirmé n'est pas publié (404, absent du menu, du pied de page, du sitemap).
 */
// Relecture du 18 décembre 2026 (session 12) :
// - guide 1 (URSSAF) NON publié : PMSS 2026 (4 005 €), seuil 2026 (200 €) et PMSS 2027 (4 075 €, arrêté du
//   18 novembre 2026, JORF du 28 novembre 2026) confirmés, mais « 204 € à partir du 1er janvier 2027 » n'apparaît sur
//   aucune page officielle (urssaf.fr n'affiche que « 200 € en 2026 »).
// - guide 2 (TVA) NON publié : le BOFiP (BOI-TVA-DED-30-30-50, https://bofip.impots.gouv.fr/bofip/1196-PGP.html/
//   identifiant=BOI-TVA-DED-30-30-50-20130326) renvoie à l'article 28-00 A de l'annexe IV sans donner de montant ;
//   impots.gouv.fr (« Comment déduire la TVA sur mes achats ? », modifiée le 14/10/2026) indique encore 65 € TTC ;
//   Légifrance refuse les accès automatisés. « 73 € TTC » n'a donc pas pu être confirmé.
// - guide 3 (BAT) publié : aucun chiffre.
// Pour publier un guide : relire ses chiffres sur la source officielle, mettre la date dans GUIDES_UPDATED, passer à true.
export const GUIDES_PUBLISHED: Record<"urssaf" | "tva" | "bat", boolean> = { urssaf: false, tva: false, bat: true };

/** Date « Mis à jour le » de chaque guide (date de la relecture des chiffres sur la source officielle). */
export const GUIDES_UPDATED: Record<"urssaf" | "tva" | "bat", string> = {
  urssaf: "2026-12-18",
  tva: "2026-12-18",
  bat: "2026-12-18",
};
