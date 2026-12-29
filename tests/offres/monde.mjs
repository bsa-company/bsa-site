// Banc d'essai de l'envoi : vrai Code.gs sur faux Google, faux Brevo, horloge avancée à la main. Aucun réseau.
import { mock } from "node:test";
import { creerBrevo, LISTE_MAGASINS } from "./faux-brevo.mjs";
import { creerHttps, creerMx } from "./faux-dns.mjs";
import { creerGoogle } from "./faux-google.mjs";

Object.assign(process.env, { OFFRES_STOCKAGE: "memoire", OFFRES_BREVO: "memoire", OFFRES_BREVO_TEST: "essai@demo-magasins.example", BREVO_LISTE_MAGASINS: String(LISTE_MAGASINS) });
for (const nom of ["OFFRES_MEMOIRE_URL", "VERCEL", "OFFRES_LATENCE_MS", "BREVO_API_KEY", "OFFRES_SCRIPT_URL", "OFFRES_SCRIPT_SECRET"]) delete process.env[nom];
export const { stockage } = await import("../../lib/offres/stockage.ts");
export const magasins = await import("../../lib/offres/envoi/magasins.ts");
export const envoi = await import("../../lib/offres/envoi/envoi.ts");
export const { empreinteOffre } = await import("../../lib/offres/envoi/campagne.ts");

const SECRET = "secret-de-test-assez-long-0123456789";
export const ouvrirVerrou = () => Object.assign(process.env, { VERCEL_ENV: "production", OFFRES_ENVOI_REEL: "oui", OFFRES_ENVOI_DEPUIS: "2027-01-04" });
export const fermerVerrou = () => ["VERCEL_ENV", "OFFRES_ENVOI_REEL", "OFFRES_ENVOI_DEPUIS"].forEach((nom) => delete process.env[nom]);
/** Heure de Paris en hiver. */
export const aller = (jour, heure = "07:10") => mock.timers.setTime(Date.parse(`${jour}T${heure}:00+01:00`));
export const figer = (jour, heure) => {
  mock.timers.reset();
  mock.timers.enable({ apis: ["Date"], now: Date.parse(`${jour}T${heure}:00+01:00`) });
};

/** Une « mort » coupe tout : plus aucune demande n'aboutit, ni à Google ni à Brevo, comme un serveur tué. */
/** `mx` et `https` : réponses du faux DNS et du faux dns.google par domaine, voir faux-dns.mjs. */
export function creerMonde({ contacts, mx = {}, https = {}, ...options }) {
  const dns = { reponses: mx, appels: [], https, appelsHttps: [] };
  globalThis.__offresMx = Promise.resolve(creerMx(dns.reponses, dns.appels));
  globalThis.__offresHttps = Promise.resolve(creerHttps(dns.https, dns.appelsHttps));
  const google = creerGoogle({ secret: SECRET });
  google.contexte.initialiser();
  const brevo = creerBrevo({ contacts, ...options });
  const mort = { a: Infinity, apres: false, n: 0, morte: false, journal: [] };
  const demander = (nom, faire) => {
    if (mort.morte) throw new Error("mort");
    mort.journal.push(nom);
    const fatal = ++mort.n === mort.a;
    if (fatal) mort.morte = true;
    if (fatal && !mort.apres) throw new Error("mort");
    const reponse = faire();
    if (fatal) throw new Error("mort");
    return reponse;
  };
  globalThis.__offresMemoire = Promise.resolve({ poster: (corps) => demander(corps.action, () => google.poster(corps)), etat: google.etat });
  globalThis.__offresBrevo = Promise.resolve({ appeler: async (methode, chemin, corps) => demander(`${methode} ${chemin.split("?")[0]}`, () => brevo.appeler(methode, chemin, corps)) });
  globalThis.__offresCache?.valeurs.clear();
  globalThis.__offresCache?.etiquettes.clear();
  const produit = {
    id: "p".repeat(19) + "1", nouveau: true, nom: "Lessive {{ contact.EMAIL }}", description: "", caracteristiques: "", conditionnement: "", prixPiece: 349,
    piecesParCarton: 48, minimum: 4, tva: 200, paiement: "À 30 jours", livraisonMin: 7, livraisonMax: 10, prixConseille: null, photo: "photo_de_test", supplements: [],
  };
  const monde = {
    google, brevo, mort, dns,
    lire: (onglet) => google.classeur.lire(onglet),
    ligne: (nom) => google.contexte.toutLire_(google.classeur, nom),
    /** Le serveur suivant repart à neuf : le bail du mort finit par expirer. */
    revivre() {
      Object.assign(mort, { a: Infinity, n: 0, morte: false, journal: [] });
      for (const nom of ["envoi", "synchro"]) delete google.etat.proprietes[`BAIL_${nom}`];
    },
    async synchroniser() {
      for (let i = 0; i < 200; i++) {
        const progres = await magasins.synchroniser(i === 0);
        if (!progres.ok) throw new Error(progres.erreur);
        if (progres.etat.phase === "finie") return progres.etat;
      }
      throw new Error("synchronisation sans fin");
    },
    async preparerOffre(plus = {}) {
      const { ok } = google.appeler("enregistrerProduit", { donnees: { ...produit, ...plus } });
      if (!ok) throw new Error("produit");
      const { offre } = google.appeler("creerOffre");
      const empreinte = empreinteOffre(offre);
      google.appeler("noterTest", { idOffre: offre.id, empreinte });
      return { offre, empreinte };
    },
    regler: (groupes) => google.appeler("ecrireReglage", { cle: "groupes", valeur: JSON.stringify(groupes) }),
    envoi: async () => (await stockage.lireEnvois())[0],
  };
  return monde;
}
export const CHOIX = { delai: 7, exclureDecembre: true, maximum: null, parJour: 500 };
