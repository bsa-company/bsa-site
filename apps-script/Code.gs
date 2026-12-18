/**
 * BSA Company — formulaires du site → Google Sheet « Demandes site BSA » (compte contact@bsa-company.com).
 *
 * Publié en « application web » (Exécuter en tant que : moi / Accès : tout le monde). Les routes du site (sur Vercel)
 * envoient ici chaque demande déjà contrôlée ; ce script :
 *   1. vérifie le secret partagé (Propriétés du script → SECRET) ;
 *   2. enregistre le logo éventuel dans le dossier Drive privé « Logos devis site BSA » ;
 *   3. ajoute une ligne en bas de l'onglet du formulaire ;
 *   4. envoie un e-mail d'alerte à contact@ (« Répondre à » = l'e-mail du visiteur).
 *
 * Formulaires (`form`) et onglets :
 *   - sourcing    → « Devis Sourcing »  (route /api/formulaires, devis Sourcing) ;
 *   - oneshot     → « One Shot »        (route /api/formulaires, inscription One Shot) ;
 *   - demande     → « Demandes Entreprises » (route /api/demande, session 12) : formulaire unique de la partie
 *                   Entreprises (devis, catalogue à vos couleurs, échantillons, rappel, objet sur mesure, dossier
 *                   fournisseur, accès à l'espace client, question). Objet et corps de l'alerte construits par la route
 *                   (corps complet de la demande, dont le JSON) ; logo enregistré dans Drive et joint à l'alerte s'il
 *                   fait au plus 3 Mo. DÉDOUBLONNAGE : une demande dont l'identifiant figure déjà dans la colonne
 *                   « Identifiant » n'est pas réenregistrée (ni ligne, ni logo, ni e-mail) : réponse {ok:true, doublon:true} ;
 *   - entreprises → « Devis Entreprises » : ancien devis Entreprises (sessions 4 à 11), gardé pour l'historique et pour
 *                   la compatibilité ; le site ne l'écrit plus depuis la session 12.
 * Tout onglet manquant est créé à la première demande (et par initialiser()).
 *
 * AUCUN SECRET DANS CE FICHIER : il est versionné dans un dépôt PUBLIC (apps-script/Code.gs).
 * Propriétés du script (Paramètres du projet → Propriétés du script) :
 *   - SECRET       (obligatoire) même valeur que APPS_SCRIPT_SECRET sur Vercel ;
 *   - SHEET_ID     identifiant du classeur (rempli par initialiser() si le script est créé depuis le classeur) ;
 *   - FOLDER_ID    identifiant du dossier des logos (rempli par initialiser()) ;
 *   - DESTINATAIRE (facultatif) adresse(s) des alertes, séparées par des virgules ; par défaut contact@bsa-company.com.
 *
 * Guide pas à pas : docs/formulaires-mise-en-place.md. Tests (Node) : tests/apps-script.test.mjs.
 */

var NOM_CLASSEUR = "Demandes site BSA";
var NOM_DOSSIER_LOGOS = "Logos devis site BSA";
var DESTINATAIRE_PAR_DEFAUT = "contact@bsa-company.com";
var FUSEAU = "Europe/Paris";
var LONGUEUR_MAX_CELLULE = 5000;
/** Corps d'une alerte « demande » : 50 000 caractères au plus. */
var LONGUEUR_MAX_CORPS = 50000;
/** Logo joint à l'alerte d'une « demande » s'il fait au plus 3 Mo (octets décodés) ; il est enregistré dans Drive dans tous les cas. */
var LOGO_MAX_JOINT = 3 * 1024 * 1024;

