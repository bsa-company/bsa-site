// Faux services Google en mémoire pour exécuter apps-script/offres/Code.gs dans Node (tests et faux serveur).
// Limites assumées : LockService ne verrouille rien (Node exécute chaque requête d'un bloc) et Sheets n'est qu'imité.
// Les vrais verrous et la vraie écriture se testent après l'installation du Google Sheet.
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const lireCode = () => fs.readFileSync(path.join(RACINE, "apps-script/offres/Code.gs"), "utf8");

class Plage {
  constructor(feuille, ligne, colonne, lignes, colonnes) {
    if (lignes < 1 || colonnes < 1 || ligne + lignes - 1 > feuille.max || colonne + colonnes - 1 > feuille.maxColonnes) throw new Error("Plage hors de la feuille");
    Object.assign(this, { feuille, ligne, colonne, lignes, colonnes });
  }
  getRow() {
    return this.ligne;
  }
  getColumn() {
    return this.colonne;
  }
  getValues() {
    this.feuille.classeur.compter();
    this.feuille.casesLues += this.lignes * this.colonnes;
    return Array.from({ length: this.lignes }, (_, i) =>
      Array.from({ length: this.colonnes }, (_, j) => this.feuille.cases[this.ligne + i - 1]?.[this.colonne + j - 1] ?? ""),
    );
  }
  getValue() {
    return this.getValues()[0][0];
  }
  setValues(valeurs) {
    if (valeurs.length !== this.lignes || valeurs.some((v) => v.length !== this.colonnes)) throw new Error("Dimensions");
    this.feuille.classeur.compter();
    this.feuille.classeur.avantEcriture?.(this.feuille.nom);
    valeurs.forEach((rangee, i) =>
      rangee.forEach((valeur, j) => {
        const [l, c] = [this.ligne + i - 1, this.colonne + j - 1];
        const texte = this.feuille.formats[l]?.[c] === "@" || this.feuille.colonnes[c] === "@";
        // Comme Sheets : une chaîne « = » devient une formule, « 0123 » devient 123 hors format texte.
        let v = valeur;
        if (typeof v === "string" && v.startsWith("=")) v = "#FORMULE";
        else if (typeof v === "string" && !texte && v !== "" && !Number.isNaN(Number(v))) v = Number(v);
        while (this.feuille.cases.length <= l) this.feuille.cases.push([]);
        this.feuille.cases[l][c] = v;
      }),
    );
    return this;
  }
  setValue(valeur) {
    return this.setValues([[valeur]]);
  }
  setNumberFormat(format) {
    this.feuille.colonnes[this.colonne - 1] = format;
    return this;
  }
  setNumberFormats(formats) {
    this.feuille.classeur.compter();
    formats.forEach((rangee, i) => (this.feuille.formats[this.ligne + i - 1] = rangee));
    return this;
  }
  setFontWeight(graisse) {
    if (this.ligne === 1) for (let c = 0; c < this.colonnes; c++) this.feuille.grasses[this.colonne - 1 + c] = graisse === "bold";
    return this;
  }
  createTextFinder(texte) {
    let casse = false;
    let entiere = false;
    const chercheur = {
      matchCase: (v) => ((casse = v), chercheur),
      matchEntireCell: (v) => ((entiere = v), chercheur),
      findAll: () => {
        this.feuille.classeur.compter();
        const norme = (v) => (casse ? String(v) : String(v).toLowerCase());
        const trouvees = [];
        for (let l = this.ligne; l < this.ligne + this.lignes; l++) {
          for (let c = this.colonne; c < this.colonne + this.colonnes; c++) {
            const valeur = norme(this.feuille.cases[l - 1]?.[c - 1] ?? "");
            if (entiere ? valeur === norme(texte) : valeur.includes(norme(texte))) trouvees.push(new Plage(this.feuille, l, c, 1, 1));
          }
        }
        return trouvees;
      },
    };
    return chercheur;
  }
}

class Feuille {
  constructor(classeur, nom) {
    Object.assign(this, { classeur, nom, cases: [], formats: [], colonnes: [], figees: 0, grasses: [], max: 1000, maxColonnes: 26, casesLues: 0 });
  }
  getName = () => this.nom;
  getMaxRows = () => (this.classeur.compter(), this.max);
  getDataRange = () => new Plage(this, 1, 1, Math.max(1, this.derniere()), Math.max(1, ...this.cases.map((rangee) => rangee.length)));
  appendRow(valeurs) {
    return new Plage(this, this.derniere() + 1, 1, 1, valeurs.length).setValues([valeurs]);
  }
  getMaxColumns = () => this.maxColonnes;
  insertColumnsAfter = (_, n) => (this.maxColonnes += n);
  get gras() {
    return this.cases[0].every((_, i) => this.grasses[i]);
  }
  getLastRow = () => (this.classeur.compter(), this.derniere());
  derniere = () => this.cases.findLastIndex((rangee) => rangee.some((v) => v !== "" && v !== undefined)) + 1;
  getRange = (l, c, ls = 1, cs = 1) => new Plage(this, l, c, ls, cs);
  setFrozenRows = (n) => (this.figees = n);
  insertRowsAfter = (_, n) => (this.max += n);
  deleteRows(n, nombre) {
    this.classeur.compter();
    this.cases.splice(n - 1, nombre);
    this.formats.splice(n - 1, nombre);
    this.max -= nombre;
  }
}

