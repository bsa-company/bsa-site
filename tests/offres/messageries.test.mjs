// Phase « messageries » de la synchronisation : MX, coupures, panne DNS, réglages. Résolveur simulé, aucun vrai DNS.
import assert from "node:assert/strict";
import { Resolver } from "node:dns/promises";
import { after, describe, it } from "node:test";
import { contactsFictifs } from "./faux-brevo.mjs";
import { creerMonde, magasins } from "./monde.mjs";

after(() => assert.deepEqual(globalThis.__reseauInterdit, [], "aucune connexion vers l'extérieur"));

/** Un contact par domaine. */
const contactsDe = (domaines) => domaines.map((domaine, i) => ({ email: `m${i}@${domaine}`, attributs: { ENSEIGNE: "DEMO Marché", MAGASIN: `DEMO Magasin ${i}` } }));
const domaines = (n) => Array.from({ length: n }, (_, i) => `d${String(i).padStart(4, "0")}.example`);
const reglage = (monde, cle) => monde.ligne("Réglages").find((l) => l.cle === cle)?.valeur;
const liste = (monde) => JSON.parse(reglage(monde, "domainesgoogle"));
const groupeDe = async (email) => (await magasins.chercherMagasins(email)).trouves.find((m) => m.email === email).groupes;
const GOOGLE = ["ASPMX.L.Google.com."];

