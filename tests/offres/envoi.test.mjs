// Envoi aux magasins, bout en bout : lots, frein, arrêt, désinscriptions, verrou. Faux Brevo, faux Google, aucun réseau.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import { contactsFictifs, JOURS_ENVOI } from "./faux-brevo.mjs";
import { aller, CHOIX, creerMonde, empreinteOffre, envoi, fermerVerrou, figer, magasins, ouvrirVerrou, stockage } from "./monde.mjs";

const { VERSION_PDF_OFFRE } = await import("../../lib/offres/format.ts");
const { introductionProposee, objetPropose } = await import("../../lib/offres/mails/offre.ts");

const ENSEIGNES = ["DEMO Marché", "DEMO Halles"];
const JOURS = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07"];

beforeEach(() => {
  figer("2027-01-04", "06:00");
  ouvrirVerrou();
});
afterEach(() => {
  mock.timers.reset();
  fermerVerrou();
  assert.deepEqual(globalThis.__reseauInterdit, [], "aucune connexion vers l'extérieur");
});

/** Magasins synchronisés, offre prête et test reçu. */
async function pret({ nombre = 1200, plus, choix = {}, produit, ...options } = {}) {
  aller("2027-01-04", "06:00");
  const monde = creerMonde({ contacts: contactsFictifs(nombre, { enseignes: ENSEIGNES, plus }), ...options });
  await monde.synchroniser();
  const { offre, empreinte } = await monde.preparerOffre(produit);
  const total = async () => {
    const { cases, reglage } = await magasins.casesDesMagasins();
    const { bilan } = await import("../../lib/offres/envoi/regles.ts");
    return bilan(cases, { ...CHOIX, enseignes: ENSEIGNES, ...choix }, reglage, "2027-01-04").total;
  };
  const demande = async (d = {}) => ({ idOffre: offre.id, empreinte, mode: "Réel", choix: { ...CHOIX, enseignes: ENSEIGNES, ...choix }, attendu: await total(), ...d });
  const valider = async (d) => envoi.validerEnvoi(await demande(d));
  return { ...monde, offre, empreinte, demande, valider };
}
/** Le matin, puis 10 h passées. */
async function journee(monde, jour) {
  aller(jour);
  const etat = await envoi.avancer(monde.offre.id);
  aller(jour, "10:30");
  monde.brevo.avancer();
  return etat;
}
const recus = (monde) => monde.brevo.etat.recus.map(([email]) => email);
const sansFaute = (monde) => {
  assert.deepEqual(monde.brevo.etat.violations, []);
  assert.equal(new Set(recus(monde)).size, recus(monde).length, "aucune adresse deux fois");
};