class Classeur {
  constructor(id) {
    Object.assign(this, { id, nom: "Sans titre", fuseau: "", feuilles: [], avantEcriture: null, compter() {} });
    this.feuilles.push(new Feuille(this, "Feuille 1"));
  }
  getId = () => this.id;
  getUrl = () => `classeur:${this.id}`;
  rename = (nom) => (this.nom = nom);
  setSpreadsheetTimeZone = (fuseau) => (this.fuseau = fuseau);
  getSheets = () => [...this.feuilles];
  getSheetByName = (nom) => this.feuilles.find((f) => f.nom === nom) ?? null;
  insertSheet(nom) {
    const feuille = new Feuille(this, nom);
    this.feuilles.push(feuille);
    return feuille;
  }
  deleteSheet = (feuille) => (this.feuilles = this.feuilles.filter((f) => f !== feuille));
  /** Lignes d'un onglet en objets { en-tête: valeur } (tests). */
  lire(nom) {
    const [entetes, ...lignes] = this.getSheetByName(nom).cases;
    return lignes.map((ligne) => Object.fromEntries(entetes.map((e, i) => [e, ligne[i] ?? ""])));
  }
}

/** `code` : une autre version du script (tests de mise à jour). */
export function creerGoogle({ secret = "secret-de-test-assez-long-0123456789", code = lireCode() } = {}) {
  const classeur = new Classeur("classeur-de-test");
  const etat = {
    proprietes: { SECRET: secret, DESTINATAIRE_COMMANDES: "commandes@bsa.example", DESTINATAIRE_TEST: "test@bsa.example" },
    mails: [], panneMail: false, cache: new Map(), fichiers: new Map(), dossiers: [], journal: [], erreurs: [], verrous: 0, flush: 0,
    /** Allers-retours avec Google Sheets, dont ceux faits pendant que le verrou est pris. */
    allers: 0, allersSousVerrou: 0,
  };
  const compter = (classeur.compter = () => {
    etat.allers++;
    if (etat.verrous > 0) etat.allersSousVerrou++;
  });
  let compteur = 0;
  const blob = (octets, type, nom) => ({ getBytes: () => octets, getContentType: () => type, getName: () => nom });
  const liste = (elements) => ({ hasNext: () => elements.length > 0, next: () => elements.shift() });
  const contexte = vm.createContext({
    // La même horloge que le test : il peut avancer les jours.
    Date: globalThis.Date,
    console: { log() {}, error: (...a) => etat.erreurs.push(a.join(" ")) },
    Logger: { log: (texte) => etat.journal.push(String(texte)) },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (cle) => etat.proprietes[cle] ?? null,
        setProperty: (cle, valeur) => (etat.proprietes[cle] = String(valeur)),
      }),
    },
    SpreadsheetApp: { getActiveSpreadsheet: () => classeur, openById: () => (compter(), classeur), flush: () => (compter(), etat.flush++) },
    DriveApp: {
      getFileById: (id) => {
        const fichier = etat.fichiers.get(id);
        if (!fichier) throw new Error("Fichier introuvable");
        return fichier;
      },
      getFolderById: (id) => etat.dossiers.find((d) => d.getId() === id),
      getFoldersByName: () => ({ hasNext: () => false }),
      createFolder: (nom) => {
        const dossier = {
          nom,
          getId: () => "dossier-de-test",
          getUrl: () => "dossier:test",
          createFile: (b) => {
            const id = `photo_de_test_${String(++compteur).padStart(4, "0")}`;
            etat.fichiers.set(id, { getId: () => id, getName: b.getName, getBlob: () => b, getParents: () => liste([dossier]), setTrashed: () => etat.fichiers.delete(id) });
            return etat.fichiers.get(id);
          },
        };
        etat.dossiers.push(dossier);
        return dossier;
      },
    },
    LockService: { getScriptLock: () => ({ waitLock: () => etat.verrous++, releaseLock: () => etat.verrous-- }) },
    Utilities: {
      formatDate: (date, fuseau, motif) => {
        const parts = new Intl.DateTimeFormat("fr-FR", { timeZone: fuseau, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(date);
        const valeur = (type) => parts.find((part) => part.type === type).value;
        const cles = { yyyy: "year", MM: "month", dd: "day", HH: "hour", mm: "minute", ss: "second" };
        return motif.replace(/yyyy|MM|dd|HH|mm|ss/g, (cle) => valeur(cles[cle]));
      },
      getUuid: () => randomUUID(),
      DigestAlgorithm: { SHA_256: "sha256" },
      // Octets signés, comme Apps Script.
      computeDigest: (algo, texte) => [...new Int8Array(createHash(algo).update(texte).digest())],
      base64Decode: (texte) => [...Buffer.from(texte, "base64")],
      base64Encode: (octets) => Buffer.from(octets).toString("base64"),
      newBlob: blob,
    },
    MailApp: {
      sendEmail: (message) => {
        if (etat.panneMail) throw new Error("Quota de mails dépassé");
        etat.mails.push({
          ...message,
          attachments: (message.attachments ?? []).map((b) => ({ nom: b.getName(), type: b.getContentType(), base64: Buffer.from(b.getBytes()).toString("base64") })),
          inlineImages: Object.keys(message.inlineImages ?? {}),
        });
      },
    },
    CacheService: {
      getScriptCache: () => ({
        get: (cle) => {
          const garde = etat.cache.get(cle);
          return garde && garde.fin > Date.now() ? garde.valeur : null;
        },
        put: (cle, valeur, secondes) => etat.cache.set(cle, { valeur, fin: Date.now() + secondes * 1000 }),
        remove: (cle) => etat.cache.delete(cle),
      }),
    },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (texte) => ({ texte, setMimeType: function () { return this; } }),
    },
  });
  vm.runInContext(code, contexte, { filename: "offres/Code.gs" });
  const poster = (corps) =>
    JSON.parse(contexte.doPost({ postData: { contents: typeof corps === "string" ? corps : JSON.stringify(corps) } }).texte);
  return {
    contexte,
    classeur,
    etat,
    poster,
    appeler: (action, parametres) => poster({ secret, action, ...parametres }),
    ajouterPhoto(id, octets, type) {
      etat.fichiers.set(id, { getId: () => id, getName: () => id, getBlob: () => blob([...octets], type, id), getParents: () => liste([]), setTrashed() {} });
    },
  };
}

