// Coupures : le serveur meurt après CHAQUE étape, avant ou après l'effet de sa demande, puis un autre reprend.
import assert from "node:assert/strict";
import { after, before, describe, it, mock } from "node:test";
import { contactsFictifs } from "./faux-brevo.mjs";
import { aller, CHOIX, creerMonde, envoi, fermerVerrou, figer, ouvrirVerrou } from "./monde.mjs";

const enseignes = ["DEMO Marché"];
const JOUR = "2027-01-04";
const muet = console.error;
before(() => {
  figer(JOUR, "06:00");
  ouvrirVerrou();
  console.error = () => {};
});
after(() => {
  mock.timers.reset();
  fermerVerrou();
  console.error = muet;
  assert.deepEqual(globalThis.__reseauInterdit, []);
});

async function pret() {
  aller(JOUR, "06:00");
  const monde = creerMonde({ contacts: contactsFictifs(320, { enseignes, plus: (i) => (i < 3 ? { bloque: true } : {}) }) });
  await monde.synchroniser();
  const { offre, empreinte } = await monde.preparerOffre();
  const demande = { idOffre: offre.id, empreinte, mode: "Réel", choix: { ...CHOIX, enseignes, parJour: 200 }, attendu: 317 };
  return { ...monde, offre, valider: () => envoi.validerEnvoi(demande) };
}
/** Un contact désinscrit après la synchronisation : l'étape « écarter » a lieu aussi. */
const desinscrire = (monde) => {
  const premier = monde.ligne("Destinataires")[0].email;
  [...monde.brevo.etat.contacts.values()].find((c) => c.email === premier).emailBlacklisted = true;
};

describe("coupure après chaque étape", () => {
  let etapes = [];
  it("sans coupure : les étapes à couper", async () => {
    const monde = await pret();
    await monde.valider();
    desinscrire(monde);
    Object.assign(monde.mort, { n: 0, journal: [] });
    assert.equal(await envoi.avancer(monde.offre.id), "programme");
    etapes = [...monde.mort.journal];
    console.log(`${etapes.length} étapes : ${etapes.join(", ")}`);
    assert.ok(etapes.filter((e) => e === "noterLot").length >= 6);
    assert.equal(monde.brevo.miennes()[0].name.startsWith("[Outil offres] "), true);
  });

  for (const apres of [false, true]) {
    it(`mort ${apres ? "après" : "avant"} l'effet de chaque demande : une seule liste, une seule campagne par lot, personne deux fois`, async () => {
      for (let n = 1; n <= etapes.length; n++) {
        const monde = await pret();
        await monde.valider();
        desinscrire(monde);
        Object.assign(monde.mort, { n: 0, a: n, apres });
        await envoi.avancer(monde.offre.id).catch(() => {});
        assert.ok(monde.mort.morte, `étape ${n}`);
        monde.revivre();
        const ou = `étape ${n} (${etapes[n - 1]})`;
        // Le second passage du matin reprend.
        aller(JOUR, "08:10");
        assert.equal(await envoi.avancer(monde.offre.id), "programme", ou);
        assert.equal(await envoi.avancer(monde.offre.id), "programme", ou);
        aller(JOUR, "10:30");
        monde.brevo.avancer();
        assert.equal(monde.brevo.etat.recus.length, 199, ou);
        aller("2027-01-05");
        assert.equal(await envoi.avancer(monde.offre.id), "programme", ou);
        aller("2027-01-05", "10:30");
        monde.brevo.avancer();
        assert.equal(monde.brevo.miennes().length, 2, ou);
        assert.equal([...monde.brevo.etat.listes.values()].filter((l) => l.outil).length, 2, ou);
        const recus = monde.brevo.etat.recus.map(([email]) => email);
        assert.equal(recus.length, 316, ou);
        assert.equal(new Set(recus).size, 316, ou);
        assert.deepEqual(monde.brevo.etat.violations, [], ou);
      }
    });
  }

  it("mort en pleine programmation, reprise seulement le lendemain : le lot parti n'est pas renvoyé", async () => {
    const monde = await pret();
    await monde.valider();
    monde.mort.journal = [];
    Object.assign(monde.mort, { n: 0, a: etapes.indexOf("PUT /emailCampaigns/" + etapes.find((e) => e.startsWith("PUT /emailCampaigns/")).split("/").pop()) + 1, apres: true });
    await envoi.avancer(monde.offre.id).catch(() => {});
    monde.revivre();
    aller(JOUR, "10:30");
    monde.brevo.avancer();
    const partis = monde.brevo.etat.recus.length;
    aller("2027-01-05");
    await envoi.avancer(monde.offre.id);
    aller("2027-01-05", "10:30");
    monde.brevo.avancer();
    const recus = monde.brevo.etat.recus.map(([email]) => email);
    assert.ok(partis === 0 || partis === 200, String(partis));
    assert.equal(new Set(recus).size, recus.length);
    assert.equal(monde.brevo.miennes().length, partis ? 2 : 1);
  });

  it("validation coupée à chaque étape : rien ne part, et la validation recommence proprement", async () => {
    const essai = await pret();
    Object.assign(essai.mort, { n: 0, journal: [] });
    assert.equal((await essai.valider()).ok, true);
    const nombre = essai.mort.journal.length;
    for (const apres of [false, true]) {
      for (let n = 1; n <= nombre; n++) {
        const monde = await pret();
        Object.assign(monde.mort, { n: 0, a: n, apres });
        await monde.valider().catch(() => {});
        monde.revivre();
        const statut = (await monde.envoi())?.statut;
        const reprise = await monde.valider();
        assert.equal(reprise.ok || (statut === "En cours" && reprise.erreur === "statut_change"), true, `étape ${n} : ${JSON.stringify(reprise)}`);
        assert.equal(monde.ligne("Destinataires").length, 317);
        assert.equal(monde.ligne("Envois").length, 1);
      }
    }
  });

  it("tâche planifiée lancée trois fois au même instant : un seul lot, une seule campagne", async () => {
    const monde = await pret();
    await monde.valider();
    const etats = await Promise.all([1, 2, 3].map(() => envoi.avancerTout(true)));
    assert.deepEqual(etats.map((e) => Object.values(e)[0]).sort(), ["occupe", "occupe", "programme"]);
    assert.equal(monde.brevo.miennes().length, 1);
    aller(JOUR, "10:30");
    monde.brevo.avancer();
    assert.equal(monde.brevo.etat.recus.length, 200);
  });
});
