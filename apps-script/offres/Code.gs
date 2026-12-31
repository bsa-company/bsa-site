/**
 * BSA Company — machine à offres → Google Sheet « Offres magasins BSA » (compte contact@).
 *
 * Projet Apps Script DISTINCT de celui des formulaires (apps-script/Code.gs). Publié en « application web »
 * (Exécuter en tant que : moi / Accès : tout le monde). Seul le serveur du site l'appelle, en POST JSON :
 *   { secret, action, … } → { ok: true, … } ou { ok: false, erreur: "…" }
 * Actions des magasins : lireOffre, creerCommande, lirePhoto, lireFicheTechnique. Actions de l'espace /gestion et mails : voir ACTIONS, en bas
 * de doPost. À lancer à la main : initialiser (sans risque), creerDemo, supprimerDemo.
 * Mise à jour : coller et enregistrer, lancer initialiser (qui crée les nouvelles colonnes), PUIS déployer une « Nouvelle version ».
 *
 * AUCUN SECRET, AUCUN VRAI PRIX, AUCUN MAGASIN DANS CE FICHIER : il est versionné dans un dépôt PUBLIC.
 * Propriétés du script : SECRET (obligatoire, même valeur que OFFRES_SCRIPT_SECRET sur le site) ;
 * DESTINATAIRE_COMMANDES (alertes de commande) et DESTINATAIRE_TEST (mails de test et TOUS les mails des données DEMO) ;
 * SHEET_ID et FOLDER_ID (remplies par initialiser).
 *
 * Règles : montants en centimes entiers ; TVA écrite 20, 10 ou 5,5 ; ne pas déplacer ni renommer les colonnes (le
 * script s'arrête plutôt que de lire un prix dans la mauvaise colonne). Tests : npm run test:offres.
 *
 * Vitesse : chaque aller-retour avec Sheets coûte environ 0,1 s. Le classeur et les en-têtes sont lus une fois par requête,
 * les onglets par plages entières, les lectures avant les écritures ; le journal s'écrit après la libération du verrou.
 */

var NOM_CLASSEUR = "Offres magasins BSA";
var NOM_DOSSIER_PHOTOS = "Photos offres BSA";
var ADRESSES_TEST = ["http://localhost:3000", "https://www.bsa-company.com"];
var FUSEAU = "Europe/Paris";
var CARTONS_MAX = 999;
var LONGUEUR_MAX_CELLULE = 5000;
/** Photo ou fiche technique : la réponse du site est limitée à 4,5 Mo. */
var PHOTO_MAX_OCTETS = 4 * 1024 * 1024;
var TYPES_PHOTO = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
var TAUX_TVA = [200, 100, 55]; // en millièmes
var MODES_PAIEMENT = ["À la commande", "À la livraison", "À 30 jours", "À 45 jours", "À 60 jours"];
var PAIEMENT_PAR_DEFAUT = "À 30 jours";
/** Délai de livraison d'un produit, en jours. Case vide : 7 à 10. */
var LIVRAISON_MIN = 7;
var LIVRAISON_MAX = 10;
var LIVRAISON_LIMITE = 120;
/** Les vrais codes sont en minuscules : ce préfixe ne désigne que les données de démonstration. */
var PREFIXE_DEMO = "DEMO";
var STATUTS_OFFRE = ["Brouillon", "Ouverte", "Fermée"];
var TYPES_COMMANDE = ["En ligne", "Bon à signer"];
/** Changements de statut permis pour une commande. */
var SUITES_COMMANDE = {
  "En attente de signature": ["Confirmée", "Annulée"],
  "À confirmer": ["Confirmée", "Annulée"],
  "Confirmée": ["Livrée", "Annulée"],
  "Livrée": [],
  "Annulée": [],
};
var A_TRAITER = ["À confirmer", "En attente de signature"];
var SUITES_OFFRE = { "Brouillon": ["Ouverte"], "Ouverte": ["Fermée"], "Fermée": ["Ouverte"] };
/** Commandes montrées dans /gestion : les plus récentes. */
var COMMANDES_LUES_MAX = 1000;
/** Commandes les plus récentes envoyées avec leur détail, et lignes lues pour elles. */
var COMPLETES_MAX = 50;
var LIGNES_LUES_MAX = 2000;
var EXPEDITEUR = "Raphael Ayache - BSA Company";
var REPONSE = "raphael@bsa-company.com"; // adresse publique, déjà affichée sur la page des offres
/** Connexion à /gestion : 8 essais ratés en 15 minutes par adresse. */
var ESSAIS_MAX = 8;
var ESSAIS_DUREE_S = 15 * 60;
var ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // 32 signes, sans l, o, 0, 1

/**
 * Les nouvelles colonnes s'ajoutent TOUJOURS à la fin d'un onglet (initialiser les crée sur un Sheet existant).
 * Onglets : colonnes [clé, en-tête, type]. Types : t = texte, j = texte JSON long, n = nombre entier, v = TVA, d = date.
 */
var ONGLETS = {
  "Produits": [
    ["id", "ID", "t"],
    ["nom", "Nom", "t"],
    ["description", "Description", "t"],
    ["caracteristiques", "Caractéristiques", "t"],
    ["conditionnement", "Conditionnement", "t"],
    ["prixPiece", "Prix HT pièce (centimes)", "n"],
    ["piecesParCarton", "Pièces par carton", "n"],
    ["minimum", "Minimum cartons", "n"],
    ["tva", "TVA", "v"],
    ["paiement", "Paiement", "t"],
    ["prixConseille", "Prix conseillé TTC (centimes)", "n"],
    ["photo", "ID photo Drive", "t"],
    ["selectionne", "Sélectionné", "t"],
    ["archive", "Archivé", "t"],
    ["creeLe", "Créé le", "d"],
    ["modifieLe", "Modifié le", "d"],
    ["photo2", "Photo 2", "t"],
    ["legende2", "Légende 2", "t"],
    ["photo3", "Photo 3", "t"],
    ["legende3", "Légende 3", "t"],
    ["livraisonMin", "Livraison min (jours)", "n"],
    ["livraisonMax", "Livraison max (jours)", "n"],
    ["ficheTechnique", "ID fiche technique", "t"],
  ],
  "Offres": [
    ["id", "ID", "t"],
    ["titre", "Titre", "t"],
    ["statut", "Statut", "t"],
    ["creeLe", "Créée le", "d"],
    ["objet", "Objet du mail", "t"],
    ["introduction", "Introduction", "t"],
    ["testEmpreinte", "Version testée", "t"],
    ["testLe", "Mail de test envoyé le", "d"],
  ],
  "Produits des offres": [
    ["idOffre", "ID offre", "t"],
    ["ordre", "Ordre", "n"],
    ["id", "ID produit", "t"],
    ["nom", "Nom", "t"],
    ["description", "Description", "t"],
    ["caracteristiques", "Caractéristiques", "t"],
    ["conditionnement", "Conditionnement", "t"],
    ["prixPiece", "Prix HT pièce (centimes)", "n"],
    ["piecesParCarton", "Pièces par carton", "n"],
    ["minimum", "Minimum cartons", "n"],
    ["tva", "TVA", "v"],
    ["paiement", "Paiement", "t"],
    ["prixConseille", "Prix conseillé TTC (centimes)", "n"],
    ["photo", "ID photo Drive", "t"],
    ["photo2", "Photo 2", "t"],
    ["legende2", "Légende 2", "t"],
    ["photo3", "Photo 3", "t"],
    ["legende3", "Légende 3", "t"],
    ["livraisonMin", "Livraison min (jours)", "n"],
    ["livraisonMax", "Livraison max (jours)", "n"],
    ["ficheTechnique", "ID fiche technique", "t"],
  ],
  "Magasins": [
    ["code", "Code", "t"],
    ["enseigne", "Enseigne", "t"],
    ["magasin", "Magasin", "t"],
    ["societe", "Société", "t"],
    ["siret", "SIRET", "t"],
    ["contact", "Contact", "t"],
    ["telephone", "Téléphone", "t"],
    ["email", "E-mail", "t"],
    ["adresse", "Adresse de livraison", "t"],
    ["codePostal", "Code postal", "t"],
    ["ville", "Ville", "t"],
    ["idBrevo", "ID Brevo", "t"],
    ["statut", "Statut", "t"],
    ["jourEnvoi", "Jour d'envoi", "t"],
    ["etat", "État Brevo", "t"],
    ["codeBrevo", "Code dans Brevo", "t"],
    ["synchro", "N° de synchronisation", "t"],
    ["dernierEnvoi", "Dernier mail", "d"],
    ["emailCommande", "E-mail de commande", "t"],
    ["coordonneesLe", "Coordonnées saisies le", "d"],
    ["portable", "Téléphone portable", "t"],
  ],
  "Commandes": [
    ["numero", "N°", "t"],
    ["date", "Date et heure", "d"],
    ["idOffre", "ID offre", "t"],
    ["codeMagasin", "Code magasin", "t"],
    ["magasin", "Magasin", "t"],
    ["societe", "Société", "t"],
    ["siret", "SIRET", "t"],
    ["contact", "Contact", "t"],
    ["telephone", "Téléphone", "t"],
    ["email", "E-mail", "t"],
    ["adresse", "Adresse de livraison", "t"],
    ["codePostal", "Code postal", "t"],
    ["ville", "Ville", "t"],
    ["facturationAdresse", "Adresse de facturation (si différente)", "t"],
    ["facturationCodePostal", "Code postal de facturation", "t"],
    ["facturationVille", "Ville de facturation", "t"],
    ["cartons", "Total cartons", "n"],
    ["totalHt", "Total HT (centimes)", "n"],
    ["totalTva", "Total TVA (centimes)", "n"],
    ["totalTtc", "Total TTC (centimes)", "n"],
    ["statut", "Statut", "t"],
    ["observations", "Observations", "t"],
    ["cle", "Clé anti-doublon", "t"],
    ["type", "Type", "t"],
    ["mailMagasin", "Mail magasin", "t"],
    ["mailBsa", "Mail BSA", "t"],
    ["confirmeeLe", "Confirmée le", "d"],
    ["enseigne", "Enseigne", "t"],
    ["portable", "Téléphone portable", "t"],
  ],
  "Lignes": [
    ["numero", "N° commande", "t"],
    ["id", "ID produit", "t"],
    ["nom", "Nom", "t"],
    ["piecesParCarton", "Pièces par carton", "n"],
    ["prixPiece", "Prix HT pièce (centimes)", "n"],
    ["tva", "TVA", "v"],
    ["paiement", "Paiement", "t"],
    ["cartons", "Cartons", "n"],
    ["montantHt", "Montant HT (centimes)", "n"],
    ["livraisonMin", "Livraison min (jours)", "n"],
    ["livraisonMax", "Livraison max (jours)", "n"],
  ],
  "Journal": [
    ["date", "Date", "d"],
    ["action", "Action", "t"],
    ["detail", "Détail", "t"],
  ],
  "Réglages": [
    ["cle", "Réglage", "t"],
    ["valeur", "Valeur", "j"],
  ],
  "Envois": [
    ["idOffre", "ID offre", "t"],
    ["mode", "Mode", "t"],
    ["statut", "Statut", "t"],
    ["creeLe", "Créé le", "d"],
    ["premierJour", "Premier jour", "t"],
    ["parJour", "Mails par jour", "n"],
    ["total", "Destinataires", "n"],
    ["objet", "Objet du mail", "t"],
    ["reglages", "Réglages", "j"],
    ["raison", "Raison de l'arrêt", "t"],
    ["changeLe", "Dernier changement", "d"],
  ],
  "Destinataires": [
    ["idOffre", "ID offre", "t"],
    ["ordre", "Ordre", "n"],
    ["code", "Code magasin", "t"],
    ["email", "E-mail", "t"],
    ["idBrevo", "ID Brevo", "t"],
    ["enseigne", "Enseigne", "t"],
    ["groupe", "Groupe sensible", "t"],
    ["lot", "Lot", "n"],
    ["etat", "État", "t"],
  ],
  "Lots": [
    ["idOffre", "ID offre", "t"],
    ["lot", "Lot", "n"],
    ["jour", "Jour", "t"],
    ["etape", "Étape", "t"],
    ["prevus", "Magasins prévus", "n"],
    ["liste", "ID liste Brevo", "t"],
    ["campagne", "ID campagne Brevo", "t"],
    ["heure", "Heure de départ", "t"],
    ["enseignes", "Magasins par enseigne", "j"],
    ["controle", "Contrôle", "t"],
    ["detail", "Détail", "t"],
    ["statsLe", "Résultats lus le", "d"],
    ["envoyes", "Envoyés", "n"],
    ["arrives", "Arrivés", "n"],
    ["rejets", "Rejets définitifs", "n"],
    ["plaintes", "Plaintes", "n"],
    ["desinscrits", "Désinscriptions", "n"],
    ["clics", "Clics", "n"],
  ],
};
/**
 * Dernières colonnes ajoutées : leur en-tête peut manquer, à condition que la colonne existe. Dans un onglet sans colonne
 * libre, la lire échoue : initialiser() se lance donc AVANT le déploiement.
 */
var COLONNES_RECENTES = ["livraisonMin", "livraisonMax", "ficheTechnique", "portable"];
var FORMATS = { t: "@", j: "@", n: "0", v: "0.0", d: "dd/mm/yyyy hh:mm" };
/** Une cellule contient 50 000 caractères au plus. */
var LONGUEUR_MAX_JSON = 45000;

/** Coordonnées saisies par le magasin → longueur maximale. */
var COORDONNEES = {
  magasin: 160, societe: 160, siret: 20, contact: 120, portable: 40, telephone: 40, email: 254, adresse: 300, codePostal: 10,
  ville: 120, facturationAdresse: 300, facturationCodePostal: 10, facturationVille: 120, observations: 500,
};
/** Ce que voit un magasin dans son formulaire. */
var CHAMPS_MAGASIN = ["enseigne", "magasin", "societe", "siret", "contact", "portable", "telephone", "email", "adresse", "codePostal", "ville"];
/** Repris d'une commande dans la ligne du magasin (l'e-mail va dans « E-mail de commande »). */
var CHAMPS_RETENUS = ["magasin", "societe", "siret", "contact", "portable", "telephone", "adresse", "codePostal", "ville"];
/** Le portable ou le téléphone du magasin, au moins : le site d'avant n'envoie que le second. */
var COORDONNEES_FACULTATIVES = ["portable", "telephone", "facturationAdresse", "facturationCodePostal", "facturationVille", "observations"];

/* ==========================================================================
   Fonctions pures
   ========================================================================== */

/** Comparaison du secret en temps constant. Refus si aucun secret n'est configuré. */
function secretValide_(recu, attendu) {
  if (typeof recu !== "string" || typeof attendu !== "string" || attendu.length < 16) return false;
  if (recu.length !== attendu.length) return false;
  var difference = 0;
  for (var i = 0; i < attendu.length; i++) difference |= recu.charCodeAt(i) ^ attendu.charCodeAt(i);
  return difference === 0;
}

/** Texte d'une cellule : une saisie qui commence par =, +, -, @ reçoit une apostrophe (jamais une formule). */
function ecrireTexte_(valeur) {
  var texte = (valeur === null || valeur === undefined ? "" : String(valeur)).slice(0, LONGUEUR_MAX_CELLULE);
  return /^[=+\-@\t\r]/.test(texte) ? "'" + texte : texte;
}