/** Onglets du classeur : clé du formulaire → nom de l'onglet, titre de l'alerte, colonnes [clé, en-tête]. */
var ONGLETS = {
  sourcing: {
    nom: "Devis Sourcing",
    alerte: "Devis Sourcing",
    colonnes: [
      ["horodatage", "Date et heure"],
      ["langue", "Langue"],
      ["nom", "Nom"],
      ["societe", "Société"],
      ["enseigne", "Enseigne"],
      ["email", "E-mail"],
      ["telephone", "Téléphone"],
      ["rayon", "Rayon"],
      ["type", "Type de demande"],
      ["volumes", "Volumes estimés"],
      ["message", "Message"],
      ["page", "Page d'origine"],
      ["statut", "Statut"],
    ],
  },
  entreprises: {
    nom: "Devis Entreprises",
    alerte: "Devis Entreprises",
    colonnes: [
      ["horodatage", "Date et heure"],
      ["langue", "Langue"],
      ["nom", "Nom"],
      ["societe", "Société"],
      ["fonction", "Fonction"],
      ["email", "E-mail"],
      ["telephone", "Téléphone"],
      ["salaries", "Nombre de salariés"],
      ["poles", "Pôles"],
      ["produits", "Produits souhaités"],
      ["quantites", "Quantités (pack du configurateur)"],
      ["date", "Date souhaitée"],
      ["message", "Message"],
      ["logo", "Logo (lien Drive)"],
      ["page", "Page d'origine"],
      ["statut", "Statut"],
    ],
  },
  oneshot: {
    nom: "One Shot",
    alerte: "Inscription One Shot",
    colonnes: [
      ["horodatage", "Date et heure"],
      ["langue", "Langue"],
      ["email", "E-mail"],
      ["nom", "Nom"],
      ["societe", "Société"],
      ["enseigne", "Enseigne"],
      ["page", "Page d'origine"],
    ],
  },
  demande: {
    nom: "Demandes Entreprises",
    alerte: "Demande du site",
    colonnes: [
      ["horodatage", "Date et heure"],
      ["type", "Type"],
      ["langue", "Langue"],
      ["nom", "Nom et prénom"],
      ["societe", "Société"],
      ["fonction", "Fonction"],
      ["email", "E-mail"],
      ["telephone", "Téléphone"],
      ["site", "Site web"],
      ["salaries", "Salariés"],
      ["poles", "Pôles"],
      ["produits", "Produits et quantités"],
      ["adresses", "Nombre d'adresses"],
      ["date", "Date souhaitée"],
      ["adresseEchantillons", "Adresse échantillons"],
      ["moment", "Moment de l'appel"],
      ["message", "Message"],
      ["resume", "Résumé (sélection / pack / objet)"],
      ["logo", "Logo (lien Drive)"],
      ["page", "Page"],
      ["arrivee", "Page d'arrivée"],
      ["provenance", "Provenance"],
      ["utm", "utm"],
      ["identifiant", "Identifiant"],
      ["statut", "Statut"],
    ],
  },
};

/* ==========================================================================
   Fonctions pures (sans service Google) : testées en Node (tests/apps-script.test.mjs)
   ========================================================================== */

/** Texte d'une cellule : limité à 5 000 caractères ; anti-injection de formules (=, +, -, @ → apostrophe). */
function nettoyerCellule(valeur) {
  var texte = valeur === null || valeur === undefined ? "" : String(valeur);
  texte = texte.slice(0, LONGUEUR_MAX_CELLULE);
  return /^[=+\-@\t\r]/.test(texte) ? "'" + texte : texte;
}

/** Comparaison du secret en temps constant. Refus si aucun secret n'est configuré. */
function secretValide(recu, attendu) {
  if (typeof recu !== "string" || typeof attendu !== "string" || attendu.length < 16) return false;
  if (recu.length !== attendu.length) return false;
  var difference = 0;
  for (var i = 0; i < attendu.length; i++) difference |= recu.charCodeAt(i) ^ attendu.charCodeAt(i);
  return difference === 0;
}