/** Codes fixes de la démonstration en mémoire : l'offre, ses 6 produits, les 2 magasins (ordre d'appel de creerDemo). */
const CODES_FIXES = ["DEMOoffre00000000001", ...[1, 2, 3, 4, 5, 6].map((n) => `DEMOproduit00000000${n}`), "DEMOmagasin000000001", "DEMOmagasin000000002"];
const PHOTOS_DEMO = ["epicerie-sucree", "entretien", "cafe-the", "hygiene", "boissons"];

/** Google prêt à l'emploi : onglets créés, démonstration en place, identifiants des liens. */
export function creerDemonstration(options) {
  const google = creerGoogle(options);
  google.contexte.initialiser();
  google.contexte.creerDemo();
  const liens = google.etat.journal.filter((l) => l.includes("localhost")).map((l) => new URL(l.slice(l.indexOf("http"))));
  return { ...google, idOffre: liens[0].searchParams.get("o"), magasins: liens.map((lien) => lien.searchParams.get("m")) };
}

/**
 * Démonstration à codes fixes, avec des photos du site et une offre fermée, pour `OFFRES_STOCKAGE=memoire` :
 *   /offres?o=DEMOoffre00000000001&m=DEMOmagasin000000001 · offre fermée : o=DEMOfermee0000000001
 */
export function creerMemoire(options) {
  const google = creerGoogle(options);
  google.contexte.initialiser();
  const codes = [...CODES_FIXES];
  const vrai = google.contexte.codeAleatoire_;
  google.contexte.codeAleatoire_ = (prefixe) => codes.shift() ?? vrai(prefixe);
  google.contexte.creerDemo();
  google.contexte.codeAleatoire_ = vrai;
  PHOTOS_DEMO.forEach((nom, i) => {
    google.ajouterPhoto(`demo-${nom}`, fs.readFileSync(path.join(RACINE, "public/images/rayons", `${nom}.webp`)), "image/webp");
    for (const onglet of ["Produits", "Produits des offres"]) {
      const colonne = google.contexte.ONGLETS[onglet].findIndex(([cle]) => cle === "photo") + 1;
      google.classeur.getSheetByName(onglet).getRange(i + 2, colonne).setValue(`demo-${nom}`);
    }
  });
  google.contexte.ajouterLignes_(google.classeur.getSheetByName("Offres"), "Offres", [
    { id: "DEMOfermee0000000001", titre: "DEMO Offre terminée", statut: "Fermée", creeLe: new Date() },
  ]);
  return { ...google, idOffre: CODES_FIXES[0], magasins: CODES_FIXES.slice(-2) };
}
