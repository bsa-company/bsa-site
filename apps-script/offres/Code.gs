/**
 * BSA Company — machine à offres → Google Sheet « Offres magasins BSA » (compte contact@).
 *
 * Projet Apps Script DISTINCT de celui des formulaires (apps-script/Code.gs). Publié en « application web »
 * (Exécuter en tant que : moi / Accès : tout le monde). Seul le serveur du site l'appelle, en POST JSON :
 *   { secret, action, … } → { ok: true, … } ou { ok: false, erreur: "…" }
 * Actions : lireOffre, creerCommande, lirePhoto. À lancer à la main : initialiser, creerDemo, supprimerDemo.
 *
 * AUCUN SECRET, AUCUN VRAI PRIX, AUCUN MAGASIN DANS CE FICHIER : il est versionné dans un dépôt PUBLIC.
 * Propriétés du script : SECRET (obligatoire, même valeur que OFFRES_SCRIPT_SECRET sur le site) ; SHEET_ID et
 * FOLDER_ID (remplies par initialiser).
 *
 * Règles : montants en centimes entiers ; TVA écrite 20, 10 ou 5,5 ; ne pas déplacer ni renommer les colonnes (le
 * script s'arrête plutôt que de lire un prix dans la mauvaise colonne). Tests : npm run test:offres.
 */

var NOM_CLASSEUR = "Offres magasins BSA";
var NOM_DOSSIER_PHOTOS = "Photos offres BSA";
var ADRESSES_TEST = ["http://localhost:3000", "https://www.bsa-company.com"];
var FUSEAU = "Europe/Paris";
var CARTONS_MAX = 999;
var LONGUEUR_MAX_CELLULE = 5000;
/** La réponse du site est limitée à 4,5 Mo. */
var PHOTO_MAX_OCTETS = 4 * 1024 * 1024;
var TYPES_PHOTO = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];
var TAUX_TVA = [200, 100, 55]; // en millièmes
var MODES_PAIEMENT = ["À la commande", "À la livraison", "À 30 jours", "À 45 jours", "À 60 jours"];
/** Les vrais codes sont en minuscules : ce préfixe ne désigne que les données de démonstration. */
var PREFIXE_DEMO = "DEMO";
var ALPHABET = "abcdefghijkmnpqrstuvwxyz23456789"; // 32 signes, sans l, o, 0, 1

/** Onglets : colonnes [clé, en-tête, type]. Types : t = texte, n = nombre entier, v = TVA, d = date. */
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
    ["stock", "Stock cartons", "n"],
    ["tva", "TVA", "v"],
    ["paiement", "Paiement", "t"],
    ["prixConseille", "Prix conseillé TTC (centimes)", "n"],
    ["photo", "ID photo Drive", "t"],
    ["selectionne", "Sélectionné", "t"],
    ["archive", "Archivé", "t"],
    ["creeLe", "Créé le", "d"],
    ["modifieLe", "Modifié le", "d"],
  ],
  "Offres": [
    ["id", "ID", "t"],
    ["titre", "Titre", "t"],
    ["statut", "Statut", "t"],
    ["creeLe", "Créée le", "d"],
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
    ["aRecommander", "À recommander", "t"],
    ["statut", "Statut", "t"],
    ["observations", "Observations", "t"],
    ["cle", "Clé anti-doublon", "t"],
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
    ["aRecommander", "Cartons à recommander", "n"],
  ],
  "Journal": [
    ["date", "Date", "d"],
    ["action", "Action", "t"],
    ["detail", "Détail", "t"],
  ],
};
var FORMATS = { t: "@", n: "0", v: "0.0", d: "dd/mm/yyyy hh:mm" };

/** Coordonnées saisies par le magasin → longueur maximale. */
var COORDONNEES = {
  magasin: 160, societe: 160, siret: 20, contact: 120, telephone: 40, email: 254, adresse: 300, codePostal: 10,
  ville: 120, facturationAdresse: 300, facturationCodePostal: 10, facturationVille: 120, observations: 500,
};
var COORDONNEES_FACULTATIVES = ["facturationAdresse", "facturationCodePostal", "facturationVille", "observations"];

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
function produitValide_(ligne, stock) {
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
    paiement: lireTexte_(ligne.paiement) || "À 30 jours",
    prixConseille: lireEntier_(ligne.prixConseille) || null,
    photo: lireTexte_(ligne.photo) || null,
    stock: stock,
  };
  var valide =
    codeValide_(produit.id) &&
    produit.nom &&
    produit.prixPiece > 0 &&
    produit.piecesParCarton > 0 &&
    produit.minimum > 0 &&
    produit.minimum <= CARTONS_MAX &&
    produit.tva !== null &&
    MODES_PAIEMENT.indexOf(produit.paiement) >= 0;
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
  var quantites = donnees.quantites;
  if (!quantites || typeof quantites !== "object" || !Object.keys(quantites).length) return false;
  var bonnes = Object.keys(quantites).every(function (id) {
    var n = quantites[id];
    return codeValide_(id) && typeof n === "number" && Math.floor(n) === n && n >= 1 && n <= CARTONS_MAX;
  });
  if (!bonnes || !donnees.coordonnees || typeof donnees.coordonnees !== "object") return false;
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

