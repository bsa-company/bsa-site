// Règles d'envoi : verrou, jours, groupes sensibles, choix, lots, frein. Fonctions pures.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  aParis, bilan, choisir, choisirLot, compter, contacteEnDecembre, departDu, doseDuJour, estOuvre, frein, GROUPES, groupeQuiDecide, groupesDe, groupesEnregistres, joursDEnvoi, joursNecessaires, parEnseigne, premierJour, raisonsDuVerrou, TOUS_EN_PAUSE,
} from "../../lib/offres/envoi/regles.ts";
import { JOURS_ENVOI } from "./faux-brevo.mjs";

/** Aucun domaine Google trouvé par la synchronisation. */
const AUCUN = new Set();
const paris = (jour, heure = "07:00") => new Date(`${jour}T${heure}:00+01:00`);

describe("verrou d'envoi : chaque condition bloque à elle seule", () => {
  const env = { VERCEL_ENV: "production", OFFRES_ENVOI_REEL: "oui", OFFRES_ENVOI_DEPUIS: "2027-01-04" };
  const offre = { id: "a".repeat(20), statut: "Brouillon", produits: [{ id: "b".repeat(20), nom: "Lessive" }] };
  const verrou = (e = {}, quand = paris("2027-01-04"), o = {}, attendu = "Brouillon") => raisonsDuVerrou({ ...env, ...e }, quand, { offre: { ...offre, ...o }, attendu });
  it("tout est réuni : ouvert", () => assert.deepEqual(verrou(), []));
  for (const valeur of ["preview", "development", "", undefined, "Production"]) it(`VERCEL_ENV=${valeur}`, () => assert.deepEqual(verrou({ VERCEL_ENV: valeur }), ["environnement"]));
  for (const valeur of ["non", "OUI", "oui ", "true", "1", "", undefined]) it(`OFFRES_ENVOI_REEL=${JSON.stringify(valeur)}`, () => assert.deepEqual(verrou({ OFFRES_ENVOI_REEL: valeur }), ["interrupteur"]));
  for (const valeur of ["", undefined, "bientôt", "04/01/2027", "2027-13-45"]) it(`OFFRES_ENVOI_DEPUIS=${valeur}`, () => assert.deepEqual(verrou({ OFFRES_ENVOI_DEPUIS: valeur }), ["date"]));
  it("la veille à 23 h 59, heure de Paris", () => assert.deepEqual(verrou({}, paris("2027-01-03", "23:59")), ["date"]));
  it("le jour même à minuit, heure de Paris (encore la veille en heure universelle)", () => assert.deepEqual(verrou({}, paris("2027-01-04", "00:00")), []));
  it("offre fermée, déjà ouverte ou sans produit", () => {
    assert.deepEqual(verrou({}, undefined, { statut: "Fermée" }), ["offre"]);
    assert.deepEqual(verrou({}, undefined, { statut: "Ouverte" }), ["offre"]);
    assert.deepEqual(verrou({}, undefined, { produits: [] }), ["offre"]);
    assert.deepEqual(verrou({}, undefined, {}, "Ouverte"), ["offre"]);
  });
  it("un seul produit DEMO, par son nom ou son identifiant", () => {
    assert.deepEqual(verrou({}, undefined, { produits: [...offre.produits, { id: "c".repeat(20), nom: " Demo Café" }] }), ["demo"]);
    assert.deepEqual(verrou({}, undefined, { produits: [{ id: "DEMOproduit000000001", nom: "Café" }] }), ["demo"]);
    assert.deepEqual(verrou({}, undefined, { id: "DEMOoffre00000000001" }), ["demo"]);
  });
  it("« Démo » : avec ou sans accent, majuscules et espaces ignorés, mot entier", () => {
    const produit = (nom) => verrou({}, undefined, { produits: [...offre.produits, { id: "c".repeat(20), nom }] });
    for (const nom of ["Démo", "DÉMO test", "  démo", "Demo", "DEMO Café", "Démo test iPhone", "\u00a0De\u0301mo", "Démo-test"]) assert.deepEqual(produit(nom), ["demo"], nom);
    for (const nom of ["Démonte-pneu", "Balle toupie", "Démonstration"]) assert.deepEqual(produit(nom), [], nom);
  });
});