describe("envoi à 1 200 magasins sur 3 jours", () => {
  it("lots exacts, bon lien pour chacun, aucun exclu contacté, week-end et fin d'envoi", async () => {
    // Sur 1 300 : 25 désinscrits, 25 contactés en décembre (J01, J08), 25 en pause (Proxi), 25 d'annuaire en pause.
    // Les autres portent J09, J13, ATTENTE ou rien : ils sont tous gardés.
    const monde = await pret({
      nombre: 1300,
      plus: (i) => (i < 25 ? { bloque: true } : i < 50 ? { attributs: { JOUR_ENVOI: i % 2 ? "J01" : "J08" } } : i < 75 ? { attributs: { MAGASIN: "Proxi DEMO" } } : i < 100 ? { attributs: { STATUT: "Annuaire" } } : { attributs: { JOUR_ENVOI: JOURS_ENVOI[2 + (i % 4)] } }),
    });
    aller("2027-01-07", "15:00"); // jeudi après-midi : premier départ vendredi
    const valide = await monde.valider();
    assert.deepEqual([valide.ok, valide.total, valide.premierJour, valide.maintenant], [true, 1200, "2027-01-08", false]);
    assert.equal(monde.lire("Offres").find((o) => o.ID === monde.offre.id).Statut, "Ouverte");
    const lignes = monde.ligne("Destinataires").map((l) => Number(l.email.match(/\d+/)[0]));
    assert.notDeepEqual(lignes, [...lignes].sort((a, b) => a - b), "ordre mélangé");

    assert.equal(await journee(monde, "2027-01-07"), "rien");
    assert.equal(await journee(monde, "2027-01-08"), "programme");
    assert.equal(recus(monde).length, 500);
    assert.equal(await journee(monde, "2027-01-09"), "rien");
    assert.equal(await journee(monde, "2027-01-10"), "rien");
    assert.equal(await journee(monde, "2027-01-11"), "programme");
    assert.equal(await journee(monde, "2027-01-12"), "programme");
    assert.equal(await journee(monde, "2027-01-13"), "termine");
    assert.equal(await journee(monde, "2027-01-14"), "rien");
    sansFaute(monde);
    assert.deepEqual(monde.brevo.miennes().map((c) => [c.status, c.partis]), [["sent", 500], ["sent", 500], ["sent", 200]]);
    assert.ok(recus(monde).every((email) => Number(email.match(/\d+/)[0]) > 100));
    // Chacun a reçu SON code, celui du Sheet.
    const codes = new Map(monde.ligne("Magasins").map((l) => [l.email, l.code]));
    for (const [email, , code] of monde.brevo.etat.recus) assert.equal(code, codes.get(email));

    const [c] = monde.brevo.miennes();
    assert.deepEqual(c.sender, { name: "Raphael Ayache - BSA Company", email: "raphael@magasins.bsa-company.com" });
    assert.equal(c.replyTo, "raphael@bsa-company.com");
    assert.equal(c.attachmentUrl, `https://www.bsa-company.com/api/offres/pdf/${monde.offre.id}/BSA_Offres_de_la_semaine.pdf`);
    assert.equal(new Date(c.scheduledAt).toISOString(), "2027-01-08T09:00:00.000Z");
    assert.ok(c.htmlContent.includes(`https://www.bsa-company.com/offres?o=${monde.offre.id}&amp;m={{ contact.CODE_OFFRES }}`));
    assert.match(c.htmlContent, /<a href="\{\{ unsubscribe \}\}"/);
    // Une balise glissée dans un nom de produit reste du texte, dans le mail comme dans l'objet.
    assert.ok(!/\{\{\s*contact\.EMAIL/.test(c.htmlContent + c.subject));
    assert.deepEqual([...new Set(c.htmlContent.match(/\{\{[^}]*\}\}/g))].sort(), ["{{ contact.CODE_OFFRES }}", "{{ unsubscribe }}"]);
    assert.ok(monde.brevo.demandesLimitees() <= 100);

    const e = await monde.envoi();
    assert.deepEqual([e.statut, e.total, e.lots.map((l) => [l.prevus, l.envoyes, l.controle])], ["Terminé", 1200, [[500, 500, "OK"], [500, 500, "OK"], [200, 200, "OK"]]]);
    // Le délai de 7 jours s'applique dès l'offre suivante.
    await magasins.oublierIndex();
    const { cases } = await magasins.casesDesMagasins();
    assert.equal(cases.filter((c) => c.dernier).reduce((n, c) => n + c.nombre, 0), 1200);
  });

  it("« Petite dose » : 80 par jour, réglage changé en cours d'envoi pris en compte", async () => {
    const monde = await pret({ nombre: 400, plus: (i) => (i < 200 ? { attributs: { MAGASIN: "Proxi DEMO" } } : {}) });
    monde.regler({ proxi: "Petite dose" });
    await magasins.oublierReglages();
    assert.equal((await monde.valider()).total, 400);
    await journee(monde, JOURS[0]);
    assert.equal(recus(monde).length, 280);
    monde.regler({ proxi: "Pause" });
    assert.equal(await journee(monde, JOURS[1]), "termine");
    assert.equal(recus(monde).length, 280);
    assert.match((await monde.envoi()).raison, /^120 magasins n'ont pas été contactés/);
    sansFaute(monde);
  });
});

describe("groupes du jour", () => {
  it("Leclerc : seuls les accueils partent, en petite dose, avec Google en pause", async () => {
    const adresse = (i) => [`accueil@demo-ville${i}.leclerc`, `prenom.nom@demo-ville${i}.leclerc`, `accueil${i}@gmail.com`][i % 3];
    const monde = await pret({ nombre: 300, choix: { enseignes: ["DEMO E.Leclerc"] }, plus: (i) => ({ email: adresse(i), attributs: { ENSEIGNE: "DEMO E.Leclerc" } }) });
    monde.regler({ leclerc: "Actif", systemeu: "Actif", google: "Pause" });
    await magasins.oublierReglages();
    assert.equal((await monde.valider()).erreur, "aucun_magasin");
    monde.regler({ leclerc: "Petite dose", leclercnoms: "Pause", google: "Pause" });
    await magasins.oublierReglages();
    assert.equal((await monde.valider()).total, 100);
    assert.ok(monde.ligne("Destinataires").every((d) => d.groupe === "leclerc"));
    await journee(monde, JOURS[0]);
    assert.equal(recus(monde).length, 80);
    await journee(monde, JOURS[1]);
    assert.equal(recus(monde).length, 100);
    assert.ok(recus(monde).every((email) => /^accueil@demo-ville\d+\.leclerc$/.test(email)));
    sansFaute(monde);
  });
  it("adresses Google trouvées après la validation : le lot suivant en tient compte", async () => {
    const monde = await pret({ nombre: 100, choix: { parJour: 50 } });
    assert.equal((await monde.valider()).total, 100);
    await journee(monde, JOURS[0]);
    assert.equal(recus(monde).length, 50);
    monde.dns.reponses["demo-magasins.example"] = ["aspmx.l.google.com"];
    await monde.synchroniser();
    monde.regler({ leclercnoms: "Pause", google: "Petite dose" });
    assert.equal(await journee(monde, JOURS[1]), "programme");
    assert.equal(recus(monde).length, 58);
    monde.regler({ google: "Pause" });
    assert.equal(await journee(monde, JOURS[2]), "termine");
    sansFaute(monde);
  });
  it("domaine Google connu à la validation : en pause, aucun magasin n'est retenu", async () => {
    const monde = await pret({ nombre: 60, mx: { "demo-magasins.example": ["aspmx.l.google.com"] } });
    assert.equal((await monde.valider()).erreur, "aucun_magasin");
  });
});

describe("validation", () => {
  it("refusée : version non testée, offre changée, nombre différent, verrou, produit DEMO, offre déjà envoyée", async () => {
    const monde = await pret({ nombre: 60 });
    assert.equal((await monde.valider({ empreinte: "autre" })).erreur, "offre_changee");
    monde.google.appeler("noterTest", { idOffre: monde.offre.id, empreinte: "ancienne" });
    assert.equal((await monde.valider()).erreur, "sans_test");
    monde.google.appeler("noterTest", { idOffre: monde.offre.id, empreinte: monde.empreinte });
    assert.deepEqual(await monde.valider({ attendu: 59 }), { ok: false, erreur: "total_change", total: 60 });
    for (const [nom, valeur] of [["VERCEL_ENV", "preview"], ["OFFRES_ENVOI_REEL", "non"], ["OFFRES_ENVOI_DEPUIS", "2027-01-05"]]) {
      ouvrirVerrou();
      process.env[nom] = valeur;
      assert.equal((await monde.valider()).erreur, "verrou", nom);
    }
    ouvrirVerrou();
    // Prix changé directement dans le Sheet après l'aperçu.
    const colonne = monde.google.contexte.ONGLETS["Produits des offres"].findIndex(([c]) => c === "prixPiece") + 1;
    monde.google.classeur.getSheetByName("Produits des offres").getRange(2, colonne).setValue(350);
    assert.equal((await monde.valider()).erreur, "offre_changee");
    monde.google.classeur.getSheetByName("Produits des offres").getRange(2, colonne).setValue(349);
    assert.equal(monde.brevo.miennes().length, 0);
    assert.deepEqual((await monde.valider()).erreur, undefined);
    assert.equal((await monde.valider()).erreur, "statut_change");

    const demo = await pret({ nombre: 60, produit: { nom: "DEMO Lessive" } });
    assert.equal((await demo.valider()).erreur, "verrou");
    assert.equal(demo.ligne("Destinataires").length, 0);
  });
  it("nouvelle version du PDF : l'offre déjà testée est à tester à nouveau, un envoi en cours continue", async () => {
    // Empreinte d'avant le bon de commande vierge : la même, sans repère de version.
    const { id, objet, introduction, produits } = (await pret({ nombre: 1 })).offre;
    const contenu = (p) => [
      p.id, p.nom, p.description, p.caracteristiques, p.conditionnement, p.prixPiece, p.piecesParCarton, p.minimum, p.tva, p.paiement, p.livraisonMin, p.livraisonMax,
      p.prixConseille, p.photo,
      p.supplements.map((s) => [s.photo, s.legende]), p.ficheTechnique,
    ];
    const ancienne = (...plus) =>
      createHash("sha256").update(JSON.stringify([id, objet || objetPropose(produits), introduction || introductionProposee(produits), produits.map(contenu), ...plus])).digest("hex");
    assert.equal(ancienne(VERSION_PDF_OFFRE), empreinteOffre({ id, objet, introduction, produits }));
    assert.notEqual(ancienne(), empreinteOffre({ id, objet, introduction, produits }));

    const monde = await pret({ nombre: 600 });
    monde.google.appeler("noterTest", { idOffre: monde.offre.id, empreinte: ancienne() });
    assert.equal((await monde.valider()).erreur, "sans_test");
    monde.google.appeler("noterTest", { idOffre: monde.offre.id, empreinte: monde.empreinte });
    assert.equal((await monde.valider()).ok, true);
    // Le site change de version pendant l'envoi : l'empreinte notée devient ancienne, les lots partent quand même.
    monde.google.appeler("noterTest", { idOffre: monde.offre.id, empreinte: ancienne() });
    assert.equal(await journee(monde, JOURS[0]), "programme");
    assert.equal(await journee(monde, JOURS[1]), "programme");
  });
  it("double clic et deux onglets : un seul envoi", async () => {
    const monde = await pret({ nombre: 60 });
    const demande = await monde.demande();
    const resultats = await Promise.all([envoi.validerEnvoi(demande), envoi.validerEnvoi(demande), envoi.validerEnvoi(demande)]);
    assert.equal(resultats.filter((r) => r.ok).length, 1);
    assert.equal(monde.ligne("Envois").length, 1);
    assert.equal(monde.ligne("Destinataires").length, 60);
  });
  it("verrou refermé pendant l'envoi : le lot attend", async () => {
    const monde = await pret({ nombre: 60 });
    await monde.valider();
    process.env.OFFRES_ENVOI_REEL = "non";
    assert.equal(await journee(monde, JOURS[0]), "attente");
    assert.equal(monde.brevo.miennes().length, 0);
  });
});

describe("mode essai", () => {
  it("verrou fermé : la chaîne complète, vers la seule adresse de test", async () => {
    fermerVerrou();
    const monde = await pret({ nombre: 60, produit: { nom: "DEMO Lessive" } });
    const valide = await monde.valider({ mode: "Essai" });
    assert.deepEqual([valide.ok, valide.total, valide.maintenant], [true, 1, true]);
    assert.equal(await envoi.avancer(monde.offre.id), "programme");
    aller("2027-01-04", "06:30");
    monde.brevo.avancer();
    assert.deepEqual(recus(monde), ["essai@demo-magasins.example"]);
    assert.match(monde.brevo.etat.recus[0][2], /^[a-z0-9]{20}$/);
    sansFaute(monde);
    // Cette adresse n'entre jamais dans les magasins à contacter.
    assert.ok(!(await stockage.lireMagasins()).some((m) => m.email.startsWith("essai@")));
    aller("2027-01-05", "08:00");
    assert.equal(await envoi.avancer(monde.offre.id), "termine");
  });
  it("adresse de test absente de Brevo ou désinscrite : message clair, rien ne part", async () => {
    const monde = await pret({ nombre: 5, test: "autre@demo-magasins.example" });
    const reponse = await monde.valider({ mode: "Essai" });
    assert.match(reponse.message, /n'existe pas dans Brevo/);
    assert.equal(monde.brevo.miennes().length, 0);
  });
});

describe("frein automatique", () => {
  const cas = [
    ["2,9 % de rejets : l'envoi continue", (n) => ({ hardBounces: Math.floor(n * 0.029) }), "programme", null, 345],
    ["3 % de rejets", (n) => ({ hardBounces: Math.ceil(n * 0.03) }), "arrete", /rejets définitifs/],
    ["2 plaintes sur 500", () => ({ complaints: 2 }), "arrete", /plaintes/],
    ["statistiques à zéro", () => ({ sent: 0, delivered: 0 }), "arrete", /illisibles/],
    ["statistiques illisibles", () => ({ hardBounces: "n/a" }), "arrete", /illisibles/],
  ];
  for (const [nom, resultats, attendu, raison, parJour = 500] of cas) {
    it(nom, async () => {
      const monde = await pret({ nombre: 1000, choix: { parJour } });
      const normaux = monde.brevo.etat.resultats;
      monde.brevo.etat.resultats = (n) => ({ ...normaux(n), ...(n ? resultats(n) : {}) });
      await monde.valider();
      await journee(monde, JOURS[0]);
      assert.equal(await journee(monde, JOURS[1]), attendu);
      const e = await monde.envoi();
      if (attendu === "programme") return assert.equal(recus(monde).length, 690);
      assert.equal(e.statut, "Arrêté");
      assert.match(e.raison, raison);
      assert.equal(recus(monde).length, 500);
      // UN mail, à l'adresse de test, avec la raison ; rien de plus aux passages suivants.
      await journee(monde, JOURS[2]);
      const mails = monde.google.etat.mails;
      assert.deepEqual(mails.map((m) => m.to), ["test@bsa.example"]);
      assert.match(mails[0].subject, raison);
      sansFaute(monde);
    });
  }
  it("statistiques absentes", async () => {
    const monde = await pret({ nombre: 600 });
    monde.brevo.etat.resultats = () => null;
    await monde.valider();
    await journee(monde, JOURS[0]);
    assert.equal(await journee(monde, JOURS[1]), "arrete");
  });
  it("cumul au-delà de 2 % après 500 mails", async () => {
    const monde = await pret({ nombre: 900, choix: { parJour: 300 } });
    const normaux = monde.brevo.etat.resultats;
    monde.brevo.etat.resultats = (n) => ({ ...normaux(n), hardBounces: Math.floor(n * 0.025) });
    await monde.valider();
    assert.equal(await journee(monde, JOURS[0]), "programme");
    assert.equal(await journee(monde, JOURS[1]), "programme");
    assert.equal(await journee(monde, JOURS[2]), "arrete");
    assert.match((await monde.envoi()).raison, /depuis le début/);
  });
  it("campagne suspendue par Brevo", async () => {
    const monde = await pret({ nombre: 600 });
    await monde.valider();
    aller(JOURS[0]);
    await envoi.avancer(monde.offre.id);
    monde.brevo.miennes()[0].status = "suspended";
    assert.equal(await journee(monde, JOURS[1]), "arrete");
    assert.match((await monde.envoi()).raison, /suspendue/);
    assert.equal(recus(monde).length, 0);
  });
  for (const [nom, reponse, raison] of [
    ["clé refusée", { statut: 401, corps: { code: "unauthorized", message: "Key not found" } }, /refuse la clé/],
    ["adresse IP refusée", { statut: 401, corps: { code: "unauthorized", message: "We have detected you are using an unrecognised IP address" } }, /adresse IP/],
    ["Brevo en panne", { statut: 503, corps: null }, /ne répond pas/],
  ]) {
    it(nom, async () => {
      const monde = await pret({ nombre: 600 });
      await monde.valider();
      await journee(monde, JOURS[0]);
      monde.brevo.etat.intercepter = () => reponse;
      assert.equal(await journee(monde, JOURS[1]), "arrete");
      assert.match((await monde.envoi()).raison, raison);
      assert.equal(recus(monde).length, 500);
    });
  }
  it("panne au premier passage du matin : le second reprend, sans arrêt ni doublon", async () => {
    const monde = await pret({ nombre: 100 });
    await monde.valider();
    aller(JOURS[0]);
    monde.brevo.etat.intercepter = () => ({ statut: 503, corps: null });
    assert.equal(await envoi.avancer(monde.offre.id, { insister: false }), "panne");
    monde.brevo.etat.intercepter = null;
    aller(JOURS[0], "08:10");
    assert.equal(await envoi.avancer(monde.offre.id), "programme");
    assert.equal(monde.brevo.miennes().length, 1);
  });
  it("reprise manuelle après un arrêt : la suite part, personne deux fois", async () => {
    const monde = await pret({ nombre: 1000 });
    const normaux = monde.brevo.etat.resultats;
    monde.brevo.etat.resultats = (n) => ({ ...normaux(n), hardBounces: Math.ceil(n * 0.05) });
    await monde.valider();
    await journee(monde, JOURS[0]);
    await journee(monde, JOURS[1]);
    monde.brevo.etat.resultats = normaux;
    assert.deepEqual(await envoi.reprendre(monde.offre.id), { ok: true, prochain: JOURS[2], maintenant: false });
    assert.equal(await journee(monde, JOURS[2]), "programme");
    assert.equal(recus(monde).length, 1000);
    sansFaute(monde);
  });
});

describe("plafond du jour", () => {
  const monde1000 = async (preparer) => {
    const monde = await pret({ nombre: 1000 });
    await monde.valider();
    preparer(monde);
    const etat = await journee(monde, JOURS[0]);
    sansFaute(monde);
    return [etat, recus(monde).length];
  };
  const petiteListe = (monde, n) => {
    const membres = new Set([...monde.brevo.etat.contacts.keys()].slice(0, n));
    monde.brevo.etat.listes.set(50, { id: 50, name: "Balle toupie 3", folderId: 1, membres });
    return [50];
  };
  it("crédits insuffisants : lot réduit ; plus aucun : reporté", async () => {
    assert.deepEqual(await monde1000((m) => (m.brevo.etat.credits = 120)), ["programme", 120]);
    assert.deepEqual(await monde1000((m) => (m.brevo.etat.credits = 0)), ["reporte", 0]);
  });
  it("autre campagne programmée le même jour : lot réduit d'autant ; le lendemain : sans effet", async () => {
    assert.deepEqual(await monde1000((m) => m.brevo.autreCampagne({ scheduledAt: "2027-01-04T14:00:00Z", lists: petiteListe(m, 380) })), ["programme", 120]);
    assert.deepEqual(await monde1000((m) => m.brevo.autreCampagne({ scheduledAt: "2027-01-05T14:00:00Z", lists: petiteListe(m, 380) })), ["programme", 500]);
  });
  it("autre campagne trop grosse, ou au volume inconnu (segment) : lot reporté", async () => {
    assert.deepEqual(await monde1000((m) => m.brevo.autreCampagne({ scheduledAt: "2027-01-04T14:00:00Z" })), ["reporte", 0]);
    assert.deepEqual(await monde1000((m) => m.brevo.autreCampagne({ scheduledAt: "2027-01-04T14:00:00Z", lists: [], segments: [4] })), ["reporte", 0]);
  });
  it("autre campagne déjà partie ce matin : ses mails comptent", async () => {
    const stats = { sent: 200, delivered: 200, hardBounces: 0, complaints: 0, unsubscriptions: 0, uniqueClicks: 0 };
    assert.deepEqual(await monde1000((m) => m.brevo.autreCampagne({ status: "sent", sentDate: "2027-01-04T05:30:00Z", stats })), ["programme", 300]);
  });
  it("après 9 h 45 : rien ne part ce jour-là, aucun rattrapage en double le lendemain", async () => {
    const monde = await pret({ nombre: 1000 });
    await monde.valider();
    aller(JOURS[0], "09:50");
    assert.equal(await envoi.avancer(monde.offre.id), "attente");
    assert.equal(await journee(monde, JOURS[1]), "programme");
    assert.equal(recus(monde).length, 500);
  });
});

describe("arrêter, reprendre, se désinscrire", () => {
  it("arrêt avant 10 h : la campagne est suspendue, personne ne reçoit ; reprise : la même campagne, une seule fois", async () => {
    const monde = await pret({ nombre: 1000 });
    await monde.valider();
    aller(JOURS[0]);
    await envoi.avancer(monde.offre.id);
    aller(JOURS[0], "09:00");
    assert.deepEqual(await envoi.arreter(monde.offre.id), { ok: true, suite: "suspendu" });
    assert.equal(await journee(monde, JOURS[0]), "rien");
    assert.equal(await journee(monde, JOURS[1]), "rien");
    assert.equal(recus(monde).length, 0);
    assert.equal((await envoi.reprendre(monde.offre.id)).ok, true);
    assert.equal(await journee(monde, JOURS[2]), "programme");
    assert.equal(recus(monde).length, 500);
    assert.equal(monde.brevo.miennes().length, 1);
    assert.equal(await journee(monde, JOURS[3]), "programme");
    assert.equal(recus(monde).length, 1000);
    sansFaute(monde);
  });
  it("arrêt après 10 h : l'écran dit que le lot est parti ; l'offre reste ouverte", async () => {
    const monde = await pret({ nombre: 1000 });
    await monde.valider();
    await journee(monde, JOURS[0]);
    assert.deepEqual(await envoi.arreter(monde.offre.id), { ok: true, suite: "parti" });
    assert.equal((await stockage.lireOffreGestion(monde.offre.id)).statut, "Ouverte");
    assert.equal(await journee(monde, JOURS[1]), "rien");
    assert.equal((await envoi.reprendre(monde.offre.id)).ok, true);
    assert.equal(await journee(monde, JOURS[2]), "programme");
    assert.equal(recus(monde).length, 1000);
    sansFaute(monde);
  });
  it("arrêt pendant la préparation du lot : rien n'est programmé", async () => {
    for (const moment of ["POST /emailCampaigns", "PUT /emailCampaigns"]) {
      const monde = await pret({ nombre: 100 });
      await monde.valider();
      aller(JOURS[0]);
      let arret;
      monde.brevo.etat.intercepter = (methode, chemin) => {
        if (!arret && `${methode} ${chemin}`.startsWith(moment)) arret = envoi.arreter(monde.offre.id);
        return null;
      };
      await envoi.avancer(monde.offre.id);
      await arret;
      aller(JOURS[0], "10:30");
      monde.brevo.avancer();
      assert.equal(recus(monde).length, 0, moment);
      assert.equal((await monde.envoi()).statut, "Arrêté");
      monde.brevo.etat.intercepter = null;
      aller(JOURS[0], "15:00");
      assert.equal((await envoi.reprendre(monde.offre.id)).ok, true);
      assert.equal(await journee(monde, JOURS[1]), "programme");
      assert.equal(recus(monde).length, 100);
      assert.equal(monde.brevo.miennes().length, 1);
      sansFaute(monde);
    }
  });
  it("Brevo muet pendant l'arrêt : l'outil ne prétend pas que c'est suspendu ; un second essai suspend", async () => {
    const monde = await pret({ nombre: 100 });
    await monde.valider();
    aller(JOURS[0]);
    await envoi.avancer(monde.offre.id);
    monde.brevo.etat.intercepter = () => ({ statut: 503, corps: null });
    assert.deepEqual(await envoi.arreter(monde.offre.id), { ok: true, suite: "inconnu" });
    assert.equal((await envoi.reprendre(monde.offre.id)).erreur, "brevo");
    monde.brevo.etat.intercepter = null;
    assert.deepEqual(await envoi.arreter(monde.offre.id), { ok: true, suite: "suspendu" });
  });
  it("désinscrit entre deux lots, ou entre la préparation et le départ : ne reçoit plus rien", async () => {
    const monde = await pret({ nombre: 1000 });
    await monde.valider();
    await journee(monde, JOURS[0]);
    const recu = new Set(recus(monde));
    const restants = [...monde.brevo.etat.contacts.values()].filter((c) => c.email.startsWith("magasin") && !recu.has(c.email));
    for (const c of restants.slice(0, 40)) c.emailBlacklisted = true;
    aller(JOURS[1]);
    await envoi.avancer(monde.offre.id);
    restants[50].emailBlacklisted = true; // juste après la programmation
    await journee(monde, JOURS[1]);
    assert.equal(recus(monde).length, 500 + 459);
    for (const c of [...restants.slice(0, 40), restants[50]]) assert.ok(!recus(monde).includes(c.email));
    assert.equal((await monde.envoi()).lots[1].prevus, 460);
    assert.ok([...monde.brevo.etat.contacts.values()].filter((c) => c.emailBlacklisted).length === 41, "personne n'est réabonné");
    sansFaute(monde);
  });
  it("fermer l'offre : refusé pendant l'envoi, possible après l'arrêt", async () => {
    const monde = await pret({ nombre: 60 });
    await monde.valider();
    assert.deepEqual(await envoi.fermerOffre(monde.offre.id), { ok: false, erreur: "envoi_en_cours" });
    await envoi.arreter(monde.offre.id);
    assert.equal((await envoi.fermerOffre(monde.offre.id)).ok, true);
  });
});

describe("objets Brevo qui ne sont pas à l'outil", () => {
  it("campagne renommée, ou identifiant du Sheet remplacé par celui d'une autre : jamais touchée", async () => {
    const monde = await pret({ nombre: 100 });
    const toupie = monde.brevo.autreCampagne({ scheduledAt: "2027-01-20T09:00:00Z" });
    await monde.valider();
    aller(JOURS[0]);
    await envoi.avancer(monde.offre.id);
    const colonne = monde.google.contexte.ONGLETS.Lots.findIndex(([c]) => c === "campagne") + 1;
    monde.google.classeur.getSheetByName("Lots").getRange(2, colonne).setValue(String(toupie.id));
    assert.deepEqual(await envoi.arreter(monde.offre.id), { ok: true, suite: "inconnu" });
    assert.equal(toupie.status, "queued");
    assert.deepEqual(monde.brevo.etat.violations, []);
  });
});