function classeur_() {
  var id = proprietes_().getProperty("SHEET_ID");
  if (id) return SpreadsheetApp.openById(id);
  var actif = SpreadsheetApp.getActiveSpreadsheet();
  if (actif) return actif;
  throw new Error("Classeur introuvable : lancez initialiser().");
}

/** Onglet dont les en-têtes sont exactement ceux attendus ; sinon on s'arrête (colonne déplacée, onglet absent). */
function onglet_(classeur, nom) {
  var feuille = classeur.getSheetByName(nom);
  if (!feuille) throw new Error("Onglet « " + nom + " » absent : lancez initialiser().");
  var colonnes = ONGLETS[nom];
  var entetes = feuille.getRange(1, 1, 1, colonnes.length).getValues()[0];
  colonnes.forEach(function (colonne, i) {
    if (String(entetes[i]).trim() !== colonne[1]) {
      throw new Error("Onglet « " + nom + " » : la colonne " + (i + 1) + " devrait s'appeler « " + colonne[1] + " ».");
    }
  });
  return feuille;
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

/** Stock de tous les produits, en une lecture : ID → { ligne, stock }. */
function lireStocks_(classeur) {
  var feuille = onglet_(classeur, "Produits");
  var derniere = feuille.getLastRow();
  var stocks = {};
  if (derniere < 2) return stocks;
  var colonneStock = numeroColonne_("Produits", "stock");
  feuille
    .getRange(2, 1, derniere - 1, colonneStock)
    .getValues()
    .forEach(function (valeurs, i) {
      stocks[lireTexte_(valeurs[0])] = { ligne: i + 2, stock: lireEntier_(valeurs[colonneStock - 1]) || 0 };
    });
  return stocks;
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

/** Ajoute des lignes en bas de l'onglet, format posé AVANT les valeurs (sinon Sheets mange les zéros). */
function ajouterLignes_(feuille, nom, objets) {
  if (!objets.length) return;
  var colonnes = ONGLETS[nom];
  var debut = feuille.getLastRow() + 1;
  var manque = debut + objets.length - 1 - feuille.getMaxRows();
  if (manque > 0) feuille.insertRowsAfter(feuille.getMaxRows(), manque);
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
        var valeur = objet[colonne[0]];
        if (colonne[2] === "t") return ecrireTexte_(valeur);
        return valeur === undefined || valeur === null ? "" : valeur;
      });
    }),
  );
}

function journal_(classeur, action, detail) {
  ajouterLignes_(onglet_(classeur, "Journal"), "Journal", [{ date: new Date(), action: action, detail: detail }]);
}

/** Produits figés d'une offre, dans l'ordre, avec le stock lu dans Produits. */
function produitsDeLOffre_(classeur, idOffre, stocks) {
  var figes = onglet_(classeur, "Produits des offres");
  return lireLignes_(figes, "Produits des offres", trouverLignes_(figes, "Produits des offres", "idOffre", idOffre))
    .sort(function (a, b) {
      return (lireEntier_(a.ordre) || 0) - (lireEntier_(b.ordre) || 0);
    })
    .map(function (fige) {
      var enStock = stocks[lireTexte_(fige.id)];
      var produit = produitValide_(fige, enStock ? enStock.stock : 0);
      if (!produit) console.error("Produit ignoré, ligne " + fige._ligne + " de « Produits des offres » : case invalide.");
      return produit;
    })
    .filter(Boolean);
}

/** Offre visible par un magasin (Ouverte ou Fermée), ou null (inconnue ou encore en brouillon). */
function chercherOffre_(classeur, idOffre) {
  if (!codeValide_(idOffre)) return null;
  var feuille = onglet_(classeur, "Offres");
  var ligne = trouverLignes_(feuille, "Offres", "id", idOffre)[0];
  if (!ligne) return null;
  var offre = lireLigne_(feuille, "Offres", ligne);
  var statut = lireTexte_(offre.statut);
  if (statut !== "Ouverte" && statut !== "Fermée") return null;
  return { id: idOffre, titre: lireTexte_(offre.titre), statut: statut };
}