describe("jours", () => {
  it("fériés français, week-ends, heure de départ été comme hiver", () => {
    for (const jour of ["2027-01-01", "2027-03-29", "2027-05-06", "2027-05-17", "2027-07-14", "2027-12-25", "2027-01-09", "2027-01-10"]) assert.equal(estOuvre(jour), false, jour);
    assert.equal(estOuvre("2027-01-04"), true);
    assert.deepEqual(joursDEnvoi("2026-12-31", 3), ["2026-12-31", "2027-01-04", "2027-01-05"]);
    assert.equal(departDu("2027-01-04").toISOString(), "2027-01-04T09:00:00.000Z");
    assert.equal(departDu("2027-07-05").toISOString(), "2027-07-05T08:00:00.000Z");
    assert.deepEqual(aParis(departDu("2027-03-29")), { jour: "2027-03-29", minutes: 600 });
  });
  it("premier départ : le jour même avant 9 h 30, sinon le jour ouvré suivant", () => {
    assert.equal(premierJour(paris("2027-01-04", "09:29")), "2027-01-04");
    assert.equal(premierJour(paris("2027-01-04", "09:30")), "2027-01-05");
    assert.equal(premierJour(paris("2027-01-08", "15:00")), "2027-01-11");
  });
});

describe("groupes sensibles", () => {
  const groupes = (plus, google = AUCUN) => groupesDe({ email: "x@demo.example", enseigne: "", magasin: "", statut: "", ...plus }, google);
  it("reconnus par l'adresse, l'enseigne ou le nom du magasin", () => {
    assert.deepEqual(groupes({ email: "Magasin_12@Carrefour.com" }), ["carrefour"]);
    assert.deepEqual(groupes({ email: "x@fr.carrefour.com" }), ["carrefour"]);
    assert.deepEqual(groupes({ email: "carrefour.com@demo.example" }), []);
    assert.deepEqual(groupes({ email: "x@notcarrefour.com" }), []);
    for (const enseigne of ["Super U", "SUPER-U", "U Express", "Hyper U", "Utile", "Système U", "SYSTEME U"]) assert.deepEqual(groupes({ enseigne }), ["systemeu"], enseigne);
    for (const enseigne of ["E.Leclerc", "E. LECLERC", "Leclerc Drive"]) assert.deepEqual(groupes({ enseigne }), ["leclercnoms"], enseigne);
    assert.deepEqual(groupes({ enseigne: "Autre", magasin: "Franprix Centre" }), ["franprix"]);
    assert.deepEqual(groupes({ enseigne: "PROXI SUPER", statut: "Annuaire" }), ["proxi", "annuaire"]);
    for (const enseigne of ["Super Utopie", "Proximarché", "Superette"]) assert.deepEqual(groupes({ enseigne }), [], enseigne);
  });
  it("Carrefour : franchisés et autres adresses, jamais les deux", () => {
    for (const email of ["x@franchise.carrefour.com", " X@Franchise.Carrefour.COM "]) assert.deepEqual(groupes({ email }), ["carrefourfranchise"], email);
    for (const email of ["x@carrefour.com", "x@fr.carrefour.com", "x@a.franchise.carrefour.com", "franchise.carrefour.com@carrefour.com"]) assert.deepEqual(groupes({ email }), ["carrefour"], email);
    for (const email of ["x@franchisecarrefour.com", "x@carrefour.com.example", "x@franchise.carrefour.fr"]) assert.deepEqual(groupes({ email }), [], email);
  });
  it("Leclerc, accueils : enseigne, domaine et mot d'accueil réunis", () => {
    const l = (email, enseigne = "E.Leclerc", google = AUCUN) => groupes({ email, enseigne }, google);
    for (const mot of ["accueil", "standard", "contact", "magasin", "direction", "info", "secretariat"]) {
      for (const chiffres of ["", "2", "017"]) assert.deepEqual(l(`${mot}${chiffres}@ville.leclerc`), ["leclerc"], mot + chiffres);
    }
    for (const email of [" Accueil2@Ville.LECLERC ", "accueil@a.ville.leclerc"]) assert.deepEqual(l(email), ["leclerc"], email);
    // Domaine trouvé chez Google par la synchronisation : rien de plus.
    assert.deepEqual(l("accueil@ville.leclerc", "Leclerc", new Set(["ville.leclerc"])), ["leclerc"]);
  });
  it("Leclerc, noms et autres : tout le reste, au moindre doute, et jamais les deux", () => {
    const l = (email, enseigne = "E.Leclerc") => groupes({ email, enseigne }, new Set(["centrale-regionale.example"]));
    for (const email of [
      "prenom.nom@ville.leclerc", "accueil.nom@ville.leclerc", "accueil-2@ville.leclerc", "accueil2b@ville.leclerc", "2accueil@ville.leclerc", "infos@ville.leclerc", "accueil+x@ville.leclerc",
      "secrétariat@ville.leclerc", "@ville.leclerc", "contact@centrale-regionale.example", "accueil@gmail.com", "accueil@ville-leclerc.example", "accueil@ville.leclerc.example", "accueil@leclerc",
    ]) assert.deepEqual(l(email), ["leclercnoms"], email);
    // L'enseigne ne dit pas Leclerc, ou seul le nom du magasin le dit : doute.
    for (const enseigne of ["", "Autre"]) assert.deepEqual(l("accueil@ville.leclerc", enseigne), ["leclercnoms"], enseigne);
    assert.deepEqual(groupes({ email: "accueil@ville.leclerc", magasin: "E.Leclerc Ville" }), ["leclercnoms"]);
  });
  it("Google ne s'ajoute ni à Leclerc ni à Système U, mais aux autres", () => {
    const trouve = new Set(["trouve.example"]);
    for (const email of ["x@gmail.com", "x@systeme-u.fr", "x@trouve.example"]) {
      assert.deepEqual(groupes({ email, enseigne: "Super U" }, trouve), ["systemeu"], email);
      assert.deepEqual(groupes({ email, enseigne: "E.Leclerc" }, trouve), ["leclercnoms"], email);
      assert.deepEqual(groupes({ email, enseigne: "Franprix" }, trouve), ["franprix", "google"], email);
      assert.deepEqual(groupes({ email, enseigne: "Autre" }, trouve), ["google"], email);
    }
  });
  it("destinataires déjà enregistrés : lisibles, et un ancien « leclerc » suit le groupe le plus prudent", () => {
    assert.deepEqual(groupesEnregistres(""), []);
    assert.deepEqual(groupesEnregistres("leclerc,google"), ["leclercnoms", "google"]);
    assert.deepEqual(groupesEnregistres("proxi,annuaire"), ["proxi", "annuaire"]);
  });
  it("Google : domaines fixes, puis la liste trouvée par la synchronisation", () => {
    for (const email of ["x@gmail.com", "X@GMAIL.COM", "x@googlemail.com", "x@systeme-u.fr"]) assert.deepEqual(groupes({ email }), ["google"], email);
    for (const email of ["x@notgmail.com", "x@gmail.com.example", "x@leclerc.example", "x@demoleclerc"]) assert.deepEqual(groupes({ email }), [], email);
    assert.deepEqual(groupes({ email: "x@Trouve.example" }, new Set(["trouve.example"])), ["google"]);
    assert.deepEqual(groupes({ email: "x@franchise.carrefour.com" }, new Set(["franchise.carrefour.com"])), ["carrefourfranchise", "google"]);
  });
  it("ordre et libellés de la page Magasins", () => {
    assert.deepEqual(Object.keys(GROUPES), ["carrefourfranchise", "carrefour", "proxi", "franprix", "leclerc", "leclercnoms", "systemeu", "google", "annuaire"]);
    assert.deepEqual([GROUPES.carrefourfranchise, GROUPES.carrefour, GROUPES.leclerc, GROUPES.leclercnoms, GROUPES.google], ["Carrefour franchisés", "Carrefour, autres adresses", "Leclerc, accueils des magasins", "Leclerc, noms de personnes et autres", "Adresses Gmail et messageries Google"]);
  });
  it("magasin dans deux groupes : le plus strict décide", () => {
    const deux = groupes({ email: "x@gmail.com", magasin: "Proxi" });
    assert.deepEqual(deux, ["proxi", "google"]);
    for (const [proxi, google, mode] of [["Actif", "Pause", "Pause"], ["Pause", "Actif", "Pause"], ["Petite dose", "Pause", "Pause"], ["Actif", "Petite dose", "Petite dose"], ["Actif", "Actif", "Actif"]]) {
      const reglage = { ...TOUS_EN_PAUSE, proxi, google };
      assert.equal(groupeQuiDecide(deux, reglage).mode, mode, `${proxi} + ${google}`);
      assert.equal(choisirLot([{ ordre: 1, groupes: deux }], 50, reglage).length, mode === "Pause" ? 0 : 1);
    }
  });
});