describe("messageries", () => {
  it("la barrière des tests refuse toute vraie résolution MX", () => {
    assert.throws(() => new Resolver().resolveMx("demo.example"), /interdite/);
    assert.equal(globalThis.__reseauInterdit.pop(), "demo.example");
  });
  it("Google, autre, inexistant, en erreur, muet ; domaines fixes jamais demandés, chaque domaine une seule fois", async () => {
    const mx = {
      "g1.example": GOOGLE, "g2.example": ["mx.autre.example", "alt1.gmail-smtp-in.l.GOOGLE.COM"], "g3.example": ["smtp.googlemail.com"],
      "faux1.example": ["mx.notgoogle.com"], "faux2.example": ["google.com.autre.example"], "nx.example": "ENOTFOUND", "vide.example": "ENODATA", "panne.example": "ESERVFAIL", "muet.example": "muet",
    };
    const autres = domaines(10);
    const fixes = ["gmail.com", "googlemail.com", "systeme-u.fr", "demo.leclerc"];
    const monde = creerMonde({ mx, contacts: [...contactsDe([...Object.keys(mx), ...autres, ...fixes]), { email: "bis@g1.example", attributs: { ENSEIGNE: "DEMO Marché" } }] });
    const etat = await monde.synchroniser();
    assert.deepEqual([etat.phase, etat.domaines, etat.domainesTotal, etat.avis], ["finie", 19, 19, ""]);
    assert.deepEqual([...monde.dns.appels].sort(), [...Object.keys(mx), ...autres].sort());
    assert.equal(reglage(monde, "domainesgoogle"), '["g1.example","g2.example","g3.example"]');
    assert.deepEqual(await groupeDe("bis@g1.example"), ["google"]);
    assert.deepEqual(await groupeDe("m7@panne.example"), []);
    assert.equal((await magasins.resumeMagasins()).resume.groupes.google, 8);
  });
  it("liste changée : comptage, recherche et cases suivent ; un domaine en erreur garde son état", async () => {
    const monde = creerMonde({ mx: { "a.example": GOOGLE, "b.example": GOOGLE }, contacts: contactsDe(["a.example", "b.example", "c.example", ...domaines(5)]) });
    await monde.synchroniser();
    assert.equal((await magasins.resumeMagasins()).resume.groupes.google, 2);
    Object.assign(monde.dns.reponses, { "a.example": "ETIMEOUT", "b.example": ["mx.autre.example"], "c.example": GOOGLE });
    await monde.synchroniser();
    assert.deepEqual(liste(monde), ["a.example", "c.example"]);
    assert.deepEqual([await groupeDe("m0@a.example"), await groupeDe("m1@b.example"), await groupeDe("m2@c.example")], [["google"], [], ["google"]]);
    const { cases } = await magasins.casesDesMagasins();
    assert.equal(cases.filter((c) => c.groupes.includes("google")).reduce((n, c) => n + c.nombre, 0), 2);
  });
  it("coupée à chaque écriture, avant ou après : reprise au même endroit, seule l'étape coupée est refaite", async () => {
    const tous = domaines(200);
    const mx = Object.fromEntries(tous.filter((_, i) => i % 7 === 0).map((d) => [d, GOOGLE]));
    for (const apres of [false, true]) {
      for (const coupe of [1, 2, 3, 4, 9, 10]) {
        const monde = creerMonde({ mx, contacts: contactsDe(tous) });
        let etat;
        do ({ etat } = await magasins.synchroniser(!etat, 0)); while (etat.phase !== "messageries");
        let vues = 0;
        monde.mort.apres = apres;
        const { push } = monde.mort.journal;
        monde.mort.journal.push = function (appel) {
          if (appel === "ecrireReglage" && ++vues === coupe) monde.mort.a = monde.mort.n + 1;
          return push.call(this, appel);
        };
        const avancees = [];
        const finir = async () => {
          while (etat.phase !== "finie") {
            ({ etat } = await magasins.synchroniser(false, 0));
            avancees.push(etat.domaines);
          }
        };
        await assert.rejects(finir());
        assert.ok(monde.mort.morte);
        monde.revivre();
        await finir();
        const ou = `écriture ${coupe}, ${apres ? "après" : "avant"}`;
        assert.deepEqual(liste(monde), Object.keys(mx).sort(), ou);
        assert.deepEqual([etat.domaines, etat.domainesTotal], [200, 200], ou);
        assert.equal(new Set(monde.dns.appels).size, 200, ou);
        assert.ok(monde.dns.appels.length <= 240, `${ou} : ${monde.dns.appels.length} demandes`);
        assert.deepEqual(avancees, [...avancees].sort((a, b) => a - b), ou);
      }
    }
  });
  it("40 demandes en même temps, pas plus", async () => {
    const monde = creerMonde({ contacts: contactsDe(domaines(130)) });
    let enCours = 0;
    let maximum = 0;
    globalThis.__offresMx = Promise.resolve(async () => {
      maximum = Math.max(maximum, ++enCours);
      await new Promise((suite) => setTimeout(suite, 2));
      enCours--;
      return [];
    });
    await monde.synchroniser();
    assert.equal(maximum, 40);
  });
  it("panne DNS générale : plus de 30 % d'erreurs, l'ancienne liste reste et la page le dit ; les inexistants ne comptent pas", async () => {
    const tous = domaines(10);
    const monde = creerMonde({ mx: { [tous[0]]: GOOGLE }, contacts: contactsDe(tous) });
    await monde.synchroniser();
    const poser = (n, code) => tous.forEach((d, i) => (monde.dns.reponses[d] = i < n ? code : d === tous[9] ? GOOGLE : []));
    poser(4, "ECONNREFUSED");
    assert.equal((await monde.synchroniser()).avis, "panne");
    assert.deepEqual(liste(monde), [tous[0]]);
    assert.equal((await magasins.resumeMagasins()).resume.synchro.avis, "panne");
    poser(3, "ECONNREFUSED");
    assert.equal((await monde.synchroniser()).avis, "");
    assert.deepEqual(liste(monde), [tous[0], tous[9]]);
    poser(9, "ENOTFOUND");
    assert.equal((await monde.synchroniser()).avis, "");
    assert.deepEqual(liste(monde), [tous[9]]);
  });
  it("liste de 45 000 caractères : arrêt clair, l'ancienne reste ; la synchronisation suivante repart", async () => {
    const longs = Array.from({ length: 800 }, (_, i) => `${"a".repeat(50)}${String(i).padStart(4, "0")}.example`);
    const monde = creerMonde({ mx: Object.fromEntries(longs.map((d) => [d, GOOGLE])), contacts: contactsDe(longs) });
    monde.google.appeler("ecrireReglage", { cle: "domainesgoogle", valeur: '["ancien.example"]' });
    const etat = await monde.synchroniser();
    assert.deepEqual([etat.phase, etat.avis], ["finie", "trop"]);
    assert.deepEqual(liste(monde), ["ancien.example"]);
    for (const d of longs.slice(10)) monde.dns.reponses[d] = [];
    assert.equal((await monde.synchroniser()).avis, "");
    assert.equal(liste(monde).length, 10);
  });
  it("ancien réglage, sans les nouveaux groupes : les choix sont gardés, les nouveaux sont en pause", async () => {
    const monde = creerMonde({ contacts: contactsFictifs(3) });
    monde.regler({ carrefour: "Actif", proxi: "Petite dose", franprix: "Pause", leclerc: "Actif", systemeu: "Actif", annuaire: "Petite dose" });
    const attendu = { carrefourfranchise: "Pause", carrefour: "Actif", proxi: "Petite dose", franprix: "Pause", leclerc: "Actif", systemeu: "Actif", google: "Pause", annuaire: "Petite dose" };
    assert.deepEqual((await magasins.resumeMagasins()).resume.reglage, attendu);
  });
});