function chercherMagasin_(classeur, code) {
  if (!codeValide_(code)) return null;
  var feuille = onglet_(classeur, "Magasins");
  var ligne = trouverLignes_(feuille, "Magasins", "code", code)[0];
  if (!ligne) return null;
  var lu = lireLigne_(feuille, "Magasins", ligne);
  var magasin = {};
  ONGLETS["Magasins"].forEach(function (colonne) {
    if (colonne[0] !== "code") magasin[colonne[0]] = lireTexte_(lu[colonne[0]]);
  });
  return magasin;
}

/* ==========================================================================
   Actions appelées par le site
   ========================================================================== */

/** Offre (produits figés, stock actuel) et magasin reconnu. Un paramètre vide n'est pas cherché. */
function lireOffre(idOffre, codeMagasin) {
  var classeur = classeur_();
  var offre = idOffre ? chercherOffre_(classeur, idOffre) : null;
  if (offre) offre.produits = offre.statut === "Ouverte" ? produitsDeLOffre_(classeur, idOffre, lireStocks_(classeur)) : [];
  return { ok: true, offre: offre, magasin: codeMagasin ? chercherMagasin_(classeur, codeMagasin) : null };
}

/** Commande déjà enregistrée, relue dans le Sheet. */
function relireCommande_(classeur, commande) {
  var feuille = onglet_(classeur, "Lignes");
  var numero = lireTexte_(commande.numero);
  return {
    numero: numero,
    lignes: lireLignes_(feuille, "Lignes", trouverLignes_(feuille, "Lignes", "numero", numero)).map(function (ligne) {
      return {
        id: lireTexte_(ligne.id),
        nom: lireTexte_(ligne.nom),
        piecesParCarton: lireEntier_(ligne.piecesParCarton),
        prixPiece: lireEntier_(ligne.prixPiece),
        tva: lireTva_(ligne.tva),
        paiement: lireTexte_(ligne.paiement),
        cartons: lireEntier_(ligne.cartons),
        aRecommander: lireEntier_(ligne.aRecommander) || 0,
      };
    }),
  };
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
 * Enregistre une commande, entièrement sous verrou. Les prix viennent toujours de l'offre figée.
 * Ordre d'écriture : Lignes, PUIS Commandes (une commande n'existe que si sa ligne Commandes est là), puis stock.
 */
function creerCommande(donnees) {
  if (!commandeValide_(donnees)) return { ok: false, erreur: "invalide" };
  var verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    var classeur = classeur_();
    var commandes = onglet_(classeur, "Commandes");

    // 1. Clé déjà connue : la même commande est renvoyée, rien n'est réécrit.
    var connue = trouverLignes_(commandes, "Commandes", "cle", donnees.cle)[0];
    if (connue) {
      var existante = lireLigne_(commandes, "Commandes", connue);
      if (lireTexte_(existante.idOffre) !== donnees.idOffre || lireTexte_(existante.codeMagasin) !== donnees.codeMagasin) {
        return { ok: false, erreur: "invalide" };
      }
      return { ok: true, doublon: true, commande: relireCommande_(classeur, existante) };
    }

    // 2. Offre et magasin.
    var offre = chercherOffre_(classeur, donnees.idOffre);
    if (!offre) return { ok: false, erreur: "offre_inconnue" };
    if (offre.statut !== "Ouverte") return { ok: false, erreur: "offre_fermee" };
    if (!chercherMagasin_(classeur, donnees.codeMagasin)) return { ok: false, erreur: "magasin_inconnu" };

    // 3. Tout est recalculé ; le moindre écart avec ce que le magasin a vu arrête la commande.
    var stocks = lireStocks_(classeur);
    var produits = produitsDeLOffre_(classeur, donnees.idOffre, stocks);
    var lignes = produits
      .filter(function (produit) {
        return donnees.quantites[produit.id];
      })
      .map(function (produit) {
        var cartons = donnees.quantites[produit.id];
        return {
          id: produit.id,
          nom: produit.nom,
          piecesParCarton: produit.piecesParCarton,
          prixPiece: produit.prixPiece,
          tva: produit.tva,
          paiement: produit.paiement,
          cartons: cartons,
          minimum: produit.minimum,
          stock: produit.stock,
          aRecommander: Math.max(0, cartons - Math.max(0, produit.stock)),
        };
      });
    var totaux = calculerTotaux_(lignes);
    var quantitesPermises = lignes.every(function (ligne) {
      return ligne.cartons >= ligne.minimum;
    });
    if (lignes.length !== Object.keys(donnees.quantites).length || !quantitesPermises || totaux.ht !== donnees.totalHt) {
      return { ok: false, erreur: "montants", produits: produits };
    }

    // 4. Lignes. Des lignes orphelines du même numéro (écriture interrompue) sont d'abord retirées.
    var maintenant = new Date();
    var numero = prochainNumero_(commandes, maintenant);
    var feuilleLignes = onglet_(classeur, "Lignes");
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
          aRecommander: ligne.aRecommander,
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
      aRecommander: lignes.some(function (ligne) {
        return ligne.aRecommander > 0;
      })
        ? "OUI"
        : "NON",
      statut: "À confirmer",
      cle: donnees.cle,
    };
    Object.keys(COORDONNEES).forEach(function (cle) {
      commande[cle] = String(donnees.coordonnees[cle] || "").trim();
    });
    ajouterLignes_(commandes, "Commandes", [commande]);

    // 6. Stock (peut devenir négatif) et journal. La commande existe déjà : un échec ici est signalé, pas renvoyé.
    try {
      var feuilleProduits = onglet_(classeur, "Produits");
      lignes.forEach(function (ligne) {
        var enStock = stocks[ligne.id];
        if (enStock) feuilleProduits.getRange(enStock.ligne, numeroColonne_("Produits", "stock")).setValue(enStock.stock - ligne.cartons);
      });
      journal_(classeur, "Commande enregistrée", numero + " · " + totaux.cartons + " carton(s)");
    } catch (erreur) {
      console.error("Commande " + numero + " enregistrée, stock ou journal à vérifier : " + erreur.message);
    }
    SpreadsheetApp.flush();

    return {
      ok: true,
      commande: {
        numero: numero,
        lignes: lignes.map(function (ligne) {
          return {
            id: ligne.id,
            nom: ligne.nom,
            piecesParCarton: ligne.piecesParCarton,
            prixPiece: ligne.prixPiece,
            tva: ligne.tva,
            paiement: ligne.paiement,
            cartons: ligne.cartons,
            aRecommander: ligne.aRecommander,
          };
        }),
      },
    };
  } finally {
    verrou.releaseLock();
  }
}

