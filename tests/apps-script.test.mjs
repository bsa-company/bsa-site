// Tests de apps-script/Code.gs dans Node (sans Google) : `npm run test:apps-script`.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createAppsScript } from "./apps-script/fakes.mjs";

const SECRET = "secret-de-test-assez-long-0123456789";

const sourcing = {
  langue: "FR",
  nom: "Jeanne Martin",
  societe: "=HYPERLINK(\"http://x\")",
  enseigne: "Enseigne",
  email: "jeanne@example.com",
  telephone: "+33 6 12 34 56 78",
  rayon: "Boissons",
  type: "MDD",
  volumes: "2 palettes",
  message: "Bonjour, je cherche un jus de pomme en MDD.",
  page: "/sourcing?rayon=boissons",
};

describe("fonctions pures", () => {
  const { context } = createAppsScript();

  it("nettoyerCellule préfixe =, +, -, @ d'une apostrophe et limite la longueur", () => {
    assert.equal(context.nettoyerCellule("=1+1"), "'=1+1");
    assert.equal(context.nettoyerCellule("+33 6"), "'+33 6");
    assert.equal(context.nettoyerCellule("-2"), "'-2");
    assert.equal(context.nettoyerCellule("@cmd"), "'@cmd");
    assert.equal(context.nettoyerCellule("Bonjour = salut"), "Bonjour = salut");
    assert.equal(context.nettoyerCellule(undefined), "");
    assert.equal(context.nettoyerCellule("x".repeat(6000)).length, 5000);
  });

  it("secretValide refuse un secret faux, vide ou non configuré", () => {
    assert.equal(context.secretValide(SECRET, SECRET), true);
    assert.equal(context.secretValide(SECRET.slice(0, -1) + "x", SECRET), false);
    assert.equal(context.secretValide("", SECRET), false);
    assert.equal(context.secretValide(undefined, SECRET), false);
    assert.equal(context.secretValide("court", "court"), false);
    assert.equal(context.secretValide(SECRET, null), false);
  });

  it("construireLigne respecte l'ordre des colonnes, laisse le Statut vide et nettoie les valeurs", () => {
    const date = new Date("2026-12-04T13:30:00Z");
    const ligne = context.construireLigne("sourcing", sourcing, date, "");
    assert.equal(ligne.length, 13);
    assert.equal(ligne[0], date);
    assert.deepEqual(Array.from(ligne.slice(1, 4)), ["FR", "Jeanne Martin", "'=HYPERLINK(\"http://x\")"]);
    assert.equal(ligne[6], "'+33 6 12 34 56 78");
    assert.equal(ligne[11], "/sourcing?rayon=boissons");
    assert.equal(ligne[12], "");
    const entreprises = context.construireLigne("entreprises", { societe: "ACME", logo: "" }, date, "https://drive/x");
    assert.equal(entreprises.length, 16);
    assert.equal(entreprises[13], "https://drive/x");
    assert.equal(context.construireLigne("oneshot", { email: "a@b.fr" }, date, "").length, 7);
  });

  it("objetAlerte suit le format demandé", () => {
    assert.equal(context.objetAlerte("sourcing", { societe: "ACME" }), "[Site] Devis Sourcing – ACME");
    assert.equal(context.objetAlerte("entreprises", { societe: "'=X" }), "[Site] Devis Entreprises – =X");
    assert.equal(context.objetAlerte("oneshot", { email: "a@b.fr" }), "[Site] Inscription One Shot – a@b.fr");
  });

  it("corpsAlerte contient toutes les réponses, le lien du logo et celui du classeur, HTML échappé", () => {
    const corps = context.corpsAlerte(
      "entreprises",
      { nom: "<b>Jo</b>", societe: "ACME", email: "jo@acme.fr", message: "Ligne 1\nLigne 2" },
      "04/12/2026 14:30",
      "https://drive.google.com/file/d/1/view",
      "https://docs.google.com/spreadsheets/d/2/edit",
    );
    assert.match(corps.texte, /Date et heure : 04\/12\/2026 14:30/);
    assert.match(corps.texte, /Logo \(lien Drive\) : https:\/\/drive.google.com\/file\/d\/1\/view/);
    assert.match(corps.texte, /Toutes les demandes : https:\/\/docs.google.com/);
    assert.doesNotMatch(corps.texte, /Statut/);
    assert.match(corps.html, /&lt;b&gt;Jo&lt;\/b&gt;/);
    assert.match(corps.html, /Ligne 1<br>Ligne 2/);
  });

  it("analyserRequete refuse un JSON invalide ou un formulaire inconnu", () => {
    assert.equal(context.analyserRequete("pas du json").ok, false);
    assert.equal(context.analyserRequete(JSON.stringify({ form: "autre", fields: {} })).ok, false);
    assert.equal(context.analyserRequete(JSON.stringify({ form: "oneshot" })).ok, false);
    assert.equal(context.analyserRequete(JSON.stringify({ form: "oneshot", fields: {} })).ok, true);
  });

  it("nomFichierLogo et destinataires", () => {
    assert.equal(context.nomFichierLogo("2026-12-04 14h30", "A/B", "logo.png"), "2026-12-04 14h30 – A B – logo.png");
    assert.equal(context.nomFichierLogo("2026-12-04 14h30", "", ""), "2026-12-04 14h30 – Sans société – logo");
    assert.equal(context.destinataires(""), "contact@bsa-company.com");
    assert.equal(context.destinataires("a@b.fr, pas-une-adresse, c@d.fr"), "a@b.fr,c@d.fr");
  });
});

