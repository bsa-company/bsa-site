// Faux services Google en mémoire pour exécuter apps-script/offres/Code.gs dans Node (tests et faux serveur).
// Limites assumées : LockService ne verrouille rien (Node exécute chaque requête d'un bloc) et Sheets n'est qu'imité.
// Les vrais verrous et la vraie écriture se testent après l'installation du Google Sheet.
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import vm from "node:vm";

const CODE = fs.readFileSync(new URL("../../apps-script/offres/Code.gs", import.meta.url), "utf8");

class Plage {
  constructor(feuille, ligne, colonne, lignes, colonnes) {
    if (lignes < 1 || colonnes < 1 || ligne + lignes - 1 > feuille.max) throw new Error("Plage hors de la feuille");
    Object.assign(this, { feuille, ligne, colonne, lignes, colonnes });
  }
  getRow() {
    return this.ligne;
  }
  getValues() {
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
    formats.forEach((rangee, i) => (this.feuille.formats[this.ligne + i - 1] = rangee));
    return this;
  }
  setFontWeight(graisse) {
    this.feuille.gras = graisse === "bold" && this.ligne === 1;
    return this;
  }
  createTextFinder(texte) {
    let casse = false;
    let entiere = false;
    const chercheur = {
      matchCase: (v) => ((casse = v), chercheur),
      matchEntireCell: (v) => ((entiere = v), chercheur),
      findAll: () => {
        const norme = (v) => (casse ? String(v) : String(v).toLowerCase());
        const trouvees = [];
        for (let l = this.ligne; l < this.ligne + this.lignes; l++) {
          const valeur = norme(this.feuille.cases[l - 1]?.[this.colonne - 1] ?? "");
          if (entiere ? valeur === norme(texte) : valeur.includes(norme(texte))) {
            trouvees.push(new Plage(this.feuille, l, this.colonne, 1, 1));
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
    Object.assign(this, { classeur, nom, cases: [], formats: [], colonnes: [], figees: 0, gras: false, max: 1000, casesLues: 0 });
  }
  getName = () => this.nom;
  getMaxRows = () => this.max;
  getLastRow = () => this.cases.findLastIndex((rangee) => rangee.some((v) => v !== "" && v !== undefined)) + 1;
  getRange = (l, c, ls = 1, cs = 1) => new Plage(this, l, c, ls, cs);
  setFrozenRows = (n) => (this.figees = n);
  insertRowsAfter = (_, n) => (this.max += n);
  deleteRow(n) {
    this.cases.splice(n - 1, 1);
    this.formats.splice(n - 1, 1);
    this.max--;
  }
}

class Classeur {
  constructor(id) {
    Object.assign(this, { id, nom: "Sans titre", fuseau: "", feuilles: [], avantEcriture: null });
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

export function creerGoogle({ secret = "secret-de-test-assez-long-0123456789" } = {}) {
  const classeur = new Classeur("classeur-de-test");
  const etat = { proprietes: { SECRET: secret }, fichiers: new Map(), dossiers: [], journal: [], erreurs: [], verrous: 0, flush: 0 };
  let compteur = 0;
  const blob = (octets, type, nom) => ({ getBytes: () => octets, getContentType: () => type, getName: () => nom });
  const contexte = vm.createContext({
    console: { log() {}, error: (...a) => etat.erreurs.push(a.join(" ")) },
    Logger: { log: (texte) => etat.journal.push(String(texte)) },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (cle) => etat.proprietes[cle] ?? null,
        setProperty: (cle, valeur) => (etat.proprietes[cle] = String(valeur)),
      }),
    },
    SpreadsheetApp: { getActiveSpreadsheet: () => classeur, openById: () => classeur, flush: () => etat.flush++ },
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
            etat.fichiers.set(id, { getId: () => id, getName: b.getName, getBlob: () => b, setTrashed: () => etat.fichiers.delete(id) });
            return etat.fichiers.get(id);
          },
        };
        etat.dossiers.push(dossier);
        return dossier;
      },
    },
    LockService: { getScriptLock: () => ({ waitLock: () => etat.verrous++, releaseLock: () => etat.verrous-- }) },
    Utilities: {
      formatDate: (date, fuseau) => new Intl.DateTimeFormat("fr-FR", { timeZone: fuseau, year: "numeric" }).format(date),
      getUuid: () => randomUUID(),
      DigestAlgorithm: { SHA_256: "sha256" },
      // Octets signés, comme Apps Script.
      computeDigest: (algo, texte) => [...new Int8Array(createHash(algo).update(texte).digest())],
      base64Decode: (texte) => [...Buffer.from(texte, "base64")],
      base64Encode: (octets) => Buffer.from(octets).toString("base64"),
      newBlob: blob,
    },
    ContentService: {
      MimeType: { JSON: "json" },
      createTextOutput: (texte) => ({ texte, setMimeType: function () { return this; } }),
    },
  });
  vm.runInContext(CODE, contexte, { filename: "offres/Code.gs" });
  const poster = (corps) =>
    JSON.parse(contexte.doPost({ postData: { contents: typeof corps === "string" ? corps : JSON.stringify(corps) } }).texte);
  return {
    contexte,
    classeur,
    etat,
    poster,
    appeler: (action, parametres) => poster({ secret, action, ...parametres }),
    ajouterPhoto(id, octets, type) {
      etat.fichiers.set(id, { getId: () => id, getName: () => id, getBlob: () => blob([...octets], type, id), setTrashed() {} });
    },
  };
}

/** Google prêt à l'emploi : onglets créés, démonstration en place, identifiants des liens. */
export function creerDemonstration(options) {
  const google = creerGoogle(options);
  google.contexte.initialiser();
  google.contexte.creerDemo();
  const liens = google.etat.journal.filter((l) => l.includes("localhost")).map((l) => new URL(l.slice(l.indexOf("http"))));
  return { ...google, idOffre: liens[0].searchParams.get("o"), magasins: liens.map((lien) => lien.searchParams.get("m")) };
}