/** Photo en base64, UNIQUEMENT si son ID figure dans Produits ou Produits des offres. */
function lirePhoto(idPhoto) {
  if (typeof idPhoto !== "string" || !/^[A-Za-z0-9_-]{10,100}$/.test(idPhoto)) return { ok: false, erreur: "photo" };
  var classeur = classeur_();
  var autorisee = ["Produits", "Produits des offres"].some(function (nom) {
    return trouverLignes_(onglet_(classeur, nom), nom, "photo", idPhoto).length > 0;
  });
  if (!autorisee) return { ok: false, erreur: "photo" };
  var blob = DriveApp.getFileById(idPhoto).getBlob();
  var type = blob.getContentType();
  var octets = blob.getBytes();
  if (TYPES_PHOTO.indexOf(type) < 0 || octets.length > PHOTO_MAX_OCTETS) {
    console.error("Photo refusée (format ou plus de 4 Mo) : " + idPhoto);
    return { ok: false, erreur: "photo" };
  }
  return { ok: true, type: type, base64: Utilities.base64Encode(octets) };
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
  try {
    if (requete.action === "lireOffre") return reponseJson_(lireOffre(requete.idOffre, requete.codeMagasin));
    if (requete.action === "creerCommande") return reponseJson_(creerCommande(requete.donnees));
    if (requete.action === "lirePhoto") return reponseJson_(lirePhoto(requete.idPhoto));
    return reponseJson_({ ok: false, erreur: "invalide" });
  } catch (erreur) {
    console.error(String(requete.action) + " : " + erreur.message);
    return reponseJson_({ ok: false, erreur: "serveur" });
  }
}

/* ==========================================================================
   À lancer à la main depuis l'éditeur
   ========================================================================== */

