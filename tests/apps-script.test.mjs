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

/** Champs d'une demande du formulaire unique Entreprises (route /api/demande), déjà en français. */
const demande = {
  type: "Devis",
  langue: "FR",
  nom: "Marie Durand",
  societe: "BSA Essai",
  fonction: "Responsable communication",
  email: "marie@example.com",
  telephone: "+33 6 12 34 56 78",
  site: "www.example.com",
  salaries: "1 000 à 5 000",
  poles: "Goodies et objets publicitaires, Tech",
  produits: "200 gourdes",
  adresses: "3",
  date: "15/03/2027",
  adresseEchantillons: "",
  moment: "",
  message: "Kits d'accueil pour 300 arrivants.",
  resume: "Gourde (Réf. BSA-G-012) : 200 pièces",
  page: "/entreprises",
  arrivee: "/entreprises/kits-d-accueil",
  provenance: "https://www.google.com/",
  utm: "source=linkedin · campaign=kits",
  identifiant: "6f1c2a7e-8f8e-4a37-9d43-2b3f1f0d9a10",
};
const DEMANDE_JSON = JSON.stringify({ id: demande.identifiant, type: "devis", company: { name: "BSA Essai" } }, null, 2);
const DEMANDE_CORPS = `Nom et prénom : Marie Durand\nSociété : BSA Essai\n\nDonnées complètes :\n${DEMANDE_JSON}`;
const DEMANDE_OBJET = "Demande du site · Devis · BSA Essai · 6f1c2a7e";
const DEMANDE_ENTETES = [
  "Date et heure",
  "Type",
  "Langue",
  "Nom et prénom",
  "Société",
  "Fonction",
  "E-mail",
  "Téléphone",
  "Site web",
  "Salariés",
  "Pôles",
  "Produits et quantités",
  "Nombre d'adresses",
  "Date souhaitée",
  "Adresse échantillons",
  "Moment de l'appel",
  "Message",
  "Résumé (sélection / pack / objet)",
  "Logo (lien Drive)",
  "Page",
  "Page d'arrivée",
  "Provenance",
  "utm",
  "Identifiant",
  "Statut",
];
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]).toString("base64");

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

  it("analyserRequete exige l'identifiant d'une demande", () => {
    const analyse = (fields) => context.analyserRequete(JSON.stringify({ form: "demande", fields }));
    assert.equal(analyse({ ...demande }).ok, true);
    assert.equal(analyse({ ...demande, identifiant: "" }).ok, false);
    assert.equal(analyse({ ...demande, identifiant: undefined }).ok, false);
    assert.equal(analyse({ ...demande, identifiant: "court" }).ok, false);
    assert.equal(analyse({ ...demande, identifiant: "<script>alert(1)</script>" }).ok, false);
  });

  it("construireLigne d'une demande : 25 colonnes dans l'ordre, lien du logo, Statut vide", () => {
    const date = new Date("2026-12-18T10:42:00Z");
    const ligne = Array.from(context.construireLigne("demande", { ...demande, societe: "=X" }, date, "https://drive/logo"));
    assert.equal(ligne.length, 25);
    assert.equal(ligne[0], date);
    assert.deepEqual(ligne.slice(1, 5), ["Devis", "FR", "Marie Durand", "'=X"]);
    assert.equal(ligne[7], "'+33 6 12 34 56 78");
    assert.equal(ligne[8], "www.example.com");
    assert.equal(ligne[12], "3");
    assert.equal(ligne[17], "Gourde (Réf. BSA-G-012) : 200 pièces");
    assert.equal(ligne[18], "https://drive/logo");
    assert.deepEqual(ligne.slice(19, 24), [
      "/entreprises",
      "/entreprises/kits-d-accueil",
      "https://www.google.com/",
      "source=linkedin · campaign=kits",
      demande.identifiant,
    ]);
    assert.equal(ligne[24], "");
  });

  it("objetDemande (repli) et objetAlerteDemande", () => {
    assert.equal(context.objetDemande(demande), DEMANDE_OBJET);
    assert.equal(
      context.objetDemande({ type: "Rappel", societe: "", email: "a@b.fr", identifiant: "abcdef12-3456" }),
      "Demande du site · Rappel · a@b.fr · abcdef12",
    );
    assert.equal(context.objetDemande({ societe: "'=X\nY" }), "Demande du site · Demande · =X Y · —");
    assert.equal(context.objetAlerteDemande("Demande du site · Question · ACME · 12345678", demande), "Demande du site · Question · ACME · 12345678");
    assert.equal(context.objetAlerteDemande("", demande), DEMANDE_OBJET);
    assert.equal(context.objetAlerteDemande("x".repeat(201), demande), DEMANDE_OBJET);
    assert.equal(context.objetAlerteDemande(undefined, demande), DEMANDE_OBJET);
    assert.equal(context.objetAlerteDemande("Ligne 1\r\nLigne 2", demande), "Ligne 1 Ligne 2");
  });

  it("corpsDemande : corps de la route, lien du logo, lien du classeur ; repli et limite de longueur", () => {
    const corps = context.corpsDemande(DEMANDE_CORPS, demande, "https://drive/logo", "https://docs/classeur");
    assert.ok(corps.startsWith(DEMANDE_CORPS));
    assert.match(corps, /Données complètes :\n\{/);
    assert.match(corps, /\n\nLogo \(lien Drive\) : https:\/\/drive\/logo\n\nToutes les demandes : https:\/\/docs\/classeur$/);
    assert.doesNotMatch(context.corpsDemande(DEMANDE_CORPS, demande, "", "https://docs/c"), /Logo \(lien Drive\)/);
    const repli = context.corpsDemande("", demande, "", "https://docs/c");
    assert.match(repli, /Nom et prénom : Marie Durand/);
    assert.match(repli, /Identifiant : 6f1c2a7e/);
    assert.doesNotMatch(repli, /Adresse échantillons/); // champ vide : pas de ligne
    const long = context.corpsDemande("x".repeat(60000), demande, "", "https://docs/c");
    assert.equal(long, `${"x".repeat(50000)}\n\nToutes les demandes : https://docs/c`);
  });

  it("logoAJoindre : au plus 3 Mo", () => {
    assert.equal(context.logoAJoindre(3 * 1024 * 1024), true);
    assert.equal(context.logoAJoindre(3 * 1024 * 1024 + 1), false);
    assert.equal(context.logoAJoindre(0), false);
  });

  it("identifiantDejaVu", () => {
    assert.equal(context.identifiantDejaVu([["a1b2c3d4-x"], [""], ["autre-identifiant"]], "autre-identifiant"), true);
    assert.equal(context.identifiantDejaVu([["a1b2c3d4-x"]], "a1b2c3d4"), false);
    assert.equal(context.identifiantDejaVu([], "a1b2c3d4"), false);
  });

  it("nomFichierLogo et destinataires", () => {
    assert.equal(context.nomFichierLogo("2026-12-04 14h30", "A/B", "logo.png"), "2026-12-04 14h30 – A B – logo.png");
    assert.equal(context.nomFichierLogo("2026-12-04 14h30", "", ""), "2026-12-04 14h30 – Sans société – logo");
    assert.equal(context.destinataires(""), "contact@bsa-company.com");
    assert.equal(context.destinataires("a@b.fr, pas-une-adresse, c@d.fr"), "a@b.fr,c@d.fr");
  });
});

