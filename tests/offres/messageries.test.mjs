// Phase « messageries » de la synchronisation : MX, coupures, panne DNS, réglages. Résolveur simulé, aucun vrai DNS.
import assert from "node:assert/strict";
import { Resolver } from "node:dns/promises";
import { after, describe, it, mock } from "node:test";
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
  it("la barrière des tests refuse toute vraie résolution MX, par DNS et par HTTPS", async () => {
    await assert.rejects(fetch("https://dns.google/resolve?name=demo.example&type=MX"), /interdite/);
    assert.equal(globalThis.__reseauInterdit.pop(), "dns.google");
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
    // En erreur ou muet : redemandé une fois. Les autres : une seule demande.
    assert.deepEqual([...monde.dns.appels].sort(), [...Object.keys(mx), ...autres, "panne.example", "muet.example"].sort());
    assert.deepEqual(monde.dns.appelsHttps.sort(), ["muet", "panne"].map((d) => `https://dns.google/resolve?name=${d}.example&type=MX`));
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
        assert.ok(monde.dns.appels.length <= 208, `${ou} : ${monde.dns.appels.length} demandes`);
        assert.deepEqual(avancees, [...avancees].sort((a, b) => a - b), ou);
      }
    }
  });
  it("8 demandes en même temps, pas plus", async () => {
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
    assert.equal(maximum, 8);
  });
  it("DNS en erreur : second essai par DNS, puis HTTPS ; ni nom ni adresse dans les journaux", async () => {
    const mxHttps = (...serveurs) => ({ Status: 0, Answer: serveurs.map((s) => ({ name: "x.", type: 15, TTL: 300, data: `10 ${s}` })) });
    const https = {
      "h-google.example": mxHttps("mx.autre.example.", "ASPMX.L.GOOGLE.COM."), "h-autre.example": mxHttps("mx.autre.example."), "h-nul.example": mxHttps("."),
      "h-sans.example": { Status: 0 }, "h-cname.example": { Status: 0, Answer: [{ type: 5, data: "ghs.google.com." }] }, "h-inexistant.example": { Status: 3 },
      "h-servfail.example": { Status: 2 }, "h-429.example": 429, "h-panne.example": "panne", "h-delai.example": "delai", "h-html.example": "<html>",
    };
    const perdus = ["h-servfail.example", "h-429.example", "h-panne.example", "h-delai.example", "h-html.example"];
    const mx = { ...Object.fromEntries(Object.keys(https).map((d) => [d, "ETIMEOUT"])), "second.example": "ESERVFAIL" };
    const monde = creerMonde({ mx, https, contacts: contactsDe([...Object.keys(mx), ...domaines(20)]) });
    // Au second essai, le DNS répond.
    const simule = await globalThis.__offresMx;
    globalThis.__offresMx = Promise.resolve(async (domaine) => {
      try {
        return await simule(domaine);
      } finally {
        if (domaine === "second.example") mx[domaine] = GOOGLE;
      }
    });
    monde.google.appeler("ecrireReglage", { cle: "domainesgoogle", valeur: '["h-429.example"]' });
    const journal = [];
    const espions = ["log", "warn", "error"].map((nom) => mock.method(console, nom, (...textes) => journal.push(textes.join(" "))));
    const etat = await monde.synchroniser();
    espions.forEach((e) => e.mock.restore());
    assert.deepEqual([etat.phase, etat.avis], ["finie", ""]);
    assert.deepEqual(liste(monde), ["h-429.example", "h-google.example", "second.example"], "en erreur partout : l'état connu est gardé");
    assert.equal(monde.dns.appels.filter((d) => d === "h-google.example").length, 2);
    assert.deepEqual(monde.dns.appelsHttps.map((u) => new URL(u).searchParams.get("name")).sort(), Object.keys(https).sort());
    assert.ok(monde.dns.appelsHttps.every((u) => !/@|%40/.test(u)));
    const texte = journal.join("\n");
    for (const morceau of ["ETIMEOUT 22", "ESERVFAIL 1", "HTTPS_STATUS_2 1", "HTTPS_429 1", "HTTPS_DELAI 1", "HTTPS_ILLISIBLE 1", "AUTRE 1", `${perdus.length} sans réponse`]) assert.ok(texte.includes(morceau), `${morceau} : ${texte}`);
    assert.ok(!/\.example|@/.test(texte), texte);
  });
  it("coupée au milieu des recours HTTPS : reprise, erreurs déjà comptées gardées", async () => {
    const tous = domaines(40);
    const mx = Object.fromEntries(tous.map((d) => [d, "ETIMEOUT"]));
    // 13 domaines sur 40 sans aucune réponse, tous au début : 32,5 %.
    const https = Object.fromEntries(tous.slice(13).map((d) => [d, { Status: 0, Answer: [{ type: 15, data: "1 smtp.google.com." }] }]));
    for (const [enPlus, avis, trouves] of [[{}, "panne", ["ancien.example"]], [{ [tous[0]]: { Status: 3 } }, "", tous.slice(13)]]) {
      const monde = creerMonde({ mx, https: { ...https, ...enPlus }, contacts: contactsDe(tous) });
      monde.google.appeler("ecrireReglage", { cle: "domainesgoogle", valeur: '["ancien.example"]' });
      let etat;
      do ({ etat } = await magasins.synchroniser(!etat, 0)); while (etat.phase !== "messageries" || etat.domaines < 16);
      Object.assign(monde.mort, { a: monde.mort.n + 4 }); // bail, réglages, magasins, puis l'écriture de l'avancement
      await assert.rejects(magasins.synchroniser(false, 0));
      assert.ok(monde.mort.morte);
      monde.revivre();
      while (etat.phase !== "finie") ({ etat } = await magasins.synchroniser(false, 0));
      assert.deepEqual([etat.domaines, etat.domainesTotal, etat.avis], [40, 40, avis]);
      assert.deepEqual(liste(monde), trouves);
      assert.equal(monde.dns.appelsHttps.length, 48, "seule l'étape coupée est refaite");
    }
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