/** Crée les onglets et le dossier des photos. N'efface jamais rien ; sans risque si on le relance. */
function initialiser() {
  var classeur;
  try {
    classeur = classeur_();
  } catch (erreur) {
    classeur = SpreadsheetApp.create(NOM_CLASSEUR);
  }
  classeur.rename(NOM_CLASSEUR);
  classeur.setSpreadsheetTimeZone(FUSEAU);
  proprietes_().setProperty("SHEET_ID", classeur.getId());

  Object.keys(ONGLETS).forEach(function (nom) {
    if (classeur.getSheetByName(nom)) {
      onglet_(classeur, nom); // déjà là : on vérifie seulement ses en-têtes
      return;
    }
    var feuille = classeur.insertSheet(nom);
    var colonnes = ONGLETS[nom];
    var entetes = colonnes.map(function (colonne) {
      return colonne[1];
    });
    feuille.getRange(1, 1, 1, colonnes.length).setValues([entetes]).setFontWeight("bold");
    feuille.setFrozenRows(1);
    // Formats posés sur toute la colonne : un collage de magasins garde ses zéros.
    colonnes.forEach(function (colonne, i) {
      feuille.getRange(2, i + 1, feuille.getMaxRows() - 1, 1).setNumberFormat(FORMATS[colonne[2]]);
    });
  });
  // Onglet vide créé par défaut par Google (« Feuille 1 »).
  classeur.getSheets().forEach(function (feuille) {
    if (!ONGLETS[feuille.getName()] && feuille.getLastRow() === 0) classeur.deleteSheet(feuille);
  });

  var dossier = dossierPhotos_();
  if (!proprietes_().getProperty("SECRET")) {
    Logger.log("ATTENTION : la propriété SECRET n'est pas définie. Le site sera refusé.");
  }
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

/** Supprime des lignes, de bas en haut (les numéros restants ne bougent pas). */
function supprimerLignes_(feuille, numeros) {
  numeros
    .slice()
    .sort(function (a, b) {
      return b - a;
    })
    .forEach(function (n) {
      feuille.deleteRow(n);
    });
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

/** Produits de démonstration : tout est inventé. Le stock du café est presque vide, celui de la boisson négatif. */
var PRODUITS_DEMO = [
  { nom: "DEMO Biscuits nappés 200 g", description: "Biscuits croustillants nappés de chocolat.", caracteristiques: "Poids net : 200 g\nDDM : 9 mois", conditionnement: "Étui carton\nCarton prêt à poser en rayon", prixPiece: 85, piecesParCarton: 24, minimum: 4, stock: 100, tva: 5.5, paiement: "À 30 jours", prixConseille: 149, photo: true },
  { nom: "DEMO Lessive liquide 2 L", description: "Lessive liquide pour blanc et couleurs, efficace dès 30 °C.", caracteristiques: "Contenance : 2 L\nEnviron 40 lavages", conditionnement: "Bidon avec bouchon doseur", prixPiece: 325, piecesParCarton: 6, minimum: 8, stock: 90, tva: 20, paiement: "À 30 jours", prixConseille: 599 },
  { nom: "DEMO Café moulu 250 g", description: "Café moulu pour cafetière filtre.", caracteristiques: "Poids net : 250 g\nDDM : 18 mois", conditionnement: "", prixPiece: 199, piecesParCarton: 20, minimum: 3, stock: 5, tva: 5.5, paiement: "À 45 jours", prixConseille: null },
  { nom: "DEMO Gel douche 750 ml", description: "Gel douche au format familial.", caracteristiques: "Contenance : 750 ml", conditionnement: "Flacon avec bouchon clapet", prixPiece: 115, piecesParCarton: 12, minimum: 6, stock: 140, tva: 20, paiement: "À la livraison", prixConseille: 249 },
  { nom: "DEMO Boisson pétillante aux fruits, lot de 6 bouteilles de 33 cl", description: "", caracteristiques: "Volume : 6 × 33 cl", conditionnement: "Lot sous film", prixPiece: 245, piecesParCarton: 4, minimum: 10, stock: -12, tva: 5.5, paiement: "À 30 jours", prixConseille: 250 },
  { nom: "DEMO Crackers salés 100 g", description: "Crackers pour l'apéritif.", caracteristiques: "", conditionnement: "", prixPiece: 62, piecesParCarton: 30, minimum: 1, stock: 60, tva: 10, paiement: "À la commande", prixConseille: 119 },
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
    journal_(classeur, "Démonstration créée", "6 produits, 1 offre, 2 magasins");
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
    var classeur = classeur_();
    var commandes = onglet_(classeur, "Commandes");
    var lignes = onglet_(classeur, "Lignes");
    var commandesDemo = lignesDemo_(commandes, "Commandes", "idOffre");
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
    [["Produits des offres", "idOffre"], ["Offres", "id"], ["Magasins", "code"]].forEach(function (cible) {
      var feuille = onglet_(classeur, cible[0]);
      supprimerLignes_(feuille, lignesDemo_(feuille, cible[0], cible[1]));
    });
    journal_(classeur, "Démonstration supprimée", commandesDemo.length + " commande(s) de démonstration");
    SpreadsheetApp.flush();
    Logger.log("Démonstration supprimée.");
  } finally {
    verrou.releaseLock();
  }
}