describe("initialiser()", () => {
  it("crée les 3 onglets (en-têtes en gras, ligne figée), le dossier, et mémorise les identifiants", () => {
    const { context, state } = createAppsScript({ properties: { SECRET } });
    context.initialiser();
    const classeur = state.spreadsheet;
    assert.equal(classeur.name, "Demandes site BSA");
    assert.equal(classeur.timeZone, "Europe/Paris");
    assert.deepEqual(
      classeur.sheets.map((sheet) => sheet.name),
      ["Devis Sourcing", "Devis Entreprises", "One Shot"],
    );
    for (const sheet of classeur.sheets) {
      assert.equal(sheet.bold, true);
      assert.equal(sheet.frozen, 1);
      assert.equal(sheet.rows[0][0], "Date et heure");
      assert.ok(sheet.formats.some((f) => f.format === "dd/mm/yyyy hh:mm" && f.row === 2));
    }
    assert.deepEqual(classeur.sheets[0].rows[0].at(-1), "Statut");
    assert.equal(classeur.sheets[1].rows[0][13], "Logo (lien Drive)");
    assert.equal(state.properties.SHEET_ID, "classeur-lie");
    assert.equal(state.folders[0].name, "Logos devis site BSA");
    assert.equal(state.properties.FOLDER_ID, state.folders[0].id);
    // Relancer ne duplique rien.
    context.initialiser();
    assert.equal(classeur.sheets.length, 3);
    assert.equal(state.folders.length, 1);
  });

  it("crée le classeur s'il n'est pas rattaché et prévient si SECRET manque", () => {
    const { context, state } = createAppsScript({ bound: false });
    context.initialiser();
    assert.equal(state.created.length, 1);
    assert.equal(state.created[0].name, "Demandes site BSA");
    assert.ok(state.logs.some((line) => line.includes("SECRET")));
  });
});