const magasin = (i, plus = {}) => ({ enseigne: "A", magasin: "", societe: "", ville: "", codePostal: "", email: `m${i}@demo.example`, statut: "", jourEnvoi: "", etat: "", pret: true, dernierEnvoi: 0, ...plus });
const choix = { enseignes: ["A"], delai: 7, exclureDecembre: true, maximum: null, parJour: 500 };
const hasard = (n) => Math.floor(Math.random() * n);

describe("choix des destinataires", () => {
  const actifs = { ...TOUS_EN_PAUSE, proxi: "Petite dose", leclercnoms: "Actif" };
  const tous = [
    ...Array.from({ length: 700 }, (_, i) => magasin(i)),
    ...Array.from({ length: 200 }, (_, i) => magasin(1000 + i, { magasin: "Proxi" })),
    ...Array.from({ length: 50 }, (_, i) => magasin(2000 + i, { magasin: "Franprix" })),
    ...Array.from({ length: 30 }, (_, i) => magasin(3000 + i, { magasin: "Leclerc" })),
    ...Array.from({ length: 40 }, (_, i) => magasin(4000 + i, { jourEnvoi: i % 2 ? "J01" : "J08" })),
    ...Array.from({ length: 20 }, (_, i) => magasin(5000 + i, { dernierEnvoi: paris("2027-01-02").getTime() })),
    magasin(6000, { etat: "Désinscrit ou rejeté" }), magasin(6001, { pret: false }), magasin(6002, { statut: "Désinscrit" }), magasin(6003, { statut: "Hard bounce" }),
    magasin(6004, { enseigne: "B" }), magasin(5), magasin(6005, { email: "" }),
  ];
  it("l'écran et le serveur trouvent le même nombre ; les exclus le sont toujours", () => {
    const vu = bilan(compter(tous, AUCUN), choix, actifs, "2027-01-04");
    const retenus = choisir(tous, choix, actifs, "2027-01-04", hasard, AUCUN);
    assert.deepEqual(vu.ecartes, { delai: 20, decembre: 40, pause: 50 });
    // Une adresse en double dans la base n'est retenue qu'une fois.
    assert.equal(retenus.length, 930);
    assert.equal(vu.total, 931);
    assert.equal(new Set(retenus.map((r) => r.magasin.email)).size, 930);
    assert.ok(!retenus.some((r) => /60\d\d@/.test(r.magasin.email)));
    assert.equal(vu.jours, 3); // 200 Proxi à 80 par jour
  });
  it("« contacté en décembre » : J01 à J08 seulement", () => {
    for (const jour of ["J01", "J02", "J03", "J04", "J05", "J06", "J07", "J08", " J01 ", "j08"]) assert.equal(contacteEnDecembre(jour), true, jour);
    for (const jour of ["", " ", "ATTENTE", "J09", "J10", "J11", "J12", "J13", "J00", "J1", "J011", "XJ01", "12"]) assert.equal(contacteEnDecembre(jour), false, jour);
  });
  it("décembre coché : J01 et J08 écartés ; J09, J13, ATTENTE et vide gardés ; même nombre à l'écran et au choix", () => {
    const base = JOURS_ENVOI.flatMap((jourEnvoi, j) => Array.from({ length: 10 }, (_, i) => magasin(j * 100 + i, { jourEnvoi })));
    for (const [exclureDecembre, jours] of [[true, ["J09", "J13", "ATTENTE", ""]], [false, JOURS_ENVOI]]) {
      const vu = bilan(compter(base, AUCUN), { ...choix, exclureDecembre }, actifs, "2027-01-04");
      const retenus = choisir(base, { ...choix, exclureDecembre }, actifs, "2027-01-04", hasard, AUCUN);
      assert.deepEqual([vu.total, vu.ecartes.decembre], [jours.length * 10, exclureDecembre ? 20 : 0]);
      assert.equal(retenus.length, vu.total);
      assert.deepEqual([...new Set(retenus.map((r) => r.magasin.jourEnvoi))].sort(), [...jours].sort());
    }
  });
  it("délai 0 et décembre décoché : ces magasins reviennent ; maximum respecté", () => {
    assert.equal(bilan(compter(tous, AUCUN), { ...choix, delai: 0, exclureDecembre: false }, actifs, "2027-01-04").total, 991);
    assert.equal(bilan(compter(tous, AUCUN), { ...choix, delai: 3 }, actifs, "2027-01-05").total, 951);
    assert.equal(choisir(tous, { ...choix, maximum: 100 }, actifs, "2027-01-04", hasard, AUCUN).length, 100);
    assert.equal(bilan(compter(tous, AUCUN), { ...choix, maximum: 100 }, actifs, "2027-01-04").total, 100);
  });
  it("nombre de jours", () => {
    assert.deepEqual([joursNecessaires(2140, 0, 500), joursNecessaires(0, 81, 500), joursNecessaires(10, 100, 50)], [5, 2, 13]);
  });
  it("petite dose : 16 % des mails du jour, 80 au plus, 1 au moins", () => {
    assert.deepEqual([1, 6, 7, 50, 75, 100, 500, 1000].map(doseDuJour), [1, 1, 1, 8, 12, 16, 80, 80]);
  });
  it("nombre de jours annoncé = nombre de lots, avec ou sans maximum, dose jamais dépassée", () => {
    const reglage = { ...TOUS_EN_PAUSE, proxi: "Petite dose", google: "Petite dose" };
    for (const [normaux, doses] of [[1000, 160], [400, 100], [84, 16], [85, 16], [0, 90], [300, 0], [37, 61]]) {
      const base = [...Array.from({ length: normaux }, (_, i) => magasin(i)), ...Array.from({ length: doses }, (_, i) => magasin(10_000 + i, i % 2 ? { magasin: "Proxi" } : { email: `g${i}@gmail.com` }))];
      for (const parJour of [50, 100, 500, 1000]) {
        for (const maximum of [null, 60, 333]) {
          const demande = { ...choix, parJour, maximum };
          const vu = bilan(compter(base, AUCUN), demande, reglage, "2027-01-04");
          // Deux ordres : au hasard, et le pire, où toutes les « Petite dose » sont à la fin.
          for (const ordonner of [hasard, (n) => n - 1]) {
            let attente = choisir(base, demande, reglage, "2027-01-04", ordonner, AUCUN).map(({ groupes }, i) => ({ ordre: i + 1, groupes }));
            assert.equal(attente.length, vu.total);
            let lots = 0;
            while (attente.length) {
              const lot = choisirLot(attente, parJour, reglage);
              assert.ok(lot.length > 0 && lot.length <= parJour);
              assert.ok(lot.filter((m) => m.groupes.length).length <= doseDuJour(parJour));
              const partis = new Set(lot.map((m) => m.ordre));
              attente = attente.filter((m) => !partis.has(m.ordre));
              lots++;
            }
            assert.equal(lots, vu.jours, `${normaux} + ${doses}, ${parJour} par jour, maximum ${maximum}`);
          }
        }
      }
    }
  });
  it("accueils Leclerc en petite dose, Google en pause : eux seuls partent, à la dose prévue", () => {
    const base = [
      ...Array.from({ length: 200 }, (_, i) => magasin(i, { enseigne: "E.Leclerc", email: `accueil@ville${i}.leclerc` })),
      ...Array.from({ length: 50 }, (_, i) => magasin(i, { enseigne: "E.Leclerc", email: `prenom.nom@ville${i}.leclerc` })),
      ...Array.from({ length: 50 }, (_, i) => magasin(i, { enseigne: "E.Leclerc", email: `accueil${i}@gmail.com` })),
      ...Array.from({ length: 50 }, (_, i) => magasin(i, { enseigne: "Super U", email: `u${i}@systeme-u.fr` })),
      ...Array.from({ length: 50 }, (_, i) => magasin(i, { enseigne: "Autre", email: `g${i}@gmail.com` })),
    ];
    const reglage = { ...TOUS_EN_PAUSE, leclerc: "Petite dose" };
    const demande = { ...choix, enseignes: ["E.Leclerc", "Super U", "Autre"] };
    const vu = bilan(compter(base, AUCUN), demande, reglage, "2027-01-04");
    assert.deepEqual([vu.total, vu.jours, vu.ecartes.pause], [200, 3, 200]);
    const retenus = choisir(base, demande, reglage, "2027-01-04", hasard, AUCUN);
    assert.equal(retenus.length, 200);
    assert.ok(retenus.every((r) => /^accueil@ville\d+\.leclerc$/.test(r.magasin.email)));
    const attente = retenus.map(({ groupes }, i) => ({ ordre: i + 1, groupes }));
    assert.deepEqual([choisirLot(attente, 500, reglage).length, choisirLot(attente, 50, reglage).length], [80, 8]);
    assert.equal(choisirLot(attente, 500, TOUS_EN_PAUSE).length, 0);
  });
  it("les deux groupes Leclerc en petite dose se partagent les places", () => {
    const attente = [...Array(100).fill("leclerc"), ...Array(100).fill("leclercnoms")].map((g, i) => ({ ordre: i + 1, groupes: [g] }));
    const lot = choisirLot(attente, 500, { ...TOUS_EN_PAUSE, leclerc: "Petite dose", leclercnoms: "Petite dose" });
    assert.deepEqual(["leclerc", "leclercnoms"].map((g) => lot.filter((m) => m.groupes[0] === g).length), [40, 40]);
  });
  it("liste des enseignes : « En pause » si tous ses magasins le sont, sinon leur nombre, même 0", () => {
    const base = [
      magasin(1, { enseigne: "Pause", magasin: "Franprix" }), magasin(2, { enseigne: "Pause", magasin: "Franprix", jourEnvoi: "J01" }),
      magasin(3, { enseigne: "Décembre", jourEnvoi: "J01" }),
      magasin(4, { enseigne: "Mixte zéro", magasin: "Franprix" }), magasin(5, { enseigne: "Mixte zéro", jourEnvoi: "J01" }),
      magasin(6, { enseigne: "Mixte un", magasin: "Franprix" }), magasin(7, { enseigne: "Mixte un" }),
    ];
    const vu = (cases) => Object.fromEntries(parEnseigne(cases, choix, TOUS_EN_PAUSE, "2027-01-04").map((e) => [e.nom, [e.nombre, e.enPause]]));
    const attendu = { Pause: [0, true], Décembre: [0, false], "Mixte zéro": [0, false], "Mixte un": [1, false] };
    assert.deepEqual(vu(compter(base, AUCUN)), attendu);
    assert.deepEqual(vu(compter([...base].reverse(), AUCUN)), attendu);
  });
  it("lot du jour : 80 « Petite dose » au plus, partagés entre les groupes ; un groupe mis en pause attend", () => {
    const attente = [
      ...Array.from({ length: 600 }, (_, i) => ({ ordre: i + 1, groupes: [] })),
      ...Array.from({ length: 100 }, (_, i) => ({ ordre: 700 + i, groupes: ["proxi"] })),
      ...Array.from({ length: 20 }, (_, i) => ({ ordre: 900 + i, groupes: ["leclerc"] })),
      ...Array.from({ length: 20 }, (_, i) => ({ ordre: 950 + i, groupes: ["franprix"] })),
    ];
    const reglage = { ...TOUS_EN_PAUSE, proxi: "Petite dose", leclerc: "Petite dose" };
    const lot = choisirLot(attente, 1000, reglage);
    const compte = (g) => lot.filter((m) => m.groupes.includes(g)).length;
    assert.deepEqual([lot.length, compte("proxi"), compte("leclerc"), compte("franprix")], [680, 60, 20, 0]);
    assert.equal(choisirLot(attente, 500, reglage).length, 500);
    // Volume réellement disponible : 50 places, donc 8 « Petite dose ».
    const reduit = choisirLot(attente, 50, reglage);
    assert.deepEqual([reduit.length, reduit.filter((m) => m.groupes.length).length], [50, 8]);
  });
});