/** Lit et contrôle le corps de la requête (texte JSON). */
function analyserRequete(contenu) {
  var donnees;
  try {
    donnees = JSON.parse(contenu || "");
  } catch (erreur) {
    return { ok: false, error: "invalid" };
  }
  if (!donnees || typeof donnees !== "object") return { ok: false, error: "invalid" };
  if (!Object.prototype.hasOwnProperty.call(ONGLETS, donnees.form)) return { ok: false, error: "invalid" };
  if (!donnees.fields || typeof donnees.fields !== "object") return { ok: false, error: "invalid" };
  // Formulaire unique Entreprises : l'identifiant de la demande (UUID créé par le site) sert au dédoublonnage.
  if (donnees.form === "demande" && !identifiantValide(donnees.fields.identifiant)) return { ok: false, error: "invalid" };
  return { ok: true, donnees: donnees };
}

/** Identifiant d'une demande (UUID créé par le site à l'affichage du formulaire). */
function identifiantValide(identifiant) {
  return typeof identifiant === "string" && /^[A-Za-z0-9-]{8,100}$/.test(identifiant.trim());
}

/** Ligne de l'onglet, dans l'ordre des colonnes. `horodatage` est une date (format de colonne JJ/MM/AAAA HH:MM). */
function construireLigne(formulaire, champs, horodatage, lienLogo) {
  return ONGLETS[formulaire].colonnes.map(function (colonne) {
    var cle = colonne[0];
    if (cle === "horodatage") return horodatage;
    if (cle === "statut") return "";
    if (cle === "logo" && lienLogo) return lienLogo;
    return nettoyerCellule(champs[cle]);
  });
}

