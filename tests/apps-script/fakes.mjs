// Faux services Google (SpreadsheetApp, DriveApp, MailApp, PropertiesService…) en mémoire, pour exécuter
// apps-script/Code.gs dans Node : tests unitaires (tests/apps-script.test.mjs) et faux serveur Apps Script
// (tests/apps-script/mock-server.mjs). Seules les méthodes utilisées par Code.gs sont imitées.
// MailApp.sendEmail garde le message tel quel (pièces jointes comprises : `attachments`, blobs de Utilities.newBlob).
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
export const CODE_GS = fs.readFileSync(path.join(root, "apps-script/Code.gs"), "utf8");

class FakeRange {
  constructor(sheet, row, column, rows, columns) {
    Object.assign(this, { sheet, row, column, rows, columns });
  }
  setValues(values) {
    values.forEach((line, i) => line.forEach((value, j) => this.sheet.set(this.row + i, this.column + j, value)));
    return this;
  }
  setFontWeight(weight) {
    this.sheet.bold = weight === "bold" && this.row === 1;
    return this;
  }
  setNumberFormat(format) {
    this.sheet.formats.push({ row: this.row, column: this.column, rows: this.rows, format });
    return this;
  }
  /** Valeurs de la plage (cases vides : ""), comme Range.getValues() de Google. */
  getValues() {
    this.sheet.reads.push({ row: this.row, column: this.column, rows: this.rows, columns: this.columns });
    return Array.from({ length: this.rows }, (_, i) =>
      Array.from({ length: this.columns }, (_, j) => this.sheet.rows[this.row + i - 1]?.[this.column + j - 1] ?? ""),
    );
  }
}

class FakeSheet {
  constructor(name) {
    this.name = name;
    this.rows = [];
    this.frozen = 0;
    this.bold = false;
    this.formats = [];
    this.reads = [];
  }
  getName() {
    return this.name;
  }
  set(row, column, value) {
    while (this.rows.length < row) this.rows.push([]);
    this.rows[row - 1][column - 1] = value;
  }
  getRange(row, column, rows = 1, columns = 1) {
    if (rows < 1 || columns < 1) throw new Error("Plage vide");
    return new FakeRange(this, row, column, rows, columns);
  }
  setFrozenRows(count) {
    this.frozen = count;
  }
  getMaxRows() {
    return Math.max(1000, this.rows.length);
  }
  getLastRow() {
    return this.rows.length;
  }
  appendRow(values) {
    this.rows.push([...values]);
  }
}

class FakeSpreadsheet {
  constructor(id, name) {
    this.id = id;
    this.name = name;
    this.timeZone = "America/Los_Angeles";
    this.sheets = [new FakeSheet("Feuille 1")];
  }
  getId() {
    return this.id;
  }
  getUrl() {
    return `https://docs.google.com/spreadsheets/d/${this.id}/edit`;
  }
  rename(name) {
    this.name = name;
  }
  setSpreadsheetTimeZone(zone) {
    this.timeZone = zone;
  }
  getSheetByName(name) {
    return this.sheets.find((sheet) => sheet.name === name) ?? null;
  }
  insertSheet(name) {
    const sheet = new FakeSheet(name);
    this.sheets.push(sheet);
    return sheet;
  }
  getSheets() {
    return [...this.sheets];
  }
  deleteSheet(sheet) {
    this.sheets = this.sheets.filter((item) => item !== sheet);
  }
}

/** Crée un environnement Apps Script en mémoire et y charge Code.gs. */
export function createAppsScript({ properties = {}, bound = true, failMail = false, failDrive = false } = {}) {
  const state = {
    properties: { ...properties },
    spreadsheet: bound ? new FakeSpreadsheet("classeur-lie", "Sans titre") : null,
    created: [],
    folders: [],
    files: [],
    mails: [],
    logs: [],
    errors: [],
  };
  let counter = 0;
  const makeFolder = (name) => {
    const folder = {
      id: `dossier-${++counter}`,
      name,
      getId() {
        return this.id;
      },
      getUrl() {
        return `https://drive.google.com/drive/folders/${this.id}`;
      },
      createFile(blob) {
        if (failDrive) throw new Error("Drive indisponible");
        const file = { id: `fichier-${++counter}`, folder: this.id, ...blob };
        state.files.push(file);
        return { getUrl: () => `https://drive.google.com/file/d/${file.id}/view` };
      },
    };
    state.folders.push(folder);
    return folder;
  };

  const globals = {
    console: { log: (...a) => state.logs.push(a.join(" ")), error: (...a) => state.errors.push(a.join(" ")) },
    Logger: { log: (message) => state.logs.push(String(message)) },
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (key) => state.properties[key] ?? null,
        setProperty: (key, value) => {
          state.properties[key] = String(value);
        },
      }),
    },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => state.spreadsheet,
      openById: (id) => {
        const found = [state.spreadsheet, ...state.created].find((item) => item && item.id === id);
        if (!found) throw new Error(`Classeur ${id} introuvable`);
        return found;
      },
      create: (name) => {
        const spreadsheet = new FakeSpreadsheet(`classeur-${++counter}`, name);
        state.created.push(spreadsheet);
        return spreadsheet;
      },
    },
    DriveApp: {
      getFolderById: (id) => {
        const folder = state.folders.find((item) => item.id === id);
        if (!folder) throw new Error("Dossier introuvable");
        return folder;
      },
      getFoldersByName: (name) => {
        const list = state.folders.filter((item) => item.name === name);
        return { hasNext: () => list.length > 0, next: () => list.shift() };
      },
      createFolder: (name) => makeFolder(name),
    },
    MailApp: {
      sendEmail: (message) => {
        if (failMail) throw new Error("Quota atteint");
        state.mails.push(message);
      },
    },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: {
      // Format Java simplifié (dd, MM, yyyy, HH, mm, texte entre apostrophes), dans le fuseau demandé.
      formatDate: (date, zone, pattern) => {
        const parts = Object.fromEntries(
          new Intl.DateTimeFormat("fr-FR", {
            timeZone: zone,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
          })
            .formatToParts(date)
            .map((part) => [part.type, part.value]),
        );
        return pattern
          .replace(/'([^']*)'/g, "\u0000$1\u0000")
          .replace("yyyy", parts.year)
          .replace("MM", parts.month)
          .replace("dd", parts.day)
          .replace("HH", parts.hour)
          .replace("mm", parts.minute)
          .replace(/\u0000([^\u0000]*)\u0000/g, "$1");
      },
      base64Decode: (text) => [...Buffer.from(text, "base64")],
      newBlob: (bytes, mimeType, name) => ({ bytes: Buffer.from(bytes), mimeType, name }),
    },
    ContentService: {
      MimeType: { JSON: "application/json" },
      createTextOutput: (text) => ({
        content: text,
        setMimeType() {
          return this;
        },
        getContent() {
          return this.content;
        },
      }),
    },
  };

  const context = vm.createContext(globals);
  vm.runInContext(CODE_GS, context, { filename: "Code.gs" });
  /** Appelle doPost comme le ferait Google avec un corps texte ; renvoie l'objet JSON répondu. */
  const post = (body) =>
    JSON.parse(context.doPost({ postData: { contents: typeof body === "string" ? body : JSON.stringify(body) } }).getContent());
  return { context, state, post };
}