describe("frein", () => {
  const lot = (envoyes, rejets = 0, plaintes = 0) => ({ envoyes, arrives: envoyes - rejets, rejets, plaintes, desinscrits: 0, clics: 0 });
  it("rejets d'un lot : 2,9 % passe, 3 % arrête", () => {
    assert.equal(frein([lot(1000, 0), lot(1000, 29)]), null);
    assert.match(frein([lot(1000, 0), lot(1000, 30)]), /30 sur 1000, soit 3/);
    assert.equal(frein([lot(100, 2)]), null);
    assert.match(frein([lot(100, 3)]), /dernier lot/);
  });
  it("rejets d'un lot : au moins 3", () => {
    assert.equal(frein([lot(50, 2)]), null);
    assert.match(frein([lot(50, 3)]), /3 sur 50, soit 6/);
    assert.match(frein([lot(500, 15)]), /15 sur 500, soit 3/);
  });
  it("rejets cumulés : au-delà de 2 %, à partir de 500 mails", () => {
    assert.equal(frein([lot(250, 7), lot(240, 7)]), null);
    assert.match(frein([lot(250, 7), lot(250, 7)]), /depuis le début/);
    assert.equal(frein([lot(500, 10), lot(500, 10)]), null);
  });
  it("plaintes : 0,1 % et au moins 2, sur un lot ou au total", () => {
    assert.equal(frein([lot(500, 0, 1)]), null);
    assert.match(frein([lot(500, 0, 2)]), /plaintes/);
    assert.equal(frein([lot(2001, 0, 2)]), null);
    assert.match(frein([lot(1000, 0, 1), lot(1000, 0, 1)]), /plaintes/);
  });
  it("aucun mail compté : arrêt", () => assert.match(frein([lot(0)]), /illisibles/));
});