/** Objet de l'alerte : « [Site] Devis Sourcing – Société », « [Site] Inscription One Shot – e-mail ». */
function objetAlerte(formulaire, champs) {
  var sujet = formulaire === "oneshot" ? champs.email : champs.societe;
  return "[Site] " + ONGLETS[formulaire].alerte + " – " + String(sujet || "—").replace(/^'/, "").slice(0, 120);
}

function echapperHtml(texte) {
  return String(texte)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Corps de l'alerte (texte et HTML) : toutes les réponses, le lien du logo et celui du classeur. */
function corpsAlerte(formulaire, champs, dateTexte, lienLogo, lienClasseur) {
  var lignes = [];
  ONGLETS[formulaire].colonnes.forEach(function (colonne) {
    var cle = colonne[0];
    if (cle === "statut") return;
    var valeur = cle === "horodatage" ? dateTexte : cle === "logo" ? lienLogo || champs.logo || "—" : champs[cle];
    valeur = String(valeur === undefined || valeur === null || valeur === "" ? "—" : valeur).replace(/^'/, "");
    lignes.push([colonne[1], valeur]);
  });
  var intro = "Nouvelle demande reçue sur le site (" + ONGLETS[formulaire].nom + ").";
  var fin = "Toutes les demandes : " + lienClasseur;
  var texte = [intro, ""]
    .concat(
      lignes.map(function (ligne) {
        return ligne[0] + " : " + ligne[1];
      }),
    )
    .concat(["", fin, "", "Répondez directement à cet e-mail pour écrire au visiteur."])
    .join("\n");
  var html =
    "<p>" +
    echapperHtml(intro) +
    "</p><table cellpadding=\"6\" style=\"border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px\">" +
    lignes
      .map(function (ligne) {
        var valeur = echapperHtml(ligne[1]).replace(/\n/g, "<br>");
        if (/^https:\/\//.test(ligne[1])) valeur = "<a href=\"" + echapperHtml(ligne[1]) + "\">" + valeur + "</a>";
        return (
          "<tr><td style=\"vertical-align:top;color:#525252;white-space:nowrap\">" +
          echapperHtml(ligne[0]) +
          "</td><td style=\"vertical-align:top\">" +
          valeur +
          "</td></tr>"
        );
      })
      .join("") +
    "</table><p><a href=\"" +
    echapperHtml(lienClasseur) +
    "\">Ouvrir le Google Sheet « " +
    echapperHtml(NOM_CLASSEUR) +
    " »</a></p><p style=\"color:#525252\">Répondez directement à cet e-mail pour écrire au visiteur.</p>";
  return { texte: texte, html: html };
}

/** Texte sans apostrophe anti-formule ni retour à la ligne (objet d'un e-mail). */
function texteSimple(valeur) {
  return String(valeur === undefined || valeur === null ? "" : valeur)
    .replace(/^'/, "")
    .replace(/[\r\n\t]+/g, " ")
    .trim();
}

/**
 * Objet de l'alerte d'une demande, construit par le script (repli si la route n'en envoie pas de valable) :
 * « Demande du site · Devis · BSA Essai · 6f1c2a7e » (société, sinon e-mail ; 8 premiers caractères de l'identifiant).
 */
function objetDemande(champs) {
  var type = texteSimple(champs.type) || "Demande";
  var qui = texteSimple(champs.societe) || texteSimple(champs.email) || "—";
  var identifiant = texteSimple(champs.identifiant).slice(0, 8) || "—";
  return ["Demande du site", type.slice(0, 60), qui.slice(0, 100), identifiant].join(" · ");
}

/** Objet reçu de la route s'il est valable (chaîne non vide, 200 caractères au plus), sinon objetDemande(). */
function objetAlerteDemande(objetRecu, champs) {
  if (typeof objetRecu === "string") {
    var objet = texteSimple(objetRecu);
    if (objet && objet.length <= 200) return objet;
  }
  return objetDemande(champs);
}

/**
 * Corps (texte brut) de l'alerte d'une demande : le corps construit par la route (toutes les réponses puis
 * « Données complètes : » et le JSON), 50 000 caractères au plus ; à défaut, une ligne par colonne remplie.
 * Puis le lien Drive du logo s'il existe, une ligne vide et le lien du classeur.
 */
function corpsDemande(corpsRecu, champs, lienLogo, lienClasseur) {
  var texte = typeof corpsRecu === "string" ? corpsRecu.trim() : "";
  if (!texte) {
    var lignes = [];
    ONGLETS.demande.colonnes.forEach(function (colonne) {
      var cle = colonne[0];
      if (cle === "horodatage" || cle === "statut" || cle === "logo") return;
      var valeur = String(champs[cle] === undefined || champs[cle] === null ? "" : champs[cle]).replace(/^'/, "");
      if (valeur) lignes.push(colonne[1] + " : " + valeur);
    });
    texte = ["Nouvelle demande reçue sur le site (" + ONGLETS.demande.nom + ").", ""].concat(lignes).join("\n");
  }
  texte = texte.slice(0, LONGUEUR_MAX_CORPS);
  if (lienLogo) texte += "\n\nLogo (lien Drive) : " + lienLogo;
  return texte + "\n\nToutes les demandes : " + lienClasseur;
}

/** Le logo d'une demande est joint à l'alerte s'il fait au plus 3 Mo. */
function logoAJoindre(nombreOctets) {
  return typeof nombreOctets === "number" && nombreOctets > 0 && nombreOctets <= LOGO_MAX_JOINT;
}

/** Numéro (à partir de 1) de la colonne d'une clé dans un onglet. */
function numeroColonne(formulaire, cle) {
  var colonnes = ONGLETS[formulaire].colonnes;
  for (var i = 0; i < colonnes.length; i++) if (colonnes[i][0] === cle) return i + 1;
  return 0;
}

/** Vrai si l'identifiant figure déjà dans une ligne de l'onglet (dédoublonnage des demandes). */
function identifiantDejaVu(valeurs, identifiant) {
  var cherche = String(identifiant).trim();
  for (var i = 0; i < valeurs.length; i++) {
    if (String(valeurs[i][0]).replace(/^'/, "").trim() === cherche) return true;
  }
  return false;
}

/** Nom du fichier du logo dans Drive : « 2026-12-04 14h30 – Société – logo.png ». */
function nomFichierLogo(dateIso, societe, nomOriginal) {
  var propre = function (texte, max) {
    return String(texte || "")
      .replace(/^'/, "")
      .replace(/[\\/:*?"<>|\r\n\t]+/g, " ")
      .trim()
      .slice(0, max);
  };
  return [propre(dateIso, 20), propre(societe, 60) || "Sans société", propre(nomOriginal, 100) || "logo"].join(" – ");
}

/** Adresse e-mail plausible (pour « Répondre à »). */
function emailValide(email) {
  return typeof email === "string" && /^[^\s@'"<>]+@[^\s@'"<>]+\.[^\s@'"<>]+$/.test(email) && email.length <= 254;
}

/** Destinataires des alertes : propriété DESTINATAIRE (virgules) ou contact@. */
function destinataires(propriete) {
  var liste = String(propriete || "")
    .split(",")
    .map(function (adresse) {
      return adresse.trim();
    })
    .filter(emailValide);
  return liste.length ? liste.join(",") : DESTINATAIRE_PAR_DEFAUT;
}

/* ==========================================================================
   Services Google
   ========================================================================== */

function reponseJson(objet) {
  return ContentService.createTextOutput(JSON.stringify(objet)).setMimeType(ContentService.MimeType.JSON);
}

function proprietes() {
  return PropertiesService.getScriptProperties();
}

/** Classeur : SHEET_ID, sinon le classeur auquel le script est rattaché (Extensions → Apps Script). */
function ouvrirClasseur() {
  var id = proprietes().getProperty("SHEET_ID");
  if (id) return SpreadsheetApp.openById(id);
  var actif = SpreadsheetApp.getActiveSpreadsheet();
  if (actif) return actif;
  throw new Error("Classeur introuvable : lancez initialiser() ou renseignez SHEET_ID.");
}

/** Crée l'onglet s'il manque : en-têtes en gras, ligne figée, colonne de date au format JJ/MM/AAAA HH:MM. */
function preparerOnglet(classeur, formulaire) {
  var definition = ONGLETS[formulaire];
  var feuille = classeur.getSheetByName(definition.nom) || classeur.insertSheet(definition.nom);
  var entetes = definition.colonnes.map(function (colonne) {
    return colonne[1];
  });
  var plage = feuille.getRange(1, 1, 1, entetes.length);
  plage.setValues([entetes]).setFontWeight("bold");
  feuille.setFrozenRows(1);
  if (feuille.getMaxRows() > 1) feuille.getRange(2, 1, feuille.getMaxRows() - 1, 1).setNumberFormat("dd/mm/yyyy hh:mm");
  return feuille;
}

/** Dossier Drive privé des logos (FOLDER_ID, sinon créé et mémorisé). */
function dossierLogos() {
  var id = proprietes().getProperty("FOLDER_ID");
  if (id) {
    try {
      return DriveApp.getFolderById(id);
    } catch (erreur) {
      // Dossier supprimé : on en recrée un.
    }
  }
  var existants = DriveApp.getFoldersByName(NOM_DOSSIER_LOGOS);
  var dossier = existants.hasNext() ? existants.next() : DriveApp.createFolder(NOM_DOSSIER_LOGOS);
  proprietes().setProperty("FOLDER_ID", dossier.getId());
  return dossier;
}

/**
 * À lancer UNE fois depuis l'éditeur (bouton « Exécuter ») : crée les 4 onglets et le dossier des logos,
 * renomme le classeur, règle son fuseau horaire, mémorise SHEET_ID et FOLDER_ID. Sans risque si on le relance.
 */
function initialiser() {
  var classeur;
  var id = proprietes().getProperty("SHEET_ID");
  if (id) classeur = SpreadsheetApp.openById(id);
  else classeur = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.create(NOM_CLASSEUR);
  classeur.rename(NOM_CLASSEUR);
  classeur.setSpreadsheetTimeZone(FUSEAU);
  proprietes().setProperty("SHEET_ID", classeur.getId());

  Object.keys(ONGLETS).forEach(function (formulaire) {
    preparerOnglet(classeur, formulaire);
  });
  // Onglet vide créé par défaut (« Feuille 1 », « Sheet1 ») : supprimé.
  classeur.getSheets().forEach(function (feuille) {
    var connu = Object.keys(ONGLETS).some(function (formulaire) {
      return ONGLETS[formulaire].nom === feuille.getName();
    });
    if (!connu && feuille.getLastRow() === 0 && classeur.getSheets().length > 1) classeur.deleteSheet(feuille);
  });

  var dossier = dossierLogos();
  if (!proprietes().getProperty("SECRET")) {
    Logger.log("ATTENTION : la propriété SECRET n'est pas définie (étape 3 du guide). Les envois seront refusés.");
  }
  Logger.log("Classeur prêt : " + classeur.getUrl());
  Logger.log("Dossier des logos : " + dossier.getUrl());
}

/** Test d'accès depuis un navigateur : l'URL de l'application web doit afficher {"ok":true,...}. */
function doGet() {
  return reponseJson({ ok: true, service: "Formulaires du site BSA", info: "Envoyez les demandes en POST." });
}

/**
 * Demande du formulaire unique Entreprises (route /api/demande) :
 *   1. sous le verrou : si l'identifiant est déjà dans l'onglet → {ok:true, doublon:true}, rien d'autre ;
 *   2. logo enregistré dans Drive (un échec n'empêche pas d'enregistrer la demande) ;
 *   3. ligne en bas de l'onglet « Demandes Entreprises » ;
 *   4. hors verrou : alerte (objet et corps de la route, Répondre à = visiteur, logo joint s'il fait au plus 3 Mo).
 */
function enregistrerDemande(classeur, donnees, maintenant) {
  var champs = donnees.fields;
  var identifiant = String(champs.identifiant).trim();
  var lienLogo = "";
  var pieceJointe = null;

  var verrou = LockService.getScriptLock();
  verrou.waitLock(20000);
  try {
    var feuille = classeur.getSheetByName(ONGLETS.demande.nom) || preparerOnglet(classeur, "demande");
    var derniere = feuille.getLastRow();
    if (derniere > 1) {
      var valeurs = feuille.getRange(2, numeroColonne("demande", "identifiant"), derniere - 1, 1).getValues();
      if (identifiantDejaVu(valeurs, identifiant)) return { ok: true, doublon: true };
    }

    if (donnees.logo && donnees.logo.base64) {
      try {
        var octets = Utilities.base64Decode(donnees.logo.base64);
        var nom = nomFichierLogo(Utilities.formatDate(maintenant, FUSEAU, "yyyy-MM-dd HH'h'mm"), champs.societe, donnees.logo.name);
        var blob = Utilities.newBlob(octets, donnees.logo.mimeType || "application/octet-stream", nom);
        if (logoAJoindre(octets.length)) pieceJointe = blob;
        lienLogo = dossierLogos().createFile(blob).getUrl();
      } catch (erreurLogo) {
        lienLogo = "Logo reçu mais non enregistré (" + erreurLogo.message + ")";
      }
    }

    feuille.appendRow(construireLigne("demande", champs, maintenant, lienLogo));
    feuille.getRange(feuille.getLastRow(), 1).setNumberFormat("dd/mm/yyyy hh:mm");
  } finally {
    verrou.releaseLock();
  }

  // Alerte e-mail : un échec (quota) n'annule pas la demande, déjà enregistrée.
  try {
    var message = {
      to: destinataires(proprietes().getProperty("DESTINATAIRE")),
      subject: objetAlerteDemande(donnees.objet, champs),
      body: corpsDemande(donnees.corps, champs, lienLogo, classeur.getUrl()),
      name: "Site BSA",
    };
    if (emailValide(champs.email)) message.replyTo = champs.email;
    if (pieceJointe) message.attachments = [pieceJointe];
    MailApp.sendEmail(message);
  } catch (erreurMail) {
    console.error("Alerte e-mail non envoyée : " + erreurMail.message);
  }
  return { ok: true };
}

/** Réception d'une demande envoyée par une route du site (/api/formulaires, /api/demande). */
function doPost(e) {
  var analyse = analyserRequete(e && e.postData ? e.postData.contents : "");
  if (!analyse.ok) return reponseJson(analyse);
  var donnees = analyse.donnees;
  if (!secretValide(donnees.secret, proprietes().getProperty("SECRET"))) {
    return reponseJson({ ok: false, error: "secret" });
  }

  try {
    var formulaire = donnees.form;
    var champs = donnees.fields;
    var maintenant = new Date();
    var dateTexte = Utilities.formatDate(maintenant, FUSEAU, "dd/MM/yyyy HH:mm");
    var classeur = ouvrirClasseur();

    // Formulaire unique Entreprises (route /api/demande) : dédoublonnage, logo joint, objet et corps de la route.
    if (formulaire === "demande") return reponseJson(enregistrerDemande(classeur, donnees, maintenant));

    // 1. Logo (devis Entreprises) : un échec n'empêche pas d'enregistrer la demande.
    var lienLogo = "";
    if (formulaire === "entreprises" && donnees.logo && donnees.logo.base64) {
      try {
        var octets = Utilities.base64Decode(donnees.logo.base64);
        var nom = nomFichierLogo(Utilities.formatDate(maintenant, FUSEAU, "yyyy-MM-dd HH'h'mm"), champs.societe, donnees.logo.name);
        var fichier = dossierLogos().createFile(Utilities.newBlob(octets, donnees.logo.mimeType || "application/octet-stream", nom));
        lienLogo = fichier.getUrl();
      } catch (erreurLogo) {
        lienLogo = "Logo reçu mais non enregistré (" + erreurLogo.message + ")";
      }
    }

    // 2. Ligne en bas de l'onglet (verrou : deux envois simultanés ne s'écrasent pas).
    var verrou = LockService.getScriptLock();
    verrou.waitLock(20000);
    try {
      var feuille = classeur.getSheetByName(ONGLETS[formulaire].nom) || preparerOnglet(classeur, formulaire);
      feuille.appendRow(construireLigne(formulaire, champs, maintenant, lienLogo));
      feuille.getRange(feuille.getLastRow(), 1).setNumberFormat("dd/mm/yyyy hh:mm");
    } finally {
      verrou.releaseLock();
    }

    // 3. Alerte e-mail : un échec (quota) n'annule pas la demande, déjà enregistrée.
    try {
      var corps = corpsAlerte(formulaire, champs, dateTexte, lienLogo, classeur.getUrl());
      var message = {
        to: destinataires(proprietes().getProperty("DESTINATAIRE")),
        subject: objetAlerte(formulaire, champs),
        body: corps.texte,
        htmlBody: corps.html,
        name: "Site BSA",
      };
      if (emailValide(champs.email)) message.replyTo = champs.email;
      MailApp.sendEmail(message);
    } catch (erreurMail) {
      console.error("Alerte e-mail non envoyée : " + erreurMail.message);
    }

    return reponseJson({ ok: true });
  } catch (erreur) {
    console.error("Demande non enregistrée : " + erreur.message);
    return reponseJson({ ok: false, error: "server" });
  }
}

/** Diagnostic depuis l'éditeur : simule une demande One Shot (ligne de test + e-mail). À supprimer ensuite dans le Sheet. */
function testerEnvoi() {
  var reponse = doPost({
    postData: {
      contents: JSON.stringify({
        secret: proprietes().getProperty("SECRET"),
        form: "oneshot",
        fields: { langue: "FR", email: DESTINATAIRE_PAR_DEFAUT, nom: "Test", societe: "Test", enseigne: "", page: "/test" },
      }),
    },
  });
  Logger.log(reponse.getContent());
}