describe("doPost()", () => {
  const ready = (options = {}) => {
    const env = createAppsScript({ properties: { SECRET }, ...options });
    env.context.initialiser();
    return env;
  };

  it("refuse un secret faux sans rien écrire", () => {
    const { post, state } = ready();
    assert.deepEqual(post({ secret: "faux-secret-faux-secret-faux-1234", form: "sourcing", fields: sourcing }), {
      ok: false,
      error: "secret",
    });
    assert.equal(state.spreadsheet.getSheetByName("Devis Sourcing").rows.length, 1);
    assert.equal(state.mails.length, 0);
  });

  it("refuse tout si SECRET n'est pas configuré", () => {
    const { post } = createAppsScript();
    assert.equal(post({ secret: "", form: "sourcing", fields: sourcing }).error, "secret");
  });

  it("devis Sourcing : une ligne en bas, une alerte avec Répondre à", () => {
    const { post, state } = ready();
    assert.deepEqual(post({ secret: SECRET, form: "sourcing", fields: sourcing }), { ok: true });
    post({ secret: SECRET, form: "sourcing", fields: { ...sourcing, nom: "Deuxième" } });
    const rows = state.spreadsheet.getSheetByName("Devis Sourcing").rows;
    assert.equal(rows.length, 3);
    assert.equal(rows[2][2], "Deuxième"); // la plus récente en bas
    // Date créée dans le contexte vm (autre « realm ») : instanceof ne fonctionne pas.
    assert.equal(Object.prototype.toString.call(rows[1][0]), "[object Date]");
    const mail = state.mails[0];
    assert.equal(mail.to, "contact@bsa-company.com");
    assert.equal(mail.replyTo, "jeanne@example.com");
    assert.equal(mail.subject, "[Site] Devis Sourcing – =HYPERLINK(\"http://x\")");
    assert.match(mail.body, /Rayon : Boissons/);
    assert.match(mail.body, /docs.google.com\/spreadsheets\/d\/classeur-lie/);
  });

  it("devis Entreprises avec logo : fichier dans le dossier privé, lien dans la colonne Logo et dans l'alerte", () => {
    const { post, state } = ready();
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]).toString("base64");
    const result = post({
      secret: SECRET,
      form: "entreprises",
      fields: { langue: "EN", nom: "Jo", societe: "ACME", email: "jo@acme.com", poles: "Personnalisation", logo: "" },
      logo: { name: "logo.png", mimeType: "image/png", base64: png },
    });
    assert.deepEqual(result, { ok: true });
    assert.equal(state.files.length, 1);
    assert.equal(state.files[0].folder, state.properties.FOLDER_ID);
    assert.match(state.files[0].name, /^\d{4}-\d{2}-\d{2} \d{2}h\d{2} – ACME – logo\.png$/);
    assert.equal(state.files[0].bytes.length, 11);
    const row = state.spreadsheet.getSheetByName("Devis Entreprises").rows[1];
    assert.match(row[13], /^https:\/\/drive.google.com\/file\/d\//);
    assert.match(state.mails[0].body, /Logo \(lien Drive\) : https:\/\/drive.google.com\/file/);
    assert.equal(state.mails[0].subject, "[Site] Devis Entreprises – ACME");
  });

  it("Drive en panne : la demande est enregistrée quand même, avec une note", () => {
    const { post, state } = ready({ failDrive: true });
    const result = post({
      secret: SECRET,
      form: "entreprises",
      fields: { societe: "ACME", email: "jo@acme.com" },
      logo: { name: "logo.png", mimeType: "image/png", base64: "iVBORw0KGgo=" },
    });
    assert.equal(result.ok, true);
    assert.match(state.spreadsheet.getSheetByName("Devis Entreprises").rows[1][13], /non enregistré/);
  });

  it("quota d'e-mails atteint : la demande reste enregistrée et la réponse est un succès", () => {
    const { post, state } = ready({ failMail: true });
    assert.deepEqual(post({ secret: SECRET, form: "oneshot", fields: { email: "a@b.fr" } }), { ok: true });
    assert.equal(state.spreadsheet.getSheetByName("One Shot").rows.length, 2);
    assert.ok(state.errors.some((line) => line.includes("Alerte")));
  });

  it("One Shot : objet avec l'e-mail, pas de Répondre à si l'adresse est invalide", () => {
    const { post, state } = ready();
    post({ secret: SECRET, form: "oneshot", fields: { email: "pas-une-adresse", societe: "X" } });
    assert.equal(state.mails[0].subject, "[Site] Inscription One Shot – pas-une-adresse");
    assert.equal(state.mails[0].replyTo, undefined);
  });

  it("DESTINATAIRE remplace contact@", () => {
    const { post, state } = ready({ properties: { SECRET, DESTINATAIRE: "equipe@example.com" } });
    post({ secret: SECRET, form: "oneshot", fields: { email: "a@b.fr" } });
    assert.equal(state.mails[0].to, "equipe@example.com");
  });

  it("onglet supprimé par erreur : recréé à la volée", () => {
    const { post, state } = ready();
    state.spreadsheet.sheets = state.spreadsheet.sheets.filter((sheet) => sheet.name !== "One Shot");
    assert.equal(post({ secret: SECRET, form: "oneshot", fields: { email: "a@b.fr" } }).ok, true);
    assert.equal(state.spreadsheet.getSheetByName("One Shot").rows.length, 2);
  });

  it("doGet répond sans rien révéler", () => {
    const { context } = ready();
    const body = JSON.parse(context.doGet().getContent());
    assert.equal(body.ok, true);
    assert.doesNotMatch(JSON.stringify(body), new RegExp(SECRET));
  });
});