/** Texte lu dans une cellule, sans l'apostrophe de protection. */
function lireTexte_(valeur) {
  return (valeur === null || valeur === undefined ? "" : String(valeur)).replace(/^'(?=[=+\-@\t\r])/, "").trim();
}

/** Entier lu dans une cellule, ou null (case vide, texte, décimale). */
function lireEntier_(valeur) {
  if (valeur === "" || valeur === null || valeur === undefined) return null;
  var nombre = typeof valeur === "number" ? valeur : Number(String(valeur).replace(/[\s\u00a0\u202f]/g, ""));
  return isFinite(nombre) && Math.floor(nombre) === nombre ? nombre : null;
}

/** Jours lus dans une cellule : `defaut` pour une case vide, null si la case est illisible. */
function lireJours_(valeur, defaut) {
  return lireTexte_(valeur) === "" ? defaut : lireEntier_(valeur);
}

/** TVA en millièmes : accepte 5.5, « 5,5 », « 5,5 % » et une cellule au format pourcentage (0.055). null si inconnue. */
function lireTva_(valeur) {
  var nombre = typeof valeur === "number" ? valeur : parseFloat(String(valeur).replace(",", "."));
  var millimes = Math.round(nombre * (nombre > 0 && nombre < 1 ? 1000 : 10));
  return TAUX_TVA.indexOf(millimes) >= 0 ? millimes : null;
}

function montantTva_(base, taux) {
  return Math.floor((base * taux + 500) / 1000);
}

/** Totaux d'une commande, en centimes entiers (mêmes règles que lib/offres/calcul.ts). */
function calculerTotaux_(lignes) {
  var totaux = { cartons: 0, ht: 0, tva: 0, ttc: 0 };
  var bases = {};
  lignes.forEach(function (ligne) {
    var montant = ligne.prixPiece * ligne.piecesParCarton * ligne.cartons;
    totaux.cartons += ligne.cartons;
    totaux.ht += montant;
    bases[ligne.tva] = (bases[ligne.tva] || 0) + montant;
  });
  TAUX_TVA.forEach(function (taux) {
    totaux.tva += montantTva_(bases[taux] || 0, taux);
  });
  totaux.ttc = totaux.ht + totaux.tva;
  return totaux;
}

/** Produit figé lisible par le site, ou null si une case obligatoire est inutilisable (jamais de prix deviné). */
function produitValide_(ligne) {
  var produit = {
    id: lireTexte_(ligne.id),
    nom: lireTexte_(ligne.nom),
    description: lireTexte_(ligne.description),
    caracteristiques: lireTexte_(ligne.caracteristiques),
    conditionnement: lireTexte_(ligne.conditionnement),
    prixPiece: lireEntier_(ligne.prixPiece),
    piecesParCarton: lireEntier_(ligne.piecesParCarton),
    minimum: lireEntier_(ligne.minimum),
    tva: lireTva_(ligne.tva),
    paiement: lireTexte_(ligne.paiement) || PAIEMENT_PAR_DEFAUT,
    livraisonMin: lireJours_(ligne.livraisonMin, LIVRAISON_MIN),
    livraisonMax: lireJours_(ligne.livraisonMax, LIVRAISON_MAX),
    prixConseille: lireEntier_(ligne.prixConseille) || null,
    photo: lireTexte_(ligne.photo) || null,
    supplements: [
      { photo: lireTexte_(ligne.photo2), legende: lireTexte_(ligne.legende2) },
      { photo: lireTexte_(ligne.photo3), legende: lireTexte_(ligne.legende3) },
    ].filter(function (supplement) {
      return supplement.photo;
    }),
    ficheTechnique: lireTexte_(ligne.ficheTechnique) || null,
  };
  var valide =
    codeValide_(produit.id) &&
    produit.nom &&
    produit.prixPiece > 0 &&
    produit.piecesParCarton > 0 &&
    produit.minimum > 0 &&
    produit.minimum <= CARTONS_MAX &&
    produit.tva !== null &&
    MODES_PAIEMENT.indexOf(produit.paiement) >= 0 &&
    produit.livraisonMin >= 1 &&
    produit.livraisonMin <= produit.livraisonMax &&
    produit.livraisonMax <= LIVRAISON_LIMITE;
  return valide ? produit : null;
}

function codeValide_(code) {
  return typeof code === "string" && /^[A-Za-z0-9]{20}$/.test(code);
}

/** Contrôle de forme d'une commande reçue. Aucun prix n'est lu, seulement le total affiché (pour comparaison). */
function commandeValide_(donnees) {
  if (!donnees || !codeValide_(donnees.idOffre) || !codeValide_(donnees.codeMagasin)) return false;
  if (typeof donnees.cle !== "string" || !/^[0-9a-fA-F-]{36}$/.test(donnees.cle)) return false;
  if (lireEntier_(donnees.totalHt) === null) return false;
  if (donnees.type !== undefined && TYPES_COMMANDE.indexOf(donnees.type) < 0) return false;
  // Absent : site d'avant le paiement au choix. Chaque ligne garde alors le paiement de son produit.
  if (donnees.paiement !== undefined && MODES_PAIEMENT.indexOf(donnees.paiement) < 0) return false;
  var quantites = donnees.quantites;
  if (!quantites || typeof quantites !== "object" || !Object.keys(quantites).length) return false;
  var bonnes = Object.keys(quantites).every(function (id) {
    var n = quantites[id];
    return codeValide_(id) && typeof n === "number" && Math.floor(n) === n && n >= 1 && n <= CARTONS_MAX;
  });
  if (!bonnes || !donnees.coordonnees || typeof donnees.coordonnees !== "object") return false;
  if (!lireTexte_(donnees.coordonnees.portable) && !lireTexte_(donnees.coordonnees.telephone)) return false;
  return Object.keys(COORDONNEES).every(function (cle) {
    var valeur = donnees.coordonnees[cle];
    if (COORDONNEES_FACULTATIVES.indexOf(cle) >= 0 && !valeur) return true;
    return typeof valeur === "string" && valeur.trim() !== "" && valeur.length <= COORDONNEES[cle];
  });
}

/* ==========================================================================
   Google Sheets
   ========================================================================== */

function proprietes_() {
  return PropertiesService.getScriptProperties();
}

/** Mémoire d'UNE requête : classeur ouvert, onglets déjà contrôlés, lignes de journal à écrire. Jamais de valeurs lues. */
var REQUETE = nouvelleRequete_();
function nouvelleRequete_() {
  return { classeur: null, onglets: {}, journal: [] };
}

function classeur_() {
  if (REQUETE.classeur) return REQUETE.classeur;
  var id = proprietes_().getProperty("SHEET_ID");
  REQUETE.classeur = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (REQUETE.classeur) return REQUETE.classeur;
  throw new Error("Classeur introuvable : lancez initialiser().");
}

function feuille_(classeur, nom) {
  var feuille = classeur.getSheetByName(nom);
  if (!feuille) throw new Error("Onglet « " + nom + " » absent : lancez initialiser().");
  return feuille;
}

/** Les en-têtes doivent être exactement ceux attendus ; sinon on s'arrête (colonne déplacée ou renommée). */
function controlerEntetes_(nom, entetes) {
  ONGLETS[nom].forEach(function (colonne, i) {
    var entete = entetes[i] === undefined ? "" : String(entetes[i]).trim();
    if (!entete && COLONNES_RECENTES.indexOf(colonne[0]) >= 0) return;
    if (entete !== colonne[1]) {
      throw new Error("Onglet « " + nom + " » : la colonne " + (i + 1) + " devrait s'appeler « " + colonne[1] + " ».");
    }
  });
}

/** Onglet aux en-têtes contrôlés, une fois par requête. */
function onglet_(classeur, nom) {
  if (REQUETE.onglets[nom]) return REQUETE.onglets[nom];
  var feuille = feuille_(classeur, nom);
  controlerEntetes_(nom, feuille.getRange(1, 1, 1, ONGLETS[nom].length).getValues()[0]);
  return (REQUETE.onglets[nom] = feuille);
}

function numeroColonne_(nom, cle) {
  for (var i = 0; i < ONGLETS[nom].length; i++) if (ONGLETS[nom][i][0] === cle) return i + 1;
  throw new Error("Colonne inconnue : " + cle);
}

function versObjet_(nom, valeurs, ligne) {
  var objet = { _ligne: ligne };
  ONGLETS[nom].forEach(function (colonne, i) {
    objet[colonne[0]] = valeurs[i];
  });
  return objet;
}

function lireLigne_(feuille, nom, ligne) {
  return lireLignes_(feuille, nom, [ligne])[0];
}

/** Plusieurs lignes en une seule lecture (de la première à la dernière : elles se suivent dans le Sheet). */
function lireLignes_(feuille, nom, numeros) {
  if (!numeros.length) return [];
  var premiere = Math.min.apply(null, numeros);
  var bloc = feuille.getRange(premiere, 1, Math.max.apply(null, numeros) - premiere + 1, ONGLETS[nom].length).getValues();
  return numeros.map(function (n) {
    return versObjet_(nom, bloc[n - premiere], n);
  });
}

/** Numéros des lignes dont la colonne vaut exactement `valeur`, sans charger l'onglet (TextFinder). */
function trouverLignes_(feuille, nom, cle, valeur) {
  var derniere = feuille.getLastRow();
  if (derniere < 2) return [];
  return feuille
    .getRange(2, numeroColonne_(nom, cle), derniere - 1, 1)
    .createTextFinder(valeur)
    .matchCase(true)
    .matchEntireCell(true)
    .findAll()
    .map(function (plage) {
      return plage.getRow();
    });
}

/** Place en bas d'un onglet. Lue avant une série d'écritures : une lecture entre deux écritures oblige Sheets à attendre. */
function place_(feuille) {
  return { derniere: feuille.getLastRow(), max: feuille.getMaxRows() };
}

/** Valeur écrite dans une cellule, selon le type de sa colonne. */
function cellule_(colonne, valeur) {
  if (colonne[2] === "t") return ecrireTexte_(valeur);
  if (valeur === undefined || valeur === null) return "";
  if (colonne[2] === "j" && String(valeur).length > LONGUEUR_MAX_JSON) throw new Error("Valeur trop longue : " + colonne[1]);
  return valeur;
}

/** Ajoute des lignes en bas de l'onglet, format posé AVANT les valeurs (sinon Sheets mange les zéros). */
function ajouterLignes_(feuille, nom, objets, place) {
  if (!objets.length) return;
  var colonnes = ONGLETS[nom];
  var bas = place || place_(feuille);
  var debut = bas.derniere + 1;
  var manque = debut + objets.length - 1 - bas.max;
  if (manque > 0) feuille.insertRowsAfter(bas.max, manque);
  var plage = feuille.getRange(debut, 1, objets.length, colonnes.length);
  plage.setNumberFormats(
    objets.map(function () {
      return colonnes.map(function (colonne) {
        return FORMATS[colonne[2]];
      });
    }),
  );
  plage.setValues(
    objets.map(function (objet) {
      return colonnes.map(function (colonne) {
        return cellule_(colonne, objet[colonne[0]]);
      });
    }),
  );
}

/** Réécrit une ligne entière : les clés absentes de `changements` gardent leur valeur. */
function modifierLigne_(feuille, nom, objet, changements) {
  var colonnes = ONGLETS[nom];
  var ligne = colonnes.map(function (colonne) {
    return cellule_(colonne, colonne[0] in changements ? changements[colonne[0]] : objet[colonne[0]]);
  });
  feuille.getRange(objet._ligne, 1, 1, colonnes.length).setValues([ligne]);
}

/** Toutes les lignes d'un onglet, en-têtes contrôlés, en une seule lecture (les `max` dernières si précisé). */
function toutLire_(classeur, nom, max) {
  var feuille = feuille_(classeur, nom);
  var derniere = max ? feuille.getLastRow() : 0;
  var premiere = 2;
  var valeurs;
  if (max && derniere - 1 > max) {
    premiere = derniere - max + 1;
    valeurs = onglet_(classeur, nom).getRange(premiere, 1, max, ONGLETS[nom].length).getValues();
  } else {
    valeurs = feuille.getDataRange().getValues();
    controlerEntetes_(nom, valeurs.shift());
    REQUETE.onglets[nom] = feuille;
  }
  return valeurs.map(function (ligne, i) {
    return versObjet_(nom, ligne, premiere + i);
  });
}

/** Première ligne d'un petit onglet dont la colonne vaut `valeur`, ou null. */
function chercherLigne_(classeur, nom, cle, valeur) {
  if (!codeValide_(valeur)) return null;
  var trouvees = toutLire_(classeur, nom).filter(function (ligne) {
    return lireTexte_(ligne[cle]) === valeur;
  });
  return trouvees[0] || null;
}

/**
 * Exécute une écriture seule à la fois, puis libère toujours le verrou. Le classeur est ouvert AVANT d'attendre le verrou
 * (aucune case n'est lue à ce moment-là) et le journal s'écrit après. `sansClasseur` : l'action ne touche pas au Sheet.
 */
function sousVerrou_(action, sansClasseur) {
  var classeur = sansClasseur ? null : classeur_();
  var verrou = LockService.getScriptLock();
  var reponse;
  verrou.waitLock(20000);
  try {
    reponse = action(classeur);
    if (!sansClasseur) SpreadsheetApp.flush();
  } finally {
    verrou.releaseLock();
  }
  ecrireJournal_();
  return reponse;
}

/** Note une ligne de journal ; elle est écrite par ecrireJournal_, une fois l'action terminée. */
function journal_(action, detail) {
  REQUETE.journal.push([new Date(), ecrireTexte_(action), ecrireTexte_(detail)]);
}

/** Hors du verrou : appendRow est atomique. L'action est déjà faite : un échec ici est signalé, pas renvoyé. */
function ecrireJournal_() {
  var lignes = REQUETE.journal;
  REQUETE.journal = [];
  try {
    lignes.forEach(function (ligne) {
      onglet_(classeur_(), "Journal").appendRow(ligne);
    });
  } catch (erreur) {
    console.error("Journal à vérifier : " + erreur.message);
  }
}

/** Produits figés d'une offre, dans l'ordre. */
function produitsDeLOffre_(classeur, idOffre) {
  return lignesFigees_(classeur, idOffre)
    .map(function (fige) {
      var produit = produitValide_(fige);
      if (!produit) console.error("Produit ignoré, ligne " + fige._ligne + " de « Produits des offres » : case invalide.");
      return produit;
    })
    .filter(Boolean);
}

/** Lignes de « Produits des offres » d'une offre, dans l'ordre. */
function lignesFigees_(classeur, idOffre) {
  return toutLire_(classeur, "Produits des offres")
    .filter(function (ligne) {
      return lireTexte_(ligne.idOffre) === idOffre;
    })
    .sort(function (a, b) {
      return (lireEntier_(a.ordre) || 0) - (lireEntier_(b.ordre) || 0);
    });
}

/** Offre visible par un magasin (Ouverte ou Fermée), ou null (inconnue ou encore en brouillon). */
function chercherOffre_(classeur, idOffre) {
  var offre = chercherLigne_(classeur, "Offres", "id", idOffre);
  if (!offre) return null;
  var statut = lireTexte_(offre.statut);
  if (statut !== "Ouverte" && statut !== "Fermée") return null;
  return { id: idOffre, titre: lireTexte_(offre.titre), statut: statut };
}

function chercherMagasin_(classeur, code) {
  if (!codeValide_(code)) return null;
  // Des milliers de magasins : l'onglet n'est jamais chargé en entier.
  var feuille = onglet_(classeur, "Magasins");
  var ligne = trouverLignes_(feuille, "Magasins", "code", code)[0];
  if (!ligne) return null;
  var lu = lireLigne_(feuille, "Magasins", ligne);
  var magasin = {};
  CHAMPS_MAGASIN.forEach(function (cle) {
    magasin[cle] = lireTexte_(lu[cle]);
  });
  // Adresse saisie dans une commande : elle préremplit la suivante, sans jamais remplacer l'adresse du contact Brevo.
  magasin.email = lireTexte_(lu.emailCommande) || magasin.email;
  return magasin;
}

/* ==========================================================================
   Actions appelées par le site
   ========================================================================== */

/** Offre (produits figés) et magasin reconnu. Un paramètre vide n'est pas cherché. */
function lireOffre(idOffre, codeMagasin) {
  var classeur = classeur_();
  var offre = idOffre ? chercherOffre_(classeur, idOffre) : null;
  if (offre) offre.produits = offre.statut === "Ouverte" ? produitsDeLOffre_(classeur, idOffre) : [];
  return { ok: true, offre: offre, magasin: codeMagasin ? chercherMagasin_(classeur, codeMagasin) : null };
}

function ligneDeCommande_(ligne) {
  return {
    id: lireTexte_(ligne.id),
    nom: lireTexte_(ligne.nom),
    piecesParCarton: lireEntier_(ligne.piecesParCarton),
    prixPiece: lireEntier_(ligne.prixPiece),
    tva: lireTva_(ligne.tva),
    paiement: lireTexte_(ligne.paiement),
    livraisonMin: lireJours_(ligne.livraisonMin, LIVRAISON_MIN) || LIVRAISON_MIN,
    livraisonMax: lireJours_(ligne.livraisonMax, LIVRAISON_MAX) || LIVRAISON_MAX,
    cartons: lireEntier_(ligne.cartons),
  };
}

/** Lignes d'une commande, relues dans le Sheet. */
function lignesDeCommande_(classeur, numero) {
  var feuille = onglet_(classeur, "Lignes");
  return lireLignes_(feuille, "Lignes", trouverLignes_(feuille, "Lignes", "numero", numero)).map(ligneDeCommande_);
}

/** Numéro suivant de l'année : CMD-AAAA-NNNN. */
function prochainNumero_(commandes, maintenant) {
  var prefixe = "CMD-" + Utilities.formatDate(maintenant, FUSEAU, "yyyy") + "-";
  var derniere = commandes.getLastRow();
  var numeros = derniere < 2 ? [] : commandes.getRange(2, numeroColonne_("Commandes", "numero"), derniere - 1, 1).getValues();
  var maximum = numeros.reduce(function (max, ligne) {
    var texte = String(ligne[0]);
    return texte.indexOf(prefixe) === 0 ? Math.max(max, parseInt(texte.slice(prefixe.length), 10) || 0) : max;
  }, 0);
  return prefixe + ("000" + (maximum + 1)).slice(-Math.max(4, String(maximum + 1).length));
}

/**
 * Enregistre une commande. Les prix viennent toujours de l'offre figée. La clé anti-doublon, le statut de l'offre, le numéro
 * et l'écriture sont sous verrou ; l'offre figée et le magasin, que l'outil ne modifie pas, sont lus juste avant.
 * Ordre d'écriture : Lignes, PUIS Commandes (une commande n'existe que si sa ligne Commandes est là).
 * La réponse porte la commande complète : le site fabrique le bon et les mails sans la relire.
 */
function creerCommande(donnees) {
  if (!commandeValide_(donnees)) return { ok: false, erreur: "invalide" };
  var classeur = classeur_();
  var magasin = chercherMagasin_(classeur, donnees.codeMagasin);
  var produits = produitsDeLOffre_(classeur, donnees.idOffre);
  var commandes = onglet_(classeur, "Commandes");
  var feuilleLignes = onglet_(classeur, "Lignes");
  return sousVerrou_(function () {
    // 1. Clé déjà connue : la même commande est renvoyée, rien n'est réécrit, sauf un paiement changé entre-temps.
    var connue = trouverLignes_(commandes, "Commandes", "cle", donnees.cle)[0];
    if (connue) {
      var existante = lireLigne_(commandes, "Commandes", connue);
      if (lireTexte_(existante.idOffre) !== donnees.idOffre || lireTexte_(existante.codeMagasin) !== donnees.codeMagasin) {
        return { ok: false, erreur: "invalide" };
      }
      corrigerPaiement_(commandes, feuilleLignes, existante, donnees.paiement);
      return { ok: true, doublon: true, commande: commandeComplete_(classeur, existante) };
    }

    // 2. Offre et magasin.
    var offre = chercherOffre_(classeur, donnees.idOffre);
    if (!offre) return { ok: false, erreur: "offre_inconnue" };
    if (offre.statut !== "Ouverte") return { ok: false, erreur: "offre_fermee" };
    if (!magasin) return { ok: false, erreur: "magasin_inconnu" };

    // 3. Tout est recalculé ; le moindre écart avec ce que le magasin a vu arrête la commande.
    var choisis = produits.filter(function (produit) {
      return donnees.quantites[produit.id];
    });
    var lignes = choisis.map(function (produit) {
      return {
        id: produit.id,
        nom: produit.nom,
        piecesParCarton: produit.piecesParCarton,
        prixPiece: produit.prixPiece,
        tva: produit.tva,
        paiement: donnees.paiement || produit.paiement,
        livraisonMin: produit.livraisonMin,
        livraisonMax: produit.livraisonMax,
        cartons: donnees.quantites[produit.id],
      };
    });
    var totaux = calculerTotaux_(lignes);
    var quantitesPermises = choisis.every(function (produit, i) {
      return lignes[i].cartons >= produit.minimum;
    });
    if (lignes.length !== Object.keys(donnees.quantites).length || !quantitesPermises || totaux.ht !== donnees.totalHt) {
      return { ok: false, erreur: "montants", produits: produits };
    }

    // 4. Lignes. Des lignes orphelines du même numéro (écriture interrompue) sont d'abord retirées.
    var maintenant = new Date();
    var numero = prochainNumero_(commandes, maintenant);
    var placeCommandes = place_(commandes);
    supprimerLignes_(feuilleLignes, trouverLignes_(feuilleLignes, "Lignes", "numero", numero));
    ajouterLignes_(
      feuilleLignes,
      "Lignes",
      lignes.map(function (ligne) {
        return {
          numero: numero,
          id: ligne.id,
          nom: ligne.nom,
          piecesParCarton: ligne.piecesParCarton,
          prixPiece: ligne.prixPiece,
          tva: ligne.tva / 10,
          paiement: ligne.paiement,
          cartons: ligne.cartons,
          montantHt: ligne.prixPiece * ligne.piecesParCarton * ligne.cartons,
          livraisonMin: ligne.livraisonMin,
          livraisonMax: ligne.livraisonMax,
        };
      }),
    );

    // 5. Commande.
    var commande = {
      numero: numero,
      date: maintenant,
      idOffre: donnees.idOffre,
      codeMagasin: donnees.codeMagasin,
      cartons: totaux.cartons,
      totalHt: totaux.ht,
      totalTva: totaux.tva,
      totalTtc: totaux.ttc,
      statut: donnees.type === "Bon à signer" ? "En attente de signature" : "À confirmer",
      cle: donnees.cle,
      type: donnees.type || "En ligne",
      enseigne: magasin.enseigne,
    };
    Object.keys(COORDONNEES).forEach(function (cle) {
      commande[cle] = String(donnees.coordonnees[cle] || "").trim();
    });
    ajouterLignes_(commandes, "Commandes", [commande], placeCommandes);
    retenirCoordonnees_(classeur, commande);
    journal_(commande.type === "Bon à signer" ? "Bon à signer créé" : "Commande enregistrée", numero + " · " + totaux.cartons + " carton(s)");
    return { ok: true, commande: completer_(commande, lignes) };
  });
}

/**
 * Premier envoi enregistré, mais réponse perdue : le magasin a pu choisir un autre paiement avant de recommencer. Tant que BSA
 * n'a pas traité la commande, elle prend ce dernier choix et ses mails repartent avec lui. Les mails sont remis à zéro AVANT
 * les lignes : une coupure entre les deux se répare à la tentative suivante.
 */
function corrigerPaiement_(commandes, feuilleLignes, commande, paiement) {
  if (!paiement || A_TRAITER.indexOf(lireTexte_(commande.statut)) < 0) return;
  var numero = lireTexte_(commande.numero);
  var colonne = numeroColonne_("Lignes", "paiement");
  var cases = trouverLignes_(feuilleLignes, "Lignes", "numero", numero)
    .map(function (ligne) {
      return feuilleLignes.getRange(ligne, colonne);
    })
    .filter(function (cellule) {
      return lireTexte_(cellule.getValue()) !== paiement;
    });
  if (!cases.length) return;
  modifierLigne_(commandes, "Commandes", commande, { mailMagasin: "", mailBsa: "" });
  commande.mailMagasin = "";
  commande.mailBsa = "";
  cases.forEach(function (cellule) {
    cellule.setValue(paiement);
  });
  journal_("Paiement changé par le magasin", numero + " · " + paiement);
}

/** Coordonnées de la commande gardées dans la ligne du magasin. Un échec ici ne touche jamais à la commande enregistrée. */
function retenirCoordonnees_(classeur, commande) {
  try {
    var feuille = onglet_(classeur, "Magasins");
    var ligne = trouverLignes_(feuille, "Magasins", "code", commande.codeMagasin)[0];
    if (!ligne) return;
    var changements = { emailCommande: commande.email, coordonneesLe: commande.date };
    CHAMPS_RETENUS.forEach(function (cle) {
      // Commande du site d'avant : un portable déjà connu reste.
      if (cle === "portable" && !commande.portable) return;
      changements[cle] = commande[cle];
    });
    modifierLigne_(feuille, "Magasins", lireLigne_(feuille, "Magasins", ligne), changements);
  } catch (erreur) {
    console.error("Coordonnées de " + commande.numero + " non retenues : " + erreur.message);
  }
}

/** Vrai si une de ces colonnes de Produits ou de Produits des offres contient cet ID de fichier. */
function fichierCite_(classeur, idFichier, colonnes) {
  return ["Produits", "Produits des offres"].some(function (nom) {
    return toutLire_(classeur, nom).some(function (ligne) {
      return colonnes.some(function (cle) {
        return lireTexte_(ligne[cle]) === idFichier;
      });
    });
  });
}

/** Vrai si le fichier est dans le dossier des photos (fichier envoyé, produit pas encore enregistré). */
function fichierDuDossier_(idFichier) {
  try {
    var parents = DriveApp.getFileById(idFichier).getParents();
    var dossier = proprietes_().getProperty("FOLDER_ID");
    while (parents.hasNext()) if (parents.next().getId() === dossier) return true;
  } catch (erreur) {
    // Fichier inconnu.
  }
  return false;
}

/**
 * Fichier en base64, UNIQUEMENT si son ID figure dans une de ces colonnes de Produits ou Produits des offres. Depuis
 * /gestion, aussi un fichier du dossier des photos qui vient d'être envoyé. `erreur` : code rendu en cas de refus.
 */
function lireFichier_(idFichier, gestion, colonnes, types, erreur) {
  var refus = { ok: false, erreur: erreur };
  if (typeof idFichier !== "string" || !/^[A-Za-z0-9_-]{10,100}$/.test(idFichier)) return refus;
  if (!fichierCite_(classeur_(), idFichier, colonnes) && !(gestion === true && fichierDuDossier_(idFichier))) return refus;
  var blob = DriveApp.getFileById(idFichier).getBlob();
  var type = blob.getContentType();
  var octets = blob.getBytes();
  if (types.indexOf(type) < 0 || octets.length > PHOTO_MAX_OCTETS) {
    console.error("Fichier refusé (format ou plus de 4 Mo) : " + idFichier);
    return refus;
  }
  return { ok: true, type: type, base64: Utilities.base64Encode(octets) };
}
function lirePhoto(idPhoto, gestion) {
  return lireFichier_(idPhoto, gestion, ["photo", "photo2", "photo3"], TYPES_PHOTO, "photo");
}
function lireFicheTechnique(idFiche, gestion) {
  return lireFichier_(idFiche, gestion, ["ficheTechnique"], ["application/pdf"], "fiche");
}

/* ==========================================================================
   Espace /gestion (le site a déjà vérifié le mot de passe ; le secret est exigé comme pour les autres actions)
   ========================================================================== */

/** Produit de l'onglet Produits pour /gestion, ou null si une case est inutilisable. */
function produitGestion_(ligne) {
  var produit = produitValide_(ligne);
  if (!produit) return null;
  produit.selectionne = lireTexte_(ligne.selectionne) === "OUI";
  produit.archive = lireTexte_(ligne.archive) === "OUI";
  return produit;
}

function nombreATraiter_(classeur) {
  var feuille = onglet_(classeur, "Commandes");
  var derniere = feuille.getLastRow();
  if (derniere < 2) return 0;
  return feuille
    .getRange(2, numeroColonne_("Commandes", "statut"), derniere - 1, 1)
    .getValues()
    .filter(function (ligne) {
      return A_TRAITER.indexOf(lireTexte_(ligne[0])) >= 0;
    }).length;
}

/** Produits (archivés compris) et nombre de commandes à traiter. */
function lireGestion() {
  var classeur = classeur_();
  var illisibles = 0;
  var produits = toutLire_(classeur, "Produits")
    .filter(function (ligne) {
      return lireTexte_(ligne.id) || lireTexte_(ligne.nom);
    })
    .map(function (ligne) {
      var produit = produitGestion_(ligne);
      if (!produit) illisibles++;
      return produit;
    })
    .filter(Boolean);
  return { ok: true, produits: produits, illisibles: illisibles, aTraiter: nombreATraiter_(classeur) };
}

/**
 * Crée ou modifie un produit. L'identifiant d'un nouveau produit est choisi par le navigateur : la même demande reçue deux
 * fois ne crée qu'un produit. Les offres déjà créées gardent leur copie.
 */
function enregistrerProduit(donnees) {
  return sousVerrou_(function (classeur) {
    var supplements = (donnees && donnees.supplements) || [];
    var ligne = {};
    ["id", "nom", "description", "caracteristiques", "conditionnement", "prixPiece", "piecesParCarton", "minimum", "prixConseille", "photo"].forEach(function (cle) {
      ligne[cle] = donnees ? donnees[cle] : "";
    });
    var existant = chercherLigne_(classeur, "Produits", "id", ligne.id);
    // Champs qu'une version du site peut ne pas envoyer : la valeur du Sheet reste, sinon celle par défaut.
    var defauts = { paiement: PAIEMENT_PAR_DEFAUT, livraisonMin: LIVRAISON_MIN, livraisonMax: LIVRAISON_MAX, ficheTechnique: "" };
    Object.keys(defauts).forEach(function (cle) {
      if (donnees && donnees[cle] !== undefined) ligne[cle] = donnees[cle];
      else ligne[cle] = existant ? existant[cle] : defauts[cle];
    });
    ligne.tva = donnees && donnees.tva / 10;
    [0, 1].forEach(function (i) {
      ligne["photo" + (i + 2)] = supplements[i] ? supplements[i].photo : "";
      ligne["legende" + (i + 2)] = supplements[i] ? supplements[i].legende : "";
    });
    if (!produitValide_(ligne)) return { ok: false, erreur: "invalide" };
    var feuille = onglet_(classeur, "Produits");
    ligne.modifieLe = new Date();
    if (existant) {
      modifierLigne_(feuille, "Produits", existant, ligne);
    } else {
      if (!donnees.nouveau) return { ok: false, erreur: "produit_inconnu" };
      ligne.selectionne = "OUI";
      ligne.archive = "NON";
      ligne.creeLe = ligne.modifieLe;
      ajouterLignes_(feuille, "Produits", [ligne]);
    }
    journal_(existant ? "Produit modifié" : "Produit ajouté", ligne.id + " · " + ligne.nom);
    return { ok: true };
  });
}

/** Archive ou restaure un produit. Rien n'est jamais supprimé. */
function archiverProduit(id, archive) {
  return sousVerrou_(function (classeur) {
    var produit = chercherLigne_(classeur, "Produits", "id", id);
    if (!produit) return { ok: false, erreur: "produit_inconnu" };
    modifierLigne_(onglet_(classeur, "Produits"), "Produits", produit, { archive: archive === true ? "OUI" : "NON", modifieLe: new Date() });
    journal_(archive === true ? "Produit archivé" : "Produit restauré", id + " · " + lireTexte_(produit.nom));
    return { ok: true };
  });
}

/** Coche ou décoche des produits : la colonne est lue puis réécrite d'un bloc. */
function cocherProduits(ids, selectionne) {
  if (!Array.isArray(ids) || !ids.length || !ids.every(codeValide_)) return { ok: false, erreur: "invalide" };
  return sousVerrou_(function (classeur) {
    var lignes = toutLire_(classeur, "Produits");
    var connus = lignes.map(function (ligne) {
      return lireTexte_(ligne.id);
    });
    var tousConnus = ids.every(function (id) {
      return connus.indexOf(id) >= 0;
    });
    if (!tousConnus) return { ok: false, erreur: "produit_inconnu" };
    onglet_(classeur, "Produits").getRange(2, numeroColonne_("Produits", "selectionne"), lignes.length, 1).setValues(
      lignes.map(function (ligne, i) {
        if (ids.indexOf(connus[i]) < 0) return [ecrireTexte_(ligne.selectionne)];
        return [selectionne === true ? "OUI" : "NON"];
      }),
    );
    return { ok: true };
  });
}

/** Range un fichier dans le dossier privé. Le site a vérifié son vrai contenu et sa taille ; la taille est revue ici. */
function rangerFichier_(type, base64, prefixe, extension, erreur) {
  if (typeof base64 !== "string" || !base64) return { ok: false, erreur: erreur };
  var octets = Utilities.base64Decode(base64);
  if (octets.length > PHOTO_MAX_OCTETS) return { ok: false, erreur: erreur };
  // Le verrou ne sert qu'à créer le dossier, la première fois : une photo rangée ne gêne aucune commande.
  var dossier = proprietes_().getProperty("FOLDER_ID") ? dossierPhotos_() : sousVerrou_(dossierPhotos_, true);
  var nom = prefixe + " " + Utilities.formatDate(new Date(), FUSEAU, "yyyy-MM-dd HH-mm-ss") + extension;
  return { ok: true, id: dossier.createFile(Utilities.newBlob(octets, type, nom)).getId() };
}
function enregistrerPhoto(type, base64) {
  if (type !== "image/jpeg") return { ok: false, erreur: "photo" };
  return rangerFichier_(type, base64, "Photo", ".jpg", "photo");
}
function enregistrerFicheTechnique(base64) {
  return rangerFichier_("application/pdf", base64, "Fiche technique", ".pdf", "fiche");
}

function offreGestion_(offre, produits) {
  return {
    id: lireTexte_(offre.id),
    titre: lireTexte_(offre.titre),
    statut: lireTexte_(offre.statut),
    objet: lireTexte_(offre.objet),
    introduction: lireTexte_(offre.introduction),
    produits: produits,
  };
}

/** Offre complète pour /gestion, brouillon compris. */
function lireOffreGestion(idOffre) {
  var classeur = classeur_();
  var offre = chercherLigne_(classeur, "Offres", "id", idOffre);
  if (!offre) return { ok: false, erreur: "offre_inconnue" };
  return { ok: true, offre: offreGestion_(offre, produitsDeLOffre_(classeur, idOffre)) };
}

/** Deux copies figées identiques, case par case ? */
function memesCopies_(anciennes, nouvelles) {
  var valeurs = function (lignes) {
    return JSON.stringify(
      lignes.map(function (ligne) {
        return ONGLETS["Produits des offres"].map(function (colonne) {
          return lireTexte_(ligne[colonne[0]]);
        });
      }),
    );
  };
  return valeurs(anciennes) === valeurs(nouvelles);
}

/**
 * Copie les produits cochés dans l'offre en brouillon. Il n'y a jamais qu'un brouillon : s'il existe, sa copie est
 * remplacée ; ses textes restent. Une offre ouverte ou fermée n'est jamais modifiée. Sélection inchangée : rien n'est
 * réécrit. La réponse porte l'offre complète.
 */
function creerOffre() {
  return sousVerrou_(function (classeur) {
    var produits = [];
    var choisis = toutLire_(classeur, "Produits").filter(function (ligne) {
      var produit = produitGestion_(ligne);
      if (!produit || !produit.selectionne || produit.archive) return false;
      delete produit.selectionne;
      delete produit.archive;
      return produits.push(produit);
    });
    if (!choisis.length) return { ok: false, erreur: "vide" };
    var offre = toutLire_(classeur, "Offres")
      .filter(function (ligne) {
        return lireTexte_(ligne.statut) === "Brouillon";
      })
      .pop();
    var nouvelle = !offre;
    if (nouvelle) offre = { id: codeAleatoire_(), titre: "Offres de la semaine", statut: "Brouillon", creeLe: new Date() };
    var id = lireTexte_(offre.id);
    var copies = choisis.map(function (ligne, i) {
      var copie = {};
      ONGLETS["Produits des offres"].forEach(function (colonne) {
        copie[colonne[0]] = colonne[2] === "t" ? lireTexte_(ligne[colonne[0]]) : ligne[colonne[0]];
      });
      copie.idOffre = id;
      copie.ordre = i + 1;
      // Une case vide est figée avec sa valeur : l'offre ne dépend plus du délai par défaut.
      copie.livraisonMin = produits[i].livraisonMin;
      copie.livraisonMax = produits[i].livraisonMax;
      return copie;
    });
    var anciennes = lignesFigees_(classeur, id);
    if (!memesCopies_(anciennes, copies)) {
      var figes = onglet_(classeur, "Produits des offres");
      supprimerLignes_(
        figes,
        anciennes.map(function (ligne) {
          return ligne._ligne;
        }),
      );
      ajouterLignes_(figes, "Produits des offres", copies);
    }
    if (nouvelle) {
      ajouterLignes_(onglet_(classeur, "Offres"), "Offres", [offre]);
      journal_("Offre créée", id + " · " + choisis.length + " produit(s)");
    }
    return { ok: true, id: id, offre: offreGestion_(offre, produits) };
  });
}

/** Objet et introduction du mail, sur un brouillon seulement. Vide = texte proposé par le site. */
function enregistrerTextes(idOffre, objet, introduction) {
  return sousVerrou_(function (classeur) {
    var offre = chercherLigne_(classeur, "Offres", "id", idOffre);
    if (!offre) return { ok: false, erreur: "offre_inconnue" };
    if (lireTexte_(offre.statut) !== "Brouillon") return { ok: false, erreur: "statut_change", statut: lireTexte_(offre.statut) };
    modifierLigne_(onglet_(classeur, "Offres"), "Offres", offre, { objet: objet, introduction: introduction });
    return { ok: true };
  });
}

/** Change le statut d'une offre, seulement si personne ne l'a changé entre-temps. */
function changerStatutOffre(idOffre, de, vers) {
  return sousVerrou_(function (classeur) {
    var offre = chercherLigne_(classeur, "Offres", "id", idOffre);
    if (!offre) return { ok: false, erreur: "offre_inconnue" };
    var statut = lireTexte_(offre.statut);
    if (statut !== de) return { ok: false, erreur: "statut_change", statut: statut };
    if (STATUTS_OFFRE.indexOf(vers) < 0 || (SUITES_OFFRE[de] || []).indexOf(vers) < 0) return { ok: false, erreur: "invalide" };
    if (vers === "Ouverte" && !produitsDeLOffre_(classeur, idOffre).length) return { ok: false, erreur: "vide" };
    modifierLigne_(onglet_(classeur, "Offres"), "Offres", offre, { statut: vers });
    journal_("Offre : " + vers, idOffre);
    return { ok: true };
  });
}

function versIso_(valeur) {
  return Object.prototype.toString.call(valeur) === "[object Date]" && !isNaN(valeur.getTime()) ? valeur.toISOString() : null;
}

function resumeCommande_(ligne) {
  return {
    numero: lireTexte_(ligne.numero),
    date: versIso_(ligne.date),
    magasin: lireTexte_(ligne.magasin),
    ville: lireTexte_(ligne.ville),
    cartons: lireEntier_(ligne.cartons) || 0,
    totalHt: lireEntier_(ligne.totalHt) || 0,
    statut: lireTexte_(ligne.statut),
    type: lireTexte_(ligne.type) || "En ligne",
  };
}

/**
 * Commandes complètes, en une seule lecture de « Lignes » : leur détail s'ouvre sans nouvel appel. Une commande dont les
 * lignes ne sont pas toutes parmi les dernières lues est laissée de côté (le site la lira seule).
 */
function commandesCompletes_(classeur, commandes) {
  if (!commandes.length) return [];
  var parNumero = {};
  toutLire_(classeur, "Lignes", LIGNES_LUES_MAX).forEach(function (ligne) {
    var numero = lireTexte_(ligne.numero);
    (parNumero[numero] = parNumero[numero] || []).push(ligneDeCommande_(ligne));
  });
  return commandes
    .map(function (ligne) {
      return completer_(ligne, parNumero[lireTexte_(ligne.numero)] || []);
    })
    .filter(function (commande) {
      var cartons = commande.lignes.reduce(function (total, ligne) {
        return total + ligne.cartons;
      }, 0);
      return commande.lignes.length > 0 && cartons === commande.cartons;
    });
}

/** Les commandes les plus récentes, de la dernière à la plus ancienne. */
function lireCommandes() {
  var classeur = classeur_();
  var lues = toutLire_(classeur, "Commandes", COMMANDES_LUES_MAX);
  var valides = lues
    .filter(function (ligne) {
      return SUITES_COMMANDE[lireTexte_(ligne.statut)] && lireTexte_(ligne.numero);
    })
    .reverse();
  var commandes = valides.map(resumeCommande_);
  var aTraiter = lues.filter(function (ligne) {
    return A_TRAITER.indexOf(lireTexte_(ligne.statut)) >= 0;
  }).length;
  // Plus de commandes que la liste n'en montre : on compte aussi les plus anciennes.
  return {
    ok: true,
    commandes: commandes,
    aTraiter: lues.length < COMMANDES_LUES_MAX ? aTraiter : nombreATraiter_(classeur),
    completes: commandesCompletes_(classeur, valides.slice(0, COMPLETES_MAX)),
  };
}

function chercherCommande_(classeur, numero) {
  if (typeof numero !== "string" || !/^CMD-\d{4}-\d{4,}$/.test(numero)) return null;
  var feuille = onglet_(classeur, "Commandes");
  var ligne = trouverLignes_(feuille, "Commandes", "numero", numero)[0];
  return ligne ? lireLigne_(feuille, "Commandes", ligne) : null;
}

/** Vrai si l'offre, le magasin ou un produit vient de la démonstration : aucun mail ne part vers une vraie adresse. */
function estDemo_(ligne, lignes) {
  return [lireTexte_(ligne.idOffre), lireTexte_(ligne.codeMagasin)]
    .concat(
      lignes.map(function (l) {
        return l.id;
      }),
    )
    .some(function (id) {
      return id.indexOf(PREFIXE_DEMO) === 0;
    });
}

/** Commande complète : coordonnées, lignes, statut, état des mails. */
function completer_(ligne, lignes) {
  var commande = resumeCommande_(ligne);
  commande.mailMagasin = lireTexte_(ligne.mailMagasin);
  commande.mailBsa = lireTexte_(ligne.mailBsa);
  commande.lignes = lignes;
  commande.confirmeeLe = versIso_(ligne.confirmeeLe);
  commande.demo = estDemo_(ligne, lignes);
  commande.coordonnees = {};
  Object.keys(COORDONNEES).forEach(function (cle) {
    commande.coordonnees[cle] = lireTexte_(ligne[cle]);
  });
  return commande;
}
function commandeComplete_(classeur, ligne) {
  return completer_(ligne, lignesDeCommande_(classeur, lireTexte_(ligne.numero)));
}

function lireCommande(numero) {
  var classeur = classeur_();
  var ligne = chercherCommande_(classeur, numero);
  return ligne ? { ok: true, commande: commandeComplete_(classeur, ligne) } : { ok: false, erreur: "commande_inconnue" };
}

/**
 * Change le statut d'une commande, seulement s'il est encore celui que la personne a sous les yeux. À la confirmation,
 * « Mail magasin » est vidé : il décrit désormais le mail de confirmation. La réponse porte la commande à jour.
 */
function changerStatutCommande(numero, de, vers) {
  var changee = null;
  var reponse = sousVerrou_(function (classeur) {
    var ligne = chercherCommande_(classeur, numero);
    if (!ligne) return { ok: false, erreur: "commande_inconnue" };
    var statut = lireTexte_(ligne.statut);
    if (statut !== de) return { ok: false, erreur: "statut_change", statut: statut };
    if ((SUITES_COMMANDE[de] || []).indexOf(vers) < 0) return { ok: false, erreur: "invalide" };
    var changements = { statut: vers };
    if (vers === "Confirmée") {
      changements.confirmeeLe = new Date();
      changements.mailMagasin = "";
    }
    modifierLigne_(onglet_(classeur, "Commandes"), "Commandes", ligne, changements);
    journal_("Commande : " + vers, numero);
    Object.keys(changements).forEach(function (cle) {
      ligne[cle] = changements[cle];
    });
    changee = ligne;
    return { ok: true };
  });
  if (!changee) return reponse;
  try {
    reponse.commande = commandeComplete_(classeur_(), changee);
  } catch (erreur) {
    // Le statut est changé : le site relira la commande.
    console.error("Commande " + numero + " : " + erreur.message);
  }
  return reponse;
}

/* ==========================================================================
   Mails (MailApp). Le site compose les textes ; le script choisit SEUL les destinataires.
   ========================================================================== */

function envoyerMail_(destinataire, mail, options) {
  // Une seule adresse : ni liste, ni saut de ligne.
  if (!/^[^\s,;<>"]+@[^\s,;<>"]+\.[^\s,;<>"]+$/.test(destinataire || "")) throw new Error("Destinataire absent ou invalide.");
  var objet = String(mail.objet || "").replace(/\s+/g, " ").trim();
  var message = {
    to: destinataire,
    subject: ((options.test ? "[TEST] " : "") + objet).slice(0, 250),
    body: String(mail.texte || ""),
    htmlBody: String(mail.html || ""),
    name: EXPEDITEUR,
    replyTo: options.reponse || REPONSE,
  };
  if (options.pdf) {
    message.attachments = [options.pdf];
  }
  if (options.images && options.images.length) {
    message.inlineImages = {};
    options.images.forEach(function (image) {
      message.inlineImages[image.cid] = Utilities.newBlob(Utilities.base64Decode(image.base64), image.type, image.cid);
    });
  }
  MailApp.sendEmail(message);
}

/** PDF reçu en base64 → pièce jointe, préparée avant de prendre le verrou. */
function pieceJointe_(pdf) {
  return pdf ? Utilities.newBlob(Utilities.base64Decode(pdf.base64), "application/pdf", String(pdf.nom)) : null;
}

/** Mail attendu par le magasin selon l'état de la commande : un mail en retard sur le statut ne part plus. */
function natureAttendue_(cible, statut) {
  if (statut === "Annulée") return null;
  if (cible === "bsa") return "alerte";
  return A_TRAITER.indexOf(statut) >= 0 ? "reception" : "confirmation";
}

function paiementsDe_(lignes) {
  return lignes
    .map(function (ligne) {
      return ligne.paiement;
    })
    .join("|");
}

/**
 * Envoie les mails d'une commande : { numero, mails: [{ cible: "magasin" | "bsa", nature, objet, html, texte }], pdf, forcer }.
 * Sous verrou, un mail déjà « Envoyé » ne repart jamais. Un mail en « Échec » ne repart que si `forcer` (bouton « Renvoyer »).
 * `paiements` : ceux que citent les mails (absent : site d'avant).
 * L'état « Échec » est écrit AVANT l'envoi, « Envoyé » après : une coupure ne provoque jamais de second envoi automatique.
 * Un mail sans `html` (PDF ou texte non fabriqué) est seulement marqué en échec.
 */
function envoyerMailsCommande(donnees) {
  if (!donnees || !Array.isArray(donnees.mails)) return { ok: false, erreur: "invalide" };
  var pdf = pieceJointe_(donnees.pdf);
  return sousVerrou_(function (classeur) {
    var feuille = onglet_(classeur, "Commandes");
    var ligne = chercherCommande_(classeur, donnees.numero);
    if (!ligne) return { ok: false, erreur: "commande_inconnue" };
    var commande = commandeComplete_(classeur, ligne);
    var etats = { magasin: commande.mailMagasin, bsa: commande.mailBsa };
    // Mails écrits avant que le magasin ne change de paiement : ils ne partent pas, ceux du nouveau choix suivent.
    if (donnees.paiements !== undefined && donnees.paiements !== paiementsDe_(commande.lignes)) {
      return { ok: true, mailMagasin: etats.magasin, mailBsa: etats.bsa };
    }
    donnees.mails.forEach(function (mail) {
      if (mail.cible !== "magasin" && mail.cible !== "bsa") return;
      if (mail.nature !== natureAttendue_(mail.cible, commande.statut)) return;
      if (etats[mail.cible] === "Envoyé" || (etats[mail.cible] && donnees.forcer !== true)) return;
      var cellule = feuille.getRange(ligne._ligne, numeroColonne_("Commandes", mail.cible === "bsa" ? "mailBsa" : "mailMagasin"));
      etats[mail.cible] = "Échec";
      cellule.setValue("Échec");
      SpreadsheetApp.flush();
      if (!mail.html) return;
      try {
        var test = proprietes_().getProperty("DESTINATAIRE_TEST");
        var vrai = mail.cible === "bsa" ? proprietes_().getProperty("DESTINATAIRE_COMMANDES") : commande.coordonnees.email;
        envoyerMail_(commande.demo ? test : vrai, mail, {
          test: commande.demo,
          reponse: commande.demo ? test : mail.cible === "bsa" ? commande.coordonnees.email : REPONSE,
          pdf: pdf,
        });
        etats[mail.cible] = "Envoyé";
        cellule.setValue("Envoyé");
      } catch (erreur) {
        console.error("Mail " + mail.cible + " de " + commande.numero + " : " + erreur.message);
      }
    });
    return { ok: true, mailMagasin: etats.magasin, mailBsa: etats.bsa };
  });
}

/** Mail d'offre envoyé UNIQUEMENT à DESTINATAIRE_TEST. Sans verrou : il ne lit ni n'écrit aucune commande. */
function envoyerMailTest(donnees) {
  if (!donnees || !donnees.html || !donnees.objet) return { ok: false, erreur: "invalide" };
  try {
    envoyerMail_(proprietes_().getProperty("DESTINATAIRE_TEST"), donnees, { test: true, pdf: pieceJointe_(donnees.pdf), images: donnees.images });
  } catch (erreur) {
    console.error("Mail de test : " + erreur.message);
    return { ok: false, erreur: "mail" };
  }
  journal_("Mail de test envoyé", String(donnees.objet).slice(0, 200));
  ecrireJournal_();
  return { ok: true };
}

/* ==========================================================================
   Magasins et envois (Brevo). Le script ne parle JAMAIS à Brevo : le site le fait et note chaque étape ici.
   Tout ce qui décide d'un envoi s'écrit sous verrou, par la seule personne ou tâche qui tient le « bail ».
   ========================================================================== */

/** Une seule opération longue à la fois (synchronisation, envoi), même avec deux onglets ou deux tâches. */
function prendreBail(nom, jeton, secondes) {
  if (["envoi", "synchro"].indexOf(nom) < 0 || typeof jeton !== "string" || jeton.length < 20) return { ok: false, erreur: "invalide" };
  return sousVerrou_(function () {
    var bail = JSON.parse(proprietes_().getProperty("BAIL_" + nom) || "{}");
    if (bail.jeton && bail.jeton !== jeton && bail.fin > Date.now()) return { ok: false, erreur: "occupe" };
    proprietes_().setProperty("BAIL_" + nom, JSON.stringify({ jeton: jeton, fin: Date.now() + Math.min(600, secondes) * 1000 }));
    return { ok: true };
  }, true);
}
function rendreBail(nom, jeton) {
  return sousVerrou_(function () {
    if (bailTenu_(nom, jeton)) proprietes_().setProperty("BAIL_" + nom, "{}");
    return { ok: true };
  }, true);
}
function bailTenu_(nom, jeton) {
  var bail = JSON.parse(proprietes_().getProperty("BAIL_" + nom) || "{}");
  return Boolean(jeton) && bail.jeton === jeton && bail.fin > Date.now();
}
/** Écriture réservée à celui qui tient le bail. */
function sousBail_(nom, jeton, action) {
  return sousVerrou_(function (classeur) {
    return bailTenu_(nom, jeton) ? action(classeur) : { ok: false, erreur: "occupe" };
  });
}

function lireReglages() {
  var reglages = {};
  toutLire_(classeur_(), "Réglages").forEach(function (ligne) {
    if (lireTexte_(ligne.cle)) reglages[lireTexte_(ligne.cle)] = String(ligne.valeur);
  });
  return { ok: true, reglages: reglages };
}
function ecrireReglage(cle, valeur) {
  if (typeof cle !== "string" || !/^[a-z]{2,40}$/.test(cle) || typeof valeur !== "string") return { ok: false, erreur: "invalide" };
  return sousVerrou_(function (classeur) {
    var feuille = onglet_(classeur, "Réglages");
    var connue = toutLire_(classeur, "Réglages").filter(function (ligne) {
      return lireTexte_(ligne.cle) === cle;
    })[0];
    if (connue) modifierLigne_(feuille, "Réglages", connue, { valeur: valeur });
    else ajouterLignes_(feuille, "Réglages", [{ cle: cle, valeur: valeur }]);
    return { ok: true };
  });
}

/* ---------- Magasins ---------- */

function normaliserEmail_(email) {
  return lireTexte_(email).toLowerCase();
}
function millisecondes_(valeur) {
  return Object.prototype.toString.call(valeur) === "[object Date]" && !isNaN(valeur.getTime()) ? valeur.getTime() : 0;
}

/**
 * Tous les magasins venus de Brevo, en tableaux pour rester léger (21 000 lignes) :
 * [enseigne, magasin, société, ville, code postal, e-mail, statut, jour d'envoi, état, prêt (1 ou 0), dernier mail (ms)].
 * `codes` : ajoute le code, pour préparer un envoi seulement.
 */
function lireMagasins(codes) {
  var magasins = toutLire_(classeur_(), "Magasins")
    .filter(function (ligne) {
      return lireTexte_(ligne.idBrevo) && lireTexte_(ligne.etat) !== "Adresse de test";
    })
    .map(function (ligne) {
      var magasin = ["enseigne", "magasin", "societe", "ville", "codePostal", "email", "statut", "jourEnvoi", "etat"].map(function (cle) {
        return lireTexte_(ligne[cle]);
      });
      magasin.push(codeValide_(lireTexte_(ligne.code)) && lireTexte_(ligne.codeBrevo) === "OUI" ? 1 : 0, millisecondes_(ligne.dernierEnvoi));
      if (codes === true) magasin.push(lireTexte_(ligne.code));
      return magasin;
    });
  return { ok: true, magasins: magasins };
}

/** Réécrit des lignes modifiées par blocs qui se suivent ; trop de blocs : une seule écriture, de la première à la dernière. */
function reecrireLignes_(feuille, nom, lignes, modifiees) {
  var numeros = Object.keys(modifiees).map(Number).sort(function (a, b) {
    return a - b;
  });
  if (!numeros.length) return;
  var blocs = [];
  numeros.forEach(function (n) {
    var bloc = blocs[blocs.length - 1];
    if (bloc && bloc[1] === n - 1) bloc[1] = n;
    else blocs.push([n, n]);
  });
  if (blocs.length > 20) blocs = [[numeros[0], numeros[numeros.length - 1]]];
  var colonnes = ONGLETS[nom];
  blocs.forEach(function (bloc) {
    // La ligne n du Sheet est à la place n - 2.
    var valeurs = lignes.slice(bloc[0] - 2, bloc[1] - 1).map(function (ligne) {
      return colonnes.map(function (colonne) {
        return cellule_(colonne, colonne[2] === "t" ? lireTexte_(ligne[colonne[0]]) : ligne[colonne[0]]);
      });
    });
    feuille.getRange(bloc[0], 1, valeurs.length, colonnes.length).setValues(valeurs);
  });
}

/**
 * Reporte des contacts Brevo dans l'onglet Magasins, rapprochés par adresse mail. UN CODE DÉJÀ ATTRIBUÉ NE CHANGE JAMAIS.
 * Aucune ligne n'est supprimée ; les coordonnées saisies dans une commande l'emportent sur celles de Brevo.
 * r.test : adresse de test, ajoutée à part si elle n'est pas déjà connue. Rend [adresse, code] pour chaque contact.
 */
function fusionnerMagasins(r) {
  if (!Array.isArray(r.contacts) || r.contacts.length > 2000) return { ok: false, erreur: "invalide" };
  return sousBail_(r.test === true ? "envoi" : "synchro", r.jeton, function (classeur) {
    var lignes = toutLire_(classeur, "Magasins");
    var parEmail = {};
    var parId = {};
    var pris = {};
    var modifiees = {};
    lignes.forEach(function (ligne) {
      var email = normaliserEmail_(ligne.email);
      var code = lireTexte_(ligne.code);
      if (code) pris[code] = true;
      // Une démonstration n'est jamais rapprochée d'un vrai contact.
      if (code.indexOf(PREFIXE_DEMO) === 0) return;
      if (email && !parEmail[email]) parEmail[email] = ligne;
      else if (email && lireTexte_(ligne.etat) !== "Adresse en double") {
        ligne.etat = "Adresse en double";
        modifiees[ligne._ligne] = true;
      }
      if (lireTexte_(ligne.idBrevo) && !parId[lireTexte_(ligne.idBrevo)]) parId[lireTexte_(ligne.idBrevo)] = ligne;
    });
    var nouvelles = [];
    var codes = [];
    r.contacts.forEach(function (contact) {
      var email = normaliserEmail_(contact.email);
      // Adresse changée dans Brevo : même contact, même code.
      var ligne = parEmail[email] || parId[contact.idBrevo];
      if (ligne && r.test === true && codeValide_(lireTexte_(ligne.code)) && lireTexte_(ligne.idBrevo)) {
        return codes.push([email, lireTexte_(ligne.code)]);
      }
      var nouvelle = !ligne;
      if (nouvelle) {
        ligne = {};
        nouvelles.push(ligne);
      } else if (ligne._ligne) {
        modifiees[ligne._ligne] = true;
      }
      if (!codeValide_(lireTexte_(ligne.code))) {
        // Sheet repris d'une sauvegarde : le code déjà dans Brevo est gardé s'il n'appartient à personne d'autre.
        var repris = codeValide_(contact.code) && !pris[contact.code] && contact.code.indexOf(PREFIXE_DEMO) !== 0;
        var code = repris ? contact.code : codeAleatoire_();
        while (!repris && pris[code]) code = codeAleatoire_();
        ligne.code = code;
        pris[code] = true;
      }
      ligne.email = email;
      ligne.idBrevo = contact.idBrevo;
      ["enseigne", "statut", "jourEnvoi"].forEach(function (cle) {
        ligne[cle] = contact[cle];
      });
      ["magasin", "societe", "contact", "codePostal", "ville"].forEach(function (cle) {
        if (!millisecondes_(ligne.coordonneesLe) && contact[cle]) ligne[cle] = contact[cle];
      });
      ligne.etat = r.test === true ? "Adresse de test" : contact.bloque ? "Désinscrit ou rejeté" : "";
      ligne.codeBrevo = contact.code === lireTexte_(ligne.code) ? "OUI" : "";
      if (r.test !== true) ligne.synchro = String(r.synchro);
      parEmail[email] = ligne;
      parId[contact.idBrevo] = ligne;
      codes.push([email, lireTexte_(ligne.code)]);
    });
    var feuille = onglet_(classeur, "Magasins");
    reecrireLignes_(feuille, "Magasins", lignes, modifiees);
    ajouterLignes_(feuille, "Magasins", nouvelles);
    return { ok: true, nouveaux: nouvelles.length, codes: r.test === true ? codes : [] };
  });
}

/** Codes enregistrés dans le Sheet et pas encore dans Brevo : [ID Brevo, code]. */
function codesAEcrire(max) {
  var restants = toutLire_(classeur_(), "Magasins").filter(function (ligne) {
    return codeACopier_(ligne);
  });
  return {
    ok: true,
    restants: restants.length,
    codes: restants.slice(0, Math.min(1000, max || 500)).map(function (ligne) {
      return [lireTexte_(ligne.idBrevo), lireTexte_(ligne.code)];
    }),
  };
}
function codeACopier_(ligne) {
  return (
    lireTexte_(ligne.idBrevo) && codeValide_(lireTexte_(ligne.code)) && lireTexte_(ligne.codeBrevo) === "" &&
    ["", "Désinscrit ou rejeté", "Adresse de test"].indexOf(lireTexte_(ligne.etat)) >= 0
  );
}

/** Après l'écriture dans Brevo : r.ecrits et r.refuses, listes d'ID Brevo. */
function noterCodes(r) {
  return sousBail_(r.bail === "envoi" ? "envoi" : "synchro", r.jeton, function (classeur) {
    var lignes = toutLire_(classeur, "Magasins");
    var faits = {};
    (r.ecrits || []).forEach(function (id) {
      faits[id] = "OUI";
    });
    (r.refuses || []).forEach(function (id) {
      faits[id] = "REFUSÉ";
    });
    if (!lignes.length) return { ok: true };
    onglet_(classeur, "Magasins").getRange(2, numeroColonne_("Magasins", "codeBrevo"), lignes.length, 1).setValues(
      lignes.map(function (ligne) {
        return [ecrireTexte_(faits[lireTexte_(ligne.idBrevo)] || lireTexte_(ligne.codeBrevo))];
      }),
    );
    return { ok: true };
  });
}

/** Fin de la lecture de Brevo. r.complet : tous les contacts ont été vus, les absents sont sortis de la liste. */
function terminerSynchro(r) {
  return sousBail_("synchro", r.jeton, function (classeur) {
    var lignes = toutLire_(classeur, "Magasins");
    var absents = 0;
    if (r.complet === true && lignes.length) {
      onglet_(classeur, "Magasins").getRange(2, numeroColonne_("Magasins", "etat"), lignes.length, 1).setValues(
        lignes.map(function (ligne) {
          var etat = lireTexte_(ligne.etat);
          var absent = lireTexte_(ligne.idBrevo) && lireTexte_(ligne.synchro) !== String(r.synchro) && etat !== "Adresse de test" && etat !== "Adresse en double";
          if (absent) absents++;
          return [absent ? "Absent de Brevo" : ecrireTexte_(etat)];
        }),
      );
    }
    journal_("Magasins synchronisés", lignes.length + " ligne(s), " + absents + " absent(s) de Brevo");
    return { ok: true, absents: absents };
  });
}

/* ---------- Envois ---------- */

/** Version exacte de l'offre reçue par mail de test (empreinte calculée par le site). */
function noterTest(idOffre, empreinte) {
  return sousVerrou_(function (classeur) {
    var offre = chercherLigne_(classeur, "Offres", "id", idOffre);
    if (!offre) return { ok: false, erreur: "offre_inconnue" };
    modifierLigne_(onglet_(classeur, "Offres"), "Offres", offre, { testEmpreinte: empreinte, testLe: new Date() });
    return { ok: true };
  });
}
function lireTest(idOffre) {
  var offre = chercherLigne_(classeur_(), "Offres", "id", idOffre);
  return offre ? { ok: true, empreinte: lireTexte_(offre.testEmpreinte) } : { ok: false, erreur: "offre_inconnue" };
}

/** Offre telle que la personne l'a vue, comparée à celle du Sheet : mêmes textes, mêmes produits, mêmes prix. */
function memeOffre_(classeur, offre, vue) {
  var decrire = function (o) {
    return JSON.stringify([
      o.objet, o.introduction,
      o.produits.map(function (p) {
        return [
          p.id, p.nom, p.description, p.caracteristiques, p.conditionnement, p.prixPiece, p.piecesParCarton, p.minimum, p.tva,
          p.paiement, p.prixConseille, p.photo,
          // Sans délai : site d'avant, dont le mail annonce 7 à 10 jours.
          p.livraisonMin === undefined ? LIVRAISON_MIN : p.livraisonMin, p.livraisonMax === undefined ? LIVRAISON_MAX : p.livraisonMax,
          p.supplements.map(function (s) {
            return [s.photo, s.legende];
          }),
          // Absente : site d'avant, qui ne la montre pas.
          p.ficheTechnique || null,
        ];
      }),
    ]);
  };
  if (!vue || !Array.isArray(vue.produits) || !vue.produits.length) return false;
  return decrire(vue) === decrire(offreGestion_(offre, produitsDeLOffre_(classeur, lireTexte_(offre.id))));
}
function offreDemo_(vue) {
  return [vue.id].concat(
    vue.produits.map(function (p) {
      return p.id;
    }),
    vue.produits.map(function (p) {
      return p.nom;
    }),
  ).some(function (texte) {
    return String(texte).indexOf(PREFIXE_DEMO) === 0;
  });
}

function chercherEnvoi_(classeur, idOffre) {
  return chercherLigne_(classeur, "Envois", "idOffre", idOffre);
}
function lignesDeLOffre_(classeur, nom, idOffre) {
  return toutLire_(classeur, nom).filter(function (ligne) {
    return lireTexte_(ligne.idOffre) === idOffre;
  });
}
function numerosDe_(lignes) {
  return lignes.map(function (ligne) {
    return ligne._ligne;
  });
}

/**
 * 1re étape : la ligne de l'envoi, « En préparation ». Rien ne peut partir. Une préparation coupée se recommence depuis
 * le début. Un seul envoi réel à la fois.
 */
function creerEnvoi(r) {
  if (["Réel", "Essai"].indexOf(r.mode) < 0 || !r.vue || !(r.parJour > 0) || !(r.total > 0)) return { ok: false, erreur: "invalide" };
  return sousBail_("envoi", r.jeton, function (classeur) {
    var offre = chercherLigne_(classeur, "Offres", "id", r.idOffre);
    if (!offre) return { ok: false, erreur: "offre_inconnue" };
    if (lireTexte_(offre.statut) !== "Brouillon") return { ok: false, erreur: "statut_change", statut: lireTexte_(offre.statut) };
    if (!memeOffre_(classeur, offre, r.vue)) return { ok: false, erreur: "offre_changee" };
    if (r.mode === "Réel" && offreDemo_(r.vue)) return { ok: false, erreur: "demo" };
    var envois = toutLire_(classeur, "Envois");
    var occupe = envois.some(function (envoi) {
      return lireTexte_(envoi.idOffre) !== r.idOffre && lireTexte_(envoi.statut) === "En cours" && lireTexte_(envoi.mode) === "Réel";
    });
    if (occupe && r.mode === "Réel") return { ok: false, erreur: "envoi_en_cours" };
    var ligne = {
      idOffre: r.idOffre, mode: r.mode, statut: "En préparation", creeLe: new Date(), premierJour: r.premierJour, parJour: r.parJour,
      total: r.total, objet: r.objet, reglages: r.reglages, raison: "", changeLe: new Date(),
    };
    var ancien = chercherEnvoi_(classeur, r.idOffre);
    if (ancien && lireTexte_(ancien.statut) !== "En préparation") return { ok: false, erreur: "statut_change", statut: lireTexte_(ancien.statut) };
    supprimerLignes_(onglet_(classeur, "Destinataires"), numerosDe_(lignesDeLOffre_(classeur, "Destinataires", r.idOffre)));
    if (ancien) modifierLigne_(onglet_(classeur, "Envois"), "Envois", ancien, ligne);
    else ajouterLignes_(onglet_(classeur, "Envois"), "Envois", [ligne]);
    return { ok: true };
  });
}

/** 2e étape, par blocs : r.magasins = [code, groupe sensible], dans l'ordre mélangé. L'adresse vient du Sheet, jamais du site. */
function ajouterDestinataires(r) {
  if (!Array.isArray(r.magasins) || !r.magasins.length || r.magasins.length > 5000) return { ok: false, erreur: "invalide" };
  return sousBail_("envoi", r.jeton, function (classeur) {
    var envoi = chercherEnvoi_(classeur, r.idOffre);
    if (!envoi || lireTexte_(envoi.statut) !== "En préparation") return { ok: false, erreur: "statut_change" };
    var deja = lignesDeLOffre_(classeur, "Destinataires", r.idOffre);
    if (deja.length !== r.debut) return { ok: false, erreur: "invalide" };
    var emails = {};
    deja.forEach(function (ligne) {
      emails[lireTexte_(ligne.email)] = true;
    });
    var essai = lireTexte_(envoi.mode) === "Essai";
    var parCode = {};
    toutLire_(classeur, "Magasins").forEach(function (ligne) {
      parCode[lireTexte_(ligne.code)] = ligne;
    });
    var lignes = [];
    var bons = r.magasins.every(function (choisi, i) {
      var magasin = parCode[choisi[0]];
      if (!magasin || !codeValide_(choisi[0])) return false;
      var email = normaliserEmail_(magasin.email);
      var etat = lireTexte_(magasin.etat);
      // Sans code dans le Sheet ET dans Brevo, désinscrit, rejeté ou en double : jamais.
      if (!email || emails[email] || !lireTexte_(magasin.idBrevo) || lireTexte_(magasin.codeBrevo) !== "OUI") return false;
      if (etat && !(essai && etat === "Adresse de test")) return false;
      emails[email] = true;
      lignes.push({
        idOffre: r.idOffre, ordre: r.debut + i + 1, code: choisi[0], email: email, idBrevo: lireTexte_(magasin.idBrevo),
        enseigne: lireTexte_(magasin.enseigne), groupe: choisi[1], lot: "", etat: "",
      });
      return true;
    });
    if (!bons) return { ok: false, erreur: "destinataires" };
    ajouterLignes_(onglet_(classeur, "Destinataires"), "Destinataires", lignes);
    return { ok: true };
  });
}

/** 3e étape : la liste est complète, l'offre s'ouvre (elle est figée) et l'envoi commence. */
function validerEnvoi(r) {
  return sousBail_("envoi", r.jeton, function (classeur) {
    var envoi = chercherEnvoi_(classeur, r.idOffre);
    var offre = chercherLigne_(classeur, "Offres", "id", r.idOffre);
    if (!envoi || !offre || lireTexte_(envoi.statut) !== "En préparation") return { ok: false, erreur: "statut_change" };
    if (lireTexte_(offre.statut) !== "Brouillon" || !memeOffre_(classeur, offre, r.vue)) return { ok: false, erreur: "offre_changee" };
    if (lignesDeLOffre_(classeur, "Destinataires", r.idOffre).length !== lireEntier_(envoi.total)) return { ok: false, erreur: "destinataires" };
    // Textes figés tels qu'ils partent.
    modifierLigne_(onglet_(classeur, "Offres"), "Offres", offre, { statut: "Ouverte" });
    modifierLigne_(onglet_(classeur, "Envois"), "Envois", envoi, { statut: "En cours", changeLe: new Date() });
    journal_("Envoi validé (" + lireTexte_(envoi.mode) + ")", r.idOffre + " · " + envoi.total + " magasin(s)");
    return { ok: true };
  });
}

var STATS = ["envoyes", "arrives", "rejets", "plaintes", "desinscrits", "clics"];
function lotLu_(ligne) {
  var lot = {
    lot: lireEntier_(ligne.lot), jour: lireTexte_(ligne.jour), etape: lireTexte_(ligne.etape), prevus: lireEntier_(ligne.prevus) || 0,
    liste: lireTexte_(ligne.liste), campagne: lireTexte_(ligne.campagne), heure: lireTexte_(ligne.heure),
    enseignes: JSON.parse(String(ligne.enseignes) || "{}"), controle: lireTexte_(ligne.controle), detail: lireTexte_(ligne.detail),
    statsLe: versIso_(ligne.statsLe),
  };
  STATS.forEach(function (cle) {
    lot[cle] = lireEntier_(ligne[cle]);
  });
  return lot;
}

/** Envois du plus récent au plus ancien, leurs lots, et les commandes de chaque offre par enseigne (sans les annulées). */
function lireEnvois() {
  var classeur = classeur_();
  var lots = {};
  toutLire_(classeur, "Lots").forEach(function (ligne) {
    var id = lireTexte_(ligne.idOffre);
    (lots[id] = lots[id] || []).push(lotLu_(ligne));
  });
  var envois = toutLire_(classeur, "Envois").filter(function (ligne) {
    return codeValide_(lireTexte_(ligne.idOffre));
  });
  var commandes = {};
  envois.forEach(function (ligne) {
    commandes[lireTexte_(ligne.idOffre)] = {};
  });
  toutLire_(classeur, "Commandes").forEach(function (ligne) {
    var offre = commandes[lireTexte_(ligne.idOffre)];
    var statut = lireTexte_(ligne.statut);
    if (!offre || statut === "Annulée" || !SUITES_COMMANDE[statut]) return;
    var enseigne = lireTexte_(ligne.enseigne);
    var total = (offre[enseigne] = offre[enseigne] || [0, 0, 0, 0]);
    var ht = lireEntier_(ligne.totalHt) || 0;
    total[0]++;
    total[1] += ht;
    if (statut === "Confirmée" || statut === "Livrée") {
      total[2]++;
      total[3] += ht;
    }
  });
  var offres = {};
  toutLire_(classeur, "Offres").forEach(function (ligne) {
    offres[lireTexte_(ligne.id)] = lireTexte_(ligne.statut);
  });
  return {
    ok: true,
    envois: envois
      .map(function (ligne) {
        var id = lireTexte_(ligne.idOffre);
        return {
          idOffre: id, mode: lireTexte_(ligne.mode), statut: lireTexte_(ligne.statut), creeLe: versIso_(ligne.creeLe),
          premierJour: lireTexte_(ligne.premierJour), parJour: lireEntier_(ligne.parJour) || 0, total: lireEntier_(ligne.total) || 0,
          objet: lireTexte_(ligne.objet), raison: lireTexte_(ligne.raison), offre: offres[id] || "",
          lots: (lots[id] || []).sort(function (a, b) {
            return a.lot - b.lot;
          }),
          // [enseigne, commandes, montant HT, confirmées, montant HT confirmé]
          commandes: Object.keys(commandes[id]).map(function (enseigne) {
            return [enseigne].concat(commandes[id][enseigne]);
          }),
        };
      })
      .reverse(),
  };
}

/** Destinataires d'une offre : ceux d'un lot, ou ceux qui attendent encore (`lot` 0). [ordre, code, ID Brevo, enseigne, groupe] */
function lireDestinataires(idOffre, lot) {
  var destinataires = lignesDeLOffre_(classeur_(), "Destinataires", idOffre).filter(function (ligne) {
    return (lireEntier_(ligne.lot) || 0) === lot && lireTexte_(ligne.etat) === "";
  });
  return {
    ok: true,
    destinataires: destinataires.map(function (ligne) {
      return [lireEntier_(ligne.ordre), lireTexte_(ligne.code), lireTexte_(ligne.idBrevo), lireTexte_(ligne.enseigne), lireTexte_(ligne.groupe)];
    }),
  };
}

/**
 * Attribue des destinataires au lot du jour. Un magasin attribué l'est pour toujours : il ne peut plus entrer dans un autre
 * lot. Refusé s'il existe déjà un lot ce jour-là ou un lot pas terminé.
 */
function creerLot(r) {
  if (!Array.isArray(r.ordres) || !r.ordres.length || !/^\d{4}-\d{2}-\d{2}$/.test(r.jour)) return { ok: false, erreur: "invalide" };
  return sousBail_("envoi", r.jeton, function (classeur) {
    var envoi = chercherEnvoi_(classeur, r.idOffre);
    if (!envoi || lireTexte_(envoi.statut) !== "En cours") return { ok: false, erreur: "arrete" };
    var lots = lignesDeLOffre_(classeur, "Lots", r.idOffre).map(lotLu_);
    var libre = lots.every(function (lot) {
      return lot.jour < r.jour && lot.etape === "Programmé" && lot.controle;
    });
    if (!libre || r.ordres.length > lireEntier_(envoi.parJour)) return { ok: false, erreur: "invalide" };
    var numero = lots.length + 1;
    var destinataires = lignesDeLOffre_(classeur, "Destinataires", r.idOffre);
    var choisis = {};
    r.ordres.forEach(function (ordre) {
      choisis[ordre] = true;
    });
    var pris = destinataires.filter(function (ligne) {
      return choisis[lireEntier_(ligne.ordre)] && !lireEntier_(ligne.lot) && !lireTexte_(ligne.etat);
    });
    if (pris.length !== r.ordres.length || Object.keys(choisis).length !== r.ordres.length) return { ok: false, erreur: "destinataires" };
    pris.forEach(function (ligne) {
      ligne.lot = numero;
    });
    ecrireColonne_(classeur, "Destinataires", "lot", destinataires);
    ajouterLignes_(onglet_(classeur, "Lots"), "Lots", [
      { idOffre: r.idOffre, lot: numero, jour: r.jour, etape: "Préparé", prevus: pris.length, enseignes: "{}" },
    ]);
    return { ok: true, lot: numero };
  });
}

/** Réécrit une seule colonne, de la première à la dernière ligne données (elles se suivent dans l'onglet). */
function ecrireColonne_(classeur, nom, cle, lignes) {
  if (!lignes.length) return;
  var parNumero = {};
  lignes.forEach(function (ligne) {
    parNumero[ligne._ligne] = ligne;
  });
  var debut = lignes[0]._ligne;
  var nombre = lignes[lignes.length - 1]._ligne - debut + 1;
  if (nombre !== lignes.length) throw new Error("Onglet « " + nom + " » : les lignes d'une même offre doivent se suivre.");
  var colonne = numeroColonne_(nom, cle);
  onglet_(classeur, nom).getRange(debut, colonne, nombre, 1).setValues(
    lignes.map(function (ligne) {
      return [cellule_(ONGLETS[nom][colonne - 1], ligne[cle])];
    }),
  );
}

/** Étapes d'un lot. Tout ce qui rapproche d'un départ est refusé dès que l'envoi n'est plus « En cours ». */
var ETAPES = ["Préparé", "Liste demandée", "Liste prête", "Campagne demandée", "Brouillon prêt", "Programmation", "Programmé"];
var CHAMPS_LOT = ["etape", "jour", "liste", "campagne", "heure", "enseignes", "controle", "detail", "prevus"];
function noterLot(r) {
  return sousBail_("envoi", r.jeton, function (classeur) {
    var envoi = chercherEnvoi_(classeur, r.idOffre);
    var lots = lignesDeLOffre_(classeur, "Lots", r.idOffre);
    var lot = lots.filter(function (ligne) {
      return lireEntier_(ligne.lot) === r.lot;
    })[0];
    var changements = {};
    var connus = Object.keys(r.changements || {}).every(function (cle) {
      changements[cle] = r.changements[cle];
      return CHAMPS_LOT.indexOf(cle) >= 0;
    });
    if (!envoi || !lot || !connus || (changements.etape && ETAPES.indexOf(changements.etape) < 0)) return { ok: false, erreur: "invalide" };
    var enCours = lireTexte_(envoi.statut) === "En cours";
    // « Programmé » constate un fait : il se note toujours. Le site suspend alors la campagne si l'envoi est arrêté.
    if (changements.etape && changements.etape !== "Programmé" && !enCours) return { ok: false, erreur: "arrete" };
    if (changements.jour) {
      var double = lots.some(function (autre) {
        return autre !== lot && lireTexte_(autre.jour) === changements.jour;
      });
      if (double) return { ok: false, erreur: "invalide" };
    }
    modifierLigne_(onglet_(classeur, "Lots"), "Lots", lot, changements);
    if (changements.etape === "Programmé") {
      noterDernierEnvoi_(classeur, r.idOffre, r.lot);
      journal_("Lot programmé", r.idOffre + " · lot " + r.lot + " · " + (changements.heure || lireTexte_(lot.heure)));
    }
    return { ok: true, enCours: enCours };
  });
}
/** Campagne suspendue avant tout départ : le lot redevient un brouillon, que seule une reprise peut reprogrammer. Sans bail. */
function noterSuspension(r) {
  return sousVerrou_(function (classeur) {
    var envoi = chercherEnvoi_(classeur, r.idOffre);
    var lot = lignesDeLOffre_(classeur, "Lots", r.idOffre).filter(function (ligne) {
      return lireEntier_(ligne.lot) === r.lot;
    })[0];
    if (!envoi || !lot || lireTexte_(envoi.statut) === "En cours") return { ok: false, erreur: "invalide" };
    modifierLigne_(onglet_(classeur, "Lots"), "Lots", lot, { etape: "Brouillon prêt", heure: "", controle: "", detail: "Suspendu avant le départ" });
    return { ok: true };
  });
}

function noterDernierEnvoi_(classeur, idOffre, lot) {
  var codes = {};
  lignesDeLOffre_(classeur, "Destinataires", idOffre).forEach(function (ligne) {
    if (lireEntier_(ligne.lot) === lot && !lireTexte_(ligne.etat)) codes[lireTexte_(ligne.code)] = true;
  });
  var maintenant = new Date();
  var magasins = toutLire_(classeur, "Magasins");
  magasins.forEach(function (ligne) {
    if (codes[lireTexte_(ligne.code)]) ligne.dernierEnvoi = maintenant;
  });
  ecrireColonne_(classeur, "Magasins", "dernierEnvoi", magasins);
}

/** Magasins retirés d'un lot au dernier contrôle (désinscrits depuis, sortis de la base…). Ils ne reviennent pas. */
function ecarterDestinataires(r) {
  return sousBail_("envoi", r.jeton, function (classeur) {
    var destinataires = lignesDeLOffre_(classeur, "Destinataires", r.idOffre);
    destinataires.forEach(function (ligne) {
      if (lireEntier_(ligne.lot) === r.lot && r.codes.indexOf(lireTexte_(ligne.code)) >= 0) ligne.etat = "Écarté";
    });
    ecrireColonne_(classeur, "Destinataires", "etat", destinataires);
    return { ok: true };
  });
}

var SUITES_ENVOI = { "En cours": ["Arrêté", "Terminé"], "Arrêté": ["En cours"] };
/**
 * Arrêt, reprise, fin. SANS bail : un arrêt passe toujours, même pendant la préparation d'un lot. r.mail : prévenir
 * DESTINATAIRE_TEST, une seule fois, au moment où l'envoi passe à « Arrêté ».
 */
function changerEnvoi(r) {
  return sousVerrou_(function (classeur) {
    var envoi = chercherEnvoi_(classeur, r.idOffre);
    if (!envoi) return { ok: false, erreur: "offre_inconnue" };
    var statut = lireTexte_(envoi.statut);
    if (statut !== r.de) return { ok: false, erreur: "statut_change", statut: statut };
    if ((SUITES_ENVOI[statut] || []).indexOf(r.vers) < 0) return { ok: false, erreur: "invalide" };
    if (r.vers === "En cours") {
      var occupe = toutLire_(classeur, "Envois").some(function (autre) {
        return lireTexte_(autre.idOffre) !== r.idOffre && lireTexte_(autre.statut) === "En cours" && lireTexte_(autre.mode) === "Réel";
      });
      if (occupe && lireTexte_(envoi.mode) === "Réel") return { ok: false, erreur: "envoi_en_cours" };
      // La personne a vu les chiffres : les lots déjà partis ne provoquent plus d'arrêt.
      lignesDeLOffre_(classeur, "Lots", r.idOffre).forEach(function (lot) {
        // Encore en « Programmation » ici : le site a constaté que des mails sont partis. Il ne repartira pas.
        if (["Programmé", "Programmation"].indexOf(lireTexte_(lot.etape)) >= 0 && (r.lotsVus || []).indexOf(lireEntier_(lot.lot)) >= 0) {
          modifierLigne_(onglet_(classeur, "Lots"), "Lots", lot, { etape: "Programmé", controle: "Repris" });
        }
      });
    }
    modifierLigne_(onglet_(classeur, "Envois"), "Envois", envoi, {
      statut: r.vers, raison: r.vers === "En cours" ? "" : r.raison || "", changeLe: new Date(),
    });
    journal_("Envoi : " + r.vers, r.idOffre + (r.raison ? " · " + r.raison : ""));
    SpreadsheetApp.flush();
    if (r.vers === "Arrêté" && r.mail) {
      try {
        envoyerMail_(proprietes_().getProperty("DESTINATAIRE_TEST"), r.mail, {});
      } catch (erreur) {
        console.error("Mail d'arrêt : " + erreur.message);
        return { ok: true, mail: false };
      }
    }
    return { ok: true, mail: true };
  });
}

/** Résultats lus dans Brevo : r.lots = [{ lot, envoyes, arrives, … }]. Sans bail : ce ne sont que des chiffres. */
function noterStats(r) {
  return sousVerrou_(function (classeur) {
    var lots = lignesDeLOffre_(classeur, "Lots", r.idOffre);
    (r.lots || []).forEach(function (stats) {
      lots.forEach(function (ligne) {
        if (lireEntier_(ligne.lot) !== stats.lot) return;
        var changements = { statsLe: new Date() };
        STATS.forEach(function (cle) {
          changements[cle] = stats[cle];
        });
        modifierLigne_(onglet_(classeur, "Lots"), "Lots", ligne, changements);
      });
    });
    return { ok: true };
  });
}

/* ==========================================================================
   Essais de connexion à /gestion, comptés pour tous les serveurs du site (CacheService)
   ========================================================================== */

/** Compte un essai AVANT la vérification du mot de passe : des essais simultanés ne passent pas la limite. */
function compterEssai(cle) {
  if (typeof cle !== "string" || !/^[A-Za-z0-9_-]{20,64}$/.test(cle)) return { ok: false, erreur: "invalide" };
  return sousVerrou_(function () {
    var cache = CacheService.getScriptCache();
    // Dates des essais : chacun compte pendant 15 minutes.
    var limite = Date.now() - ESSAIS_DUREE_S * 1000;
    var essais = JSON.parse(cache.get("essais:" + cle) || "[]").filter(function (date) {
      return date > limite;
    });
    if (essais.length >= ESSAIS_MAX) return { ok: true, bloque: true };
    essais.push(Date.now());
    cache.put("essais:" + cle, JSON.stringify(essais), ESSAIS_DUREE_S);
    return { ok: true, bloque: false };
  }, true);
}

function effacerEssais(cle) {
  if (typeof cle === "string") CacheService.getScriptCache().remove("essais:" + cle);
  return { ok: true };
}

function reponseJson_(objet) {
  return ContentService.createTextOutput(JSON.stringify(objet)).setMimeType(ContentService.MimeType.JSON);
}

/** Vérification depuis un navigateur : l'adresse de l'application web doit afficher {"ok":true,…}. */
function doGet() {
  return reponseJson_({ ok: true, service: "Machine à offres BSA" });
}

function doPost(evenement) {
  var requete;
  try {
    requete = JSON.parse(evenement.postData.contents);
  } catch (erreur) {
    return reponseJson_({ ok: false, erreur: "invalide" });
  }
  if (!requete || !secretValide_(requete.secret, proprietes_().getProperty("SECRET"))) {
    return reponseJson_({ ok: false, erreur: "secret" });
  }
  REQUETE = nouvelleRequete_();
  try {
    var action = Object.prototype.hasOwnProperty.call(ACTIONS, requete.action) ? ACTIONS[requete.action] : null;
    return reponseJson_(action ? action(requete) : { ok: false, erreur: "invalide" });
  } catch (erreur) {
    console.error(String(requete.action) + " : " + erreur.message);
    return reponseJson_({ ok: false, erreur: "serveur" });
  }
}

var ACTIONS = {
  lireOffre: function (r) { return lireOffre(r.idOffre, r.codeMagasin); },
  creerCommande: function (r) { return creerCommande(r.donnees); },
  lirePhoto: function (r) { return lirePhoto(r.idPhoto, r.gestion); },
  lireFicheTechnique: function (r) { return lireFicheTechnique(r.idFiche, r.gestion); },
  lireGestion: function () { return lireGestion(); },
  enregistrerProduit: function (r) { return enregistrerProduit(r.donnees); },
  archiverProduit: function (r) { return archiverProduit(r.id, r.archive); },
  cocherProduits: function (r) { return cocherProduits(r.ids, r.selectionne); },
  enregistrerPhoto: function (r) { return enregistrerPhoto(r.type, r.base64); },
  enregistrerFicheTechnique: function (r) { return enregistrerFicheTechnique(r.base64); },
  lireOffreGestion: function (r) { return lireOffreGestion(r.idOffre); },
  creerOffre: function () { return creerOffre(); },
  enregistrerTextes: function (r) { return enregistrerTextes(r.idOffre, r.objet, r.introduction); },
  changerStatutOffre: function (r) { return changerStatutOffre(r.idOffre, r.de, r.vers); },
  lireCommandes: function () { return lireCommandes(); },
  lireCommande: function (r) { return lireCommande(r.numero); },
  changerStatutCommande: function (r) { return changerStatutCommande(r.numero, r.de, r.vers); },
  envoyerMailsCommande: function (r) { return envoyerMailsCommande(r.donnees); },
  envoyerMailTest: function (r) { return envoyerMailTest(r.donnees); },
  compterEssai: function (r) { return compterEssai(r.cle); },
  effacerEssais: function (r) { return effacerEssais(r.cle); },
  prendreBail: function (r) { return prendreBail(r.nom, r.jeton, r.secondes); },
  rendreBail: function (r) { return rendreBail(r.nom, r.jeton); },
  lireReglages: function () { return lireReglages(); },
  ecrireReglage: function (r) { return ecrireReglage(r.cle, r.valeur); },
  lireMagasins: function (r) { return lireMagasins(r.codes); },
  fusionnerMagasins: function (r) { return fusionnerMagasins(r); },
  codesAEcrire: function (r) { return codesAEcrire(r.max); },
  noterCodes: function (r) { return noterCodes(r); },
  terminerSynchro: function (r) { return terminerSynchro(r); },
  noterTest: function (r) { return noterTest(r.idOffre, r.empreinte); },
  lireTest: function (r) { return lireTest(r.idOffre); },
  creerEnvoi: function (r) { return creerEnvoi(r); },
  ajouterDestinataires: function (r) { return ajouterDestinataires(r); },
  validerEnvoi: function (r) { return validerEnvoi(r); },
  lireEnvois: function () { return lireEnvois(); },
  lireDestinataires: function (r) { return lireDestinataires(r.idOffre, r.lot); },
  creerLot: function (r) { return creerLot(r); },
  noterLot: function (r) { return noterLot(r); },
  ecarterDestinataires: function (r) { return ecarterDestinataires(r); },
  changerEnvoi: function (r) { return changerEnvoi(r); },
  noterStats: function (r) { return noterStats(r); },
  noterSuspension: function (r) { return noterSuspension(r); },
};

/* ==========================================================================
   À lancer à la main depuis l'éditeur
   ========================================================================== */

/**
 * Colonnes manquantes à la fin d'un onglet existant. S'arrête si un en-tête déjà là n'est pas celui attendu : rien n'est
 * déplacé, renommé ni effacé.
 */
function colonnesManquantes_(feuille, nom) {
  var colonnes = ONGLETS[nom];
  var largeur = Math.min(colonnes.length, feuille.getMaxColumns());
  var entetes = feuille.getRange(1, 1, 1, largeur).getValues()[0].map(function (entete) {
    return String(entete).trim();
  });
  var presentes = 0;
  while (presentes < largeur && entetes[presentes]) presentes++;
  colonnes.forEach(function (colonne, i) {
    if (i < largeur && entetes[i] && (i >= presentes || entetes[i] !== colonne[1])) {
      throw new Error("Onglet « " + nom + " » : la colonne " + (i + 1) + " devrait s'appeler « " + colonne[1] + " ». Rien n'a été modifié.");
    }
  });
  return colonnes.slice(presentes);
}

/** En-têtes et formats des colonnes, à partir de `debut`. */
function poserColonnes_(feuille, colonnes, debut) {
  if (!colonnes.length) return;
  var manque = debut + colonnes.length - 1 - feuille.getMaxColumns();
  if (manque > 0) feuille.insertColumnsAfter(feuille.getMaxColumns(), manque);
  var entetes = colonnes.map(function (colonne) {
    return colonne[1];
  });
  feuille.getRange(1, debut, 1, colonnes.length).setValues([entetes]).setFontWeight("bold");
  // Formats posés sur toute la colonne : un collage de magasins garde ses zéros.
  colonnes.forEach(function (colonne, i) {
    feuille.getRange(2, debut + i, feuille.getMaxRows() - 1, 1).setNumberFormat(FORMATS[colonne[2]]);
  });
}

/**
 * Crée ce qui manque : onglets, colonnes (à la fin), dossier des photos. N'efface et ne déplace jamais rien ; à relancer
 * sans risque après chaque mise à jour du script.
 */
function initialiser() {
  REQUETE = nouvelleRequete_();
  var classeur;
  try {
    classeur = classeur_();
  } catch (erreur) {
    classeur = SpreadsheetApp.create(NOM_CLASSEUR);
  }
  classeur.rename(NOM_CLASSEUR);
  classeur.setSpreadsheetTimeZone(FUSEAU);
  proprietes_().setProperty("SHEET_ID", classeur.getId());

  // Tous les onglets existants sont contrôlés avant la première écriture.
  var manquantes = {};
  Object.keys(ONGLETS).forEach(function (nom) {
    var feuille = classeur.getSheetByName(nom);
    manquantes[nom] = feuille ? colonnesManquantes_(feuille, nom) : ONGLETS[nom];
  });
  Object.keys(ONGLETS).forEach(function (nom) {
    var feuille = classeur.getSheetByName(nom);
    if (!feuille) {
      feuille = classeur.insertSheet(nom);
      feuille.setFrozenRows(1);
    }
    poserColonnes_(feuille, manquantes[nom], ONGLETS[nom].length - manquantes[nom].length + 1);
  });
  // Onglet vide créé par défaut par Google (« Feuille 1 »).
  classeur.getSheets().forEach(function (feuille) {
    if (!ONGLETS[feuille.getName()] && feuille.getLastRow() === 0) classeur.deleteSheet(feuille);
  });

  var dossier = dossierPhotos_();
  ["SECRET", "DESTINATAIRE_COMMANDES", "DESTINATAIRE_TEST"].forEach(function (cle) {
    if (!proprietes_().getProperty(cle)) Logger.log("ATTENTION : la propriété " + cle + " n'est pas définie.");
  });
  Logger.log("Classeur prêt : " + classeur.getUrl());
  Logger.log("Dossier des photos : " + dossier.getUrl());
}

/** Dossier Drive privé des photos (FOLDER_ID, sinon retrouvé par son nom, sinon créé). */
function dossierPhotos_() {
  var id = proprietes_().getProperty("FOLDER_ID");
  if (id) {
    try {
      return DriveApp.getFolderById(id);
    } catch (erreur) {
      // Dossier supprimé : on en recrée un.
    }
  }
  var existants = DriveApp.getFoldersByName(NOM_DOSSIER_PHOTOS);
  var dossier = existants.hasNext() ? existants.next() : DriveApp.createFolder(NOM_DOSSIER_PHOTOS);
  proprietes_().setProperty("FOLDER_ID", dossier.getId());
  return dossier;
}

/** Code aléatoire non devinable : 20 caractères. `prefixe` remplace les premiers (démonstration). */
function codeAleatoire_(prefixe) {
  var octets = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Utilities.getUuid());
  var code = octets
    .map(function (octet) {
      return ALPHABET.charAt(octet & 31);
    })
    .join("");
  return ((prefixe || "") + code).slice(0, 20);
}

/** Supprime des lignes, de bas en haut (les numéros restants ne bougent pas), par blocs de lignes qui se suivent. */
function supprimerLignes_(feuille, numeros) {
  var restantes = numeros.slice().sort(function (a, b) {
    return a - b;
  });
  while (restantes.length) {
    var premiere = restantes.pop();
    var nombre = 1;
    while (restantes.length && restantes[restantes.length - 1] === premiere - 1) {
      premiere = restantes.pop();
      nombre++;
    }
    feuille.deleteRows(premiere, nombre);
  }
}

/** Lignes dont la colonne commence par DEMO, sans charger l'onglet. */
function lignesDemo_(feuille, nom, cle) {
  var derniere = feuille.getLastRow();
  if (derniere < 2) return [];
  return feuille
    .getRange(2, numeroColonne_(nom, cle), derniere - 1, 1)
    .createTextFinder(PREFIXE_DEMO)
    .matchCase(true)
    .findAll()
    .filter(function (plage) {
      return String(plage.getValue()).indexOf(PREFIXE_DEMO) === 0;
    })
    .map(function (plage) {
      return plage.getRow();
    });
}

/** Produits de démonstration : tout est inventé. */
var PRODUITS_DEMO = [
  { nom: "DEMO Biscuits nappés 200 g", description: "Biscuits croustillants nappés de chocolat.", caracteristiques: "Poids net : 200 g\nDDM : 9 mois", conditionnement: "Étui carton\nCarton prêt à poser en rayon", prixPiece: 85, piecesParCarton: 24, minimum: 4, tva: 5.5, paiement: "À 30 jours", prixConseille: 149, photo: true },
  { nom: "DEMO Lessive liquide 2 L", description: "Lessive liquide pour blanc et couleurs, efficace dès 30 °C.", caracteristiques: "Contenance : 2 L\nEnviron 40 lavages", conditionnement: "Bidon avec bouchon doseur", prixPiece: 325, piecesParCarton: 6, minimum: 8, tva: 20, paiement: "À 30 jours", prixConseille: 599 },
  { nom: "DEMO Café moulu 250 g", description: "Café moulu pour cafetière filtre.", caracteristiques: "Poids net : 250 g\nDDM : 18 mois", conditionnement: "", prixPiece: 199, piecesParCarton: 20, minimum: 3, tva: 5.5, paiement: "À 45 jours", prixConseille: null },
  { nom: "DEMO Gel douche 750 ml", description: "Gel douche au format familial.", caracteristiques: "Contenance : 750 ml", conditionnement: "Flacon avec bouchon clapet", prixPiece: 115, piecesParCarton: 12, minimum: 6, tva: 20, paiement: "À la livraison", prixConseille: 249 },
  { nom: "DEMO Boisson pétillante aux fruits, lot de 6 bouteilles de 33 cl", description: "", caracteristiques: "Volume : 6 × 33 cl", conditionnement: "Lot sous film", prixPiece: 245, piecesParCarton: 4, minimum: 10, tva: 5.5, paiement: "À 30 jours", prixConseille: 250 },
  { nom: "DEMO Crackers salés 100 g", description: "Crackers pour l'apéritif.", caracteristiques: "", conditionnement: "", prixPiece: 62, piecesParCarton: 30, minimum: 1, tva: 10, paiement: "À la commande", prixConseille: 119 },
];
var PHOTO_DEMO =
  "iVBORw0KGgoAAAANSUhEUgAAAZAAAAEsAgMAAACQ2Q1RAAAACVBMVEX///+KiopSUlLaGJVfAAAACXBIWXMAAAsTAAALEwEAmpwYAAAAcklEQVR42u3NoQ0AIAwAsBkM12H4D82Vu2GCLCTtA40AAAAAAAAA+s1bcCQSiUQikUgkEolEIpF0JmMXLIlEIpFIJBKJRCKRSCQSiUQikUgkEolEIpFIJBKJRCKRSCQSiUQikUgkEonk1wQAAAAAAHgvAYEHQmddk9VGAAAAAElFTkSuQmCC";
var MAGASINS_DEMO = [
  { enseigne: "DEMO Enseigne", magasin: "DEMO Magasin Exemple", societe: "Exemple Distribution SAS", siret: "00000000000000", contact: "Claude Exemple", telephone: "01 99 00 12 34", email: "achats@magasin.example", adresse: "12 rue de l'Exemple", codePostal: "01000", ville: "Exempleville" },
  { enseigne: "DEMO Enseigne", magasin: "DEMO Magasin au nom volontairement très long pour vérifier l'en-tête" },
];

function afficherLiensDemo_(idOffre, codes) {
  codes.forEach(function (code, i) {
    ADRESSES_TEST.forEach(function (adresse) {
      Logger.log("Magasin " + (i + 1) + " : " + adresse + "/offres?o=" + idOffre + "&m=" + code);
    });
  });
}

/** Crée 6 produits fictifs, une offre ouverte et 2 magasins fictifs ; affiche les liens de test. */
function creerDemo() {
  var verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    REQUETE = nouvelleRequete_();
    var classeur = classeur_();
    var offres = onglet_(classeur, "Offres");
    var magasins = onglet_(classeur, "Magasins");
    var dejaLa = lignesDemo_(offres, "Offres", "id");
    if (dejaLa.length) {
      Logger.log("La démonstration existe déjà. Pour repartir de zéro : supprimerDemo, puis creerDemo.");
      afficherLiensDemo_(
        lireTexte_(lireLigne_(offres, "Offres", dejaLa[0]).id),
        lignesDemo_(magasins, "Magasins", "code").map(function (n) {
          return lireTexte_(lireLigne_(magasins, "Magasins", n).code);
        }),
      );
      return;
    }

    var maintenant = new Date();
    var idOffre = codeAleatoire_(PREFIXE_DEMO);
    var produits = PRODUITS_DEMO.map(function (modele, i) {
      var produit = {};
      Object.keys(modele).forEach(function (cle) {
        produit[cle] = modele[cle];
      });
      produit.id = codeAleatoire_(PREFIXE_DEMO);
      produit.photo = modele.photo
        ? dossierPhotos_().createFile(Utilities.newBlob(Utilities.base64Decode(PHOTO_DEMO), "image/png", "DEMO photo.png")).getId()
        : "";
      produit.selectionne = "OUI";
      produit.archive = "NON";
      produit.creeLe = maintenant;
      produit.modifieLe = maintenant;
      produit.idOffre = idOffre;
      produit.ordre = i + 1;
      return produit;
    });
    var fiches = MAGASINS_DEMO.map(function (modele) {
      var magasin = { code: codeAleatoire_(PREFIXE_DEMO) };
      Object.keys(modele).forEach(function (cle) {
        magasin[cle] = modele[cle];
      });
      return magasin;
    });
    ajouterLignes_(onglet_(classeur, "Produits"), "Produits", produits);
    ajouterLignes_(onglet_(classeur, "Produits des offres"), "Produits des offres", produits);
    ajouterLignes_(magasins, "Magasins", fiches);
    ajouterLignes_(offres, "Offres", [{ id: idOffre, titre: "DEMO Offres de la semaine", statut: "Ouverte", creeLe: maintenant }]);
    journal_("Démonstration créée", "6 produits, 1 offre, 2 magasins");
    ecrireJournal_();
    SpreadsheetApp.flush();
    afficherLiensDemo_(
      idOffre,
      fiches.map(function (magasin) {
        return magasin.code;
      }),
    );
  } finally {
    verrou.releaseLock();
  }
}

/** Supprime uniquement la démonstration : produits, offre, magasins, photo, et les commandes passées dessus. */
function supprimerDemo() {
  var verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    REQUETE = nouvelleRequete_();
    var classeur = classeur_();
    var commandes = onglet_(classeur, "Commandes");
    var lignes = onglet_(classeur, "Lignes");
    var commandesDemo = toutLire_(classeur, "Commandes")
      .filter(function (ligne) {
        return estDemo_(ligne, []);
      })
      .map(function (ligne) {
        return ligne._ligne;
      });
    commandesDemo.forEach(function (n) {
      var numero = lireTexte_(lireLigne_(commandes, "Commandes", n).numero);
      supprimerLignes_(lignes, trouverLignes_(lignes, "Lignes", "numero", numero));
    });
    supprimerLignes_(commandes, commandesDemo);

    var produits = onglet_(classeur, "Produits");
    var produitsDemo = lignesDemo_(produits, "Produits", "id");
    produitsDemo.forEach(function (n) {
      var photo = lireTexte_(lireLigne_(produits, "Produits", n).photo);
      if (!photo) return;
      try {
        var fichier = DriveApp.getFileById(photo);
        if (fichier.getName().indexOf(PREFIXE_DEMO) === 0) fichier.setTrashed(true);
      } catch (erreur) {
        // Photo déjà supprimée.
      }
    });
    supprimerLignes_(produits, produitsDemo);
    // Offres préparées dans /gestion avec seulement des produits de démonstration.
    var parOffre = {};
    toutLire_(classeur, "Produits des offres").forEach(function (ligne) {
      var id = lireTexte_(ligne.idOffre);
      parOffre[id] = parOffre[id] !== false && lireTexte_(ligne.id).indexOf(PREFIXE_DEMO) === 0;
    });
    [["Produits des offres", "idOffre"], ["Offres", "id"]].forEach(function (cible) {
      var feuille = onglet_(classeur, cible[0]);
      var lignes = toutLire_(classeur, cible[0]).filter(function (ligne) {
        return parOffre[lireTexte_(ligne[cible[1]])] === true;
      });
      supprimerLignes_(feuille, lignes.map(function (ligne) {
        return ligne._ligne;
      }));
    });
    [["Produits des offres", "idOffre"], ["Offres", "id"], ["Magasins", "code"]].forEach(function (cible) {
      var feuille = onglet_(classeur, cible[0]);
      supprimerLignes_(feuille, lignesDemo_(feuille, cible[0], cible[1]));
    });
    journal_("Démonstration supprimée", commandesDemo.length + " commande(s) de démonstration");
    ecrireJournal_();
    SpreadsheetApp.flush();
    Logger.log("Démonstration supprimée.");
  } finally {
    verrou.releaseLock();
  }
}