describe("initialiser()", () => {
  it("crée les 4 onglets (en-têtes en gras, ligne figée), le dossier, et mémorise les identifiants", () => {
    const { context, state } = createAppsScript({ properties: { SECRET } });
    context.initialiser();
    const classeur = state.spreadsheet;
    assert.equal(classeur.name, "Demandes site BSA");
    assert.equal(classeur.timeZone, "Europe/Paris");
    assert.deepEqual(
      classeur.sheets.map((sheet) => sheet.name),
      ["Devis Sourcing", "Devis Entreprises", "One Shot", "Demandes Entreprises"],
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
    assert.deepEqual(Array.from(classeur.sheets[3].rows[0]), DEMANDE_ENTETES);
    // Relancer ne duplique rien.
    context.initialiser();
    assert.equal(classeur.sheets.length, 4);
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

  it("devis Entreprises (ancien formulaire, compatibilité) : écrit toujours dans « Devis Entreprises »", () => {
    const { post, state } = ready();
    assert.deepEqual(post({ secret: SECRET, form: "entreprises", fields: { societe: "ACME", email: "jo@acme.com" } }), { ok: true });
    assert.equal(state.spreadsheet.getSheetByName("Devis Entreprises").rows.length, 2);
    assert.equal(state.spreadsheet.getSheetByName("Demandes Entreprises").rows.length, 1);
  });

  it("doGet répond sans rien révéler", () => {
    const { context } = ready();
    const body = JSON.parse(context.doGet().getContent());
    assert.equal(body.ok, true);
    assert.doesNotMatch(JSON.stringify(body), new RegExp(SECRET));
  });
});

describe("doPost() — formulaire unique Entreprises (« demande »)", () => {
  const ready = (options = {}) => {
    const env = createAppsScript({ properties: { SECRET }, ...options });
    env.context.initialiser();
    return env;
  };
  const envoi = (extra = {}) => ({ secret: SECRET, form: "demande", fields: { ...demande }, objet: DEMANDE_OBJET, corps: DEMANDE_CORPS, logo: null, ...extra });
  const onglet = (state) => state.spreadsheet.getSheetByName("Demandes Entreprises");

  it("une ligne dans « Demandes Entreprises », une alerte avec l'objet, le Répondre à et le corps de la route", () => {
    const { post, state } = ready();
    assert.deepEqual(post(envoi()), { ok: true });
    const rows = onglet(state).rows;
    assert.equal(rows.length, 2);
    assert.equal(rows[1].length, 25);
    assert.equal(rows[1][1], "Devis");
    assert.equal(rows[1][4], "BSA Essai");
    assert.equal(rows[1][23], demande.identifiant);
    assert.equal(rows[1][18], ""); // pas de logo
    assert.equal(Object.prototype.toString.call(rows[1][0]), "[object Date]");
    // Aucun autre onglet touché.
    for (const nom of ["Devis Sourcing", "Devis Entreprises", "One Shot"]) assert.equal(state.spreadsheet.getSheetByName(nom).rows.length, 1);
    assert.equal(state.mails.length, 1);
    const mail = state.mails[0];
    assert.equal(mail.to, "contact@bsa-company.com");
    assert.equal(mail.subject, DEMANDE_OBJET);
    assert.equal(mail.replyTo, "marie@example.com");
    assert.ok(mail.body.startsWith(DEMANDE_CORPS));
    assert.match(mail.body, /Données complètes :/);
    assert.ok(mail.body.includes(DEMANDE_JSON));
    assert.match(mail.body, /Toutes les demandes : https:\/\/docs.google.com\/spreadsheets\/d\/classeur-lie/);
    assert.equal(mail.attachments, undefined);
    assert.equal(mail.htmlBody, undefined);
  });

  it("onglet créé à la volée s'il manque (avec ses en-têtes)", () => {
    const { post, state } = ready();
    state.spreadsheet.sheets = state.spreadsheet.sheets.filter((sheet) => sheet.name !== "Demandes Entreprises");
    assert.equal(post(envoi()).ok, true);
    assert.deepEqual(Array.from(onglet(state).rows[0]), DEMANDE_ENTETES);
    assert.equal(onglet(state).rows.length, 2);
    assert.equal(onglet(state).bold, true);
    assert.equal(onglet(state).frozen, 1);
  });

  it("logo de moins de 3 Mo : enregistré dans Drive, lien dans la ligne et le corps, joint à l'alerte", () => {
    const { post, state } = ready();
    assert.deepEqual(post(envoi({ logo: { name: "logo.png", mimeType: "image/png", base64: PNG } })), { ok: true });
    assert.equal(state.files.length, 1);
    assert.equal(state.files[0].folder, state.properties.FOLDER_ID);
    assert.match(state.files[0].name, /^\d{4}-\d{2}-\d{2} \d{2}h\d{2} – BSA Essai – logo\.png$/);
    const lien = onglet(state).rows[1][18];
    assert.match(lien, /^https:\/\/drive.google.com\/file\/d\//);
    const mail = state.mails[0];
    assert.ok(mail.body.includes(`Logo (lien Drive) : ${lien}`));
    assert.equal(mail.attachments.length, 1);
    assert.equal(mail.attachments[0].mimeType, "image/png");
    assert.equal(mail.attachments[0].bytes.length, 11);
    assert.equal(mail.attachments[0].name, state.files[0].name);
  });

  it("logo de plus de 3 Mo : enregistré dans Drive mais pas joint", () => {
    const { post, state } = ready();
    const gros = Buffer.alloc(3 * 1024 * 1024 + 10, 1);
    gros.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    assert.equal(post(envoi({ logo: { name: "gros.png", mimeType: "image/png", base64: gros.toString("base64") } })).ok, true);
    assert.equal(state.files.length, 1);
    assert.equal(state.files[0].bytes.length, gros.length);
    assert.match(onglet(state).rows[1][18], /^https:\/\/drive.google.com/);
    assert.equal(state.mails[0].attachments, undefined);
    assert.match(state.mails[0].body, /Logo \(lien Drive\) : https:\/\/drive.google.com/);
  });

  it("dédoublonnage : le même identifiant envoyé deux fois → 1 ligne, 1 e-mail, 1 fichier", () => {
    const { post, state } = ready();
    const logo = { name: "logo.png", mimeType: "image/png", base64: PNG };
    assert.deepEqual(post(envoi({ logo })), { ok: true });
    assert.deepEqual(post(envoi({ logo })), { ok: true, doublon: true });
    assert.deepEqual(post(envoi({ logo, fields: { ...demande, message: "Nouvelle tentative" } })), { ok: true, doublon: true });
    assert.equal(onglet(state).rows.length, 2);
    assert.equal(state.mails.length, 1);
    assert.equal(state.files.length, 1);
    // La recherche ne lit que la colonne Identifiant (24e).
    assert.ok(onglet(state).reads.every((read) => read.column === 24 && read.columns === 1));
    // Un autre identifiant est bien enregistré.
    assert.deepEqual(post(envoi({ fields: { ...demande, identifiant: "11111111-2222-4333-8444-555555555555" } })), { ok: true });
    assert.equal(onglet(state).rows.length, 3);
    assert.equal(state.mails.length, 2);
  });

  it("objet absent ou invalide : objet construit par le script ; e-mail invalide : pas de Répondre à", () => {
    const { post, state } = ready();
    post(envoi({ objet: undefined, fields: { ...demande, type: "Question", societe: "", email: "pas-une-adresse" } }));
    assert.equal(state.mails[0].subject, "Demande du site · Question · pas-une-adresse · 6f1c2a7e");
    assert.equal(state.mails[0].replyTo, undefined);
  });

  it("corps absent : une ligne par colonne remplie", () => {
    const { post, state } = ready();
    post(envoi({ corps: undefined }));
    assert.match(state.mails[0].body, /Nom et prénom : Marie Durand/);
    assert.match(state.mails[0].body, /Toutes les demandes : /);
  });

  it("identifiant absent ou vide : refusé, rien n'est écrit", () => {
    const { post, state } = ready();
    assert.deepEqual(post(envoi({ fields: { ...demande, identifiant: "" } })), { ok: false, error: "invalid" });
    const { identifiant, ...sans } = demande;
    assert.ok(identifiant);
    assert.deepEqual(post(envoi({ fields: sans })), { ok: false, error: "invalid" });
    assert.equal(onglet(state).rows.length, 1);
    assert.equal(state.mails.length, 0);
  });

  it("secret faux : refusé sans rien écrire", () => {
    const { post, state } = ready();
    assert.deepEqual(post(envoi({ secret: "faux-secret-faux-secret-faux-1234" })), { ok: false, error: "secret" });
    assert.equal(onglet(state).rows.length, 1);
    assert.equal(state.mails.length, 0);
  });

  it("Drive en panne : la demande est enregistrée avec une note, le logo est quand même joint", () => {
    const { post, state } = ready({ failDrive: true });
    assert.equal(post(envoi({ logo: { name: "logo.png", mimeType: "image/png", base64: PNG } })).ok, true);
    assert.match(onglet(state).rows[1][18], /non enregistré/);
    assert.equal(state.mails[0].attachments.length, 1);
  });

  it("quota d'e-mails atteint : la demande reste enregistrée et la réponse est un succès", () => {
    const { post, state } = ready({ failMail: true });
    assert.deepEqual(post(envoi()), { ok: true });
    assert.equal(onglet(state).rows.length, 2);
    assert.ok(state.errors.some((line) => line.includes("Alerte")));
  });

  it("DESTINATAIRE remplace contact@ (plusieurs adresses)", () => {
    const { post, state } = ready({ properties: { SECRET, DESTINATAIRE: "equipe@example.com, autre@example.com" } });
    post(envoi());
    assert.equal(state.mails[0].to, "equipe@example.com,autre@example.com");
  });
});
