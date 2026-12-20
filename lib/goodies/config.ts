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
export const PRIVACY_NOTICE_VERSION = "2026-12-20";

/** Nom de l'interlocuteur (point 12) : affiché nulle part tant qu'il est null ; les textes disent « votre interlocuteur ». */
export const INTERLOCUTEUR: string | null = null;

/** Auteur des guides (point 15) : null → « Par l'équipe BSA Company ». */
export const GUIDE_AUTHOR: { name: string; role: string } | null = null;

/** Références imposées par page d'occasion (D6). Vide : choix automatique par mots clés. */
export const OCCASION_REFS: Partial<Record<OccasionKey, string[]>> = {};

export type OccasionKey = "kits" | "seminaires" | "salons" | "finAnnee" | "affaires";

/** Date de mise en ligne de la partie goodies (sitemap, `lastmod`). */
export const GOODIES_ONLINE_DATE = "2026-12-20";

/**
 * Guides publiés (D10). Les chiffres des guides 1 et 2 sont relus sur la source officielle le jour de la publication :
 * un guide dont un chiffre ne peut pas être confirmé n'est pas publié (404, absent du menu, du pied de page, du sitemap).
 */
// Session 12 : les 3 guides sont publiés avec les chiffres exacts du cahier d'Isaac, qui les vérifie lui-même (décision
// du 18 décembre 2026, qui remplace la règle « ne pas publier un guide dont un chiffre n'est pas confirmé »). Écarts
// relevés le jour même et signalés à Isaac, sans rien changer sur le site : « 204 € à partir du 1er janvier 2027 »
// n'était encore publié sur aucune page officielle (urssaf.fr : « 200 € en 2026 » ; PMSS 2027 de 4 075 € fixé par
// l'arrêté du 18 novembre 2026) ; la page impots.gouv.fr « Comment déduire la TVA sur mes achats ? » indiquait 65 € TTC
// au lieu de 73 €. Page du BOFiP citée par le guide 2 : BOI-TVA-DED-30-30-50.
export const GUIDES_PUBLISHED: Record<"urssaf" | "tva" | "bat", boolean> = { urssaf: true, tva: true, bat: true };

/** Date « Mis à jour le » de chaque guide : date de mise en ligne (à ajuster le jour de la mise en ligne). */
export const GUIDES_UPDATED: Record<"urssaf" | "tva" | "bat", string> = {
  urssaf: "2026-12-20",
  tva: "2026-12-20",
  bat: "2026-12-20",
};

/**
 * Documents fournisseur confirmés par Raphaël (point 8), avec leur date (AAAA-MM-JJ) : page « Achats et conformité ».
 * Libellés possibles (cahier des pages, D7) : Extrait Kbis, Attestation de vigilance URSSAF, Attestation de régularité
 * fiscale, Attestation d'assurance responsabilité civile professionnelle, RIB, Conditions générales de vente.
 */
export const ACHATS_DOCUMENTS: { fr: string; en: string; date: string }[] = [];

/** Phrases sur le mode et le délai de paiement données par Raphaël (point 9), FR et EN. Vide en attendant. */
export const ACHATS_PAIEMENT: { fr: string; en: string }[] = [];
