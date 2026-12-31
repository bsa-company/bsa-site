// Synchronisation des 21 000 magasins : codes, coupures, reprise. Faux Brevo, faux Google, aucun réseau.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contactsFictifs, LISTE_MAGASINS, NORMAUX } from "./faux-brevo.mjs";
import { creerMonde, magasins, stockage } from "./monde.mjs";

const codes = (monde) => new Map(monde.ligne("Magasins").map((l) => [l.email, l.code]));
const verifier = (monde, nombre) => {
  const lignes = monde.ligne("Magasins");
  assert.equal(lignes.length, nombre);
  assert.equal(new Set(lignes.map((l) => l.email)).size, nombre, "aucune adresse en double");
  assert.equal(new Set(lignes.map((l) => l.code)).size, nombre, "aucun code en double");
  assert.ok(lignes.every((l) => /^[a-z0-9]{20}$/.test(l.code)));
  const dansBrevo = new Map([...monde.brevo.etat.contacts.values()].map((c) => [c.email, c.attributes.CODE_OFFRES]));
  for (const l of lignes) assert.equal(dansBrevo.get(l.email), l.code);
  assert.deepEqual(monde.brevo.etat.violations, []);
};

describe("synchronisation de 21 000 magasins", () => {
  it("complète, puis relancée : mêmes codes, aucun doublon ; le Sheet est écrit avant Brevo", async () => {
    const monde = creerMonde({ contacts: contactsFictifs(21_000, { plus: (i) => ({ bloque: i % 100 === 0 }) }) });
    monde.brevo.etat.intercepter = (methode, chemin, corps) => {
      if (chemin !== "/contacts/batch") return null;
      const connus = codes(monde);
      for (const c of corps.contacts) assert.equal(connus.get(monde.brevo.etat.contacts.get(c.id).email), c.attributes.CODE_OFFRES);
      return null;
    };
    const etat = await monde.synchroniser();
    assert.deepEqual([etat.lus, etat.total, etat.nouveaux, etat.ecrits, etat.absents], [21_000, 21_000, 21_000, 21_000, 0]);
    verifier(monde, 21_000);
    const avant = codes(monde);
    const ecritures = monde.brevo.etat.appels.filter((a) => a.methode !== "GET").length;
    const relance = await monde.synchroniser();
    assert.equal(relance.nouveaux, 0);
    assert.deepEqual(codes(monde), avant);
    assert.equal(monde.brevo.etat.appels.filter((a) => a.methode !== "GET").length, ecritures, "rien à réécrire dans Brevo");

    const { resume } = await magasins.resumeMagasins();
    assert.deepEqual([resume.prets, resume.bloques, resume.problemes, resume.total], [20_790, 210, 0, 21_000]);
    // Recherche : mesurée avec 21 000 lignes, après la première lecture.
    const debut = performance.now();
    for (let i = 0; i < 20; i++) {
      const nom = `DEMO Magasin ${20_000 + i}`;
      assert.ok((await magasins.chercherMagasins(nom.toLowerCase())).trouves.some((m) => m.magasin === nom));
    }
    const duree = (performance.now() - debut) / 20;
    console.log(`recherche parmi 21 000 magasins : ${duree.toFixed(1)} ms`);
    assert.ok(duree < 250, `${duree} ms`);
    // Aucun code ne sort vers l'écran.
    assert.ok(!JSON.stringify(await magasins.chercherMagasins("demo")).includes(avant.get("magasin1@demo-magasins.example")));
    // Compressée, la copie du cache tient dans les limites (2 Mo par valeur).
    assert.ok([...globalThis.__offresCache.valeurs.values()].every((v) => v.length < 2_000_000));
  });

  it("coupée à trois endroits, reprise à chaque fois : aucun code changé, aucun doublon", async () => {
    const monde = creerMonde({ contacts: contactsFictifs(21_000) });
    const releves = [];
    const endroits = [
      ["fusionnerMagasins", 9, true], // le Sheet a écrit, la réponse s'est perdue
      ["GET /contacts/lists/7/contacts", 12, false], // pendant la lecture de Brevo
      ["POST /contacts/batch", 57, true], // pendant l'écriture des codes
    ];
    for (const [nom, fois, apres] of endroits) {
      let vus = 0;
      Object.assign(monde.mort, { apres });
      const push = monde.mort.journal.push;
      monde.mort.journal.push = function (appel) {
        if (appel === nom && ++vus === fois) monde.mort.a = monde.mort.n + 1;
        return push.call(this, appel);
      };
      await assert.rejects(monde.synchroniser(), undefined, `pas de coupure : ${nom}`);
      assert.ok(monde.mort.morte, `coupure ${nom}`);
      monde.revivre();
      releves.push(codes(monde));
    }
    await monde.synchroniser();
    verifier(monde, 21_000);
    const fin = codes(monde);
    for (const releve of releves) {
      assert.ok(releve.size > 0);
      for (const [email, code] of releve) assert.equal(fin.get(email), code);
    }
  });
});

describe("synchronisation, cas particuliers", () => {
  const petite = () => creerMonde({ contacts: contactsFictifs(1200) });
  it("attribut manquant dans Brevo : arrêt clair, rien n'est écrit", async () => {
    for (const absent of ["ENSEIGNE", "MAGASIN", "PRENOM", "NOM", "STATUT", "LOT", "JOUR_ENVOI"]) {
      const monde = creerMonde({ contacts: contactsFictifs(3), attributs: NORMAUX.filter((nom) => nom !== absent) });
      await assert.rejects(monde.synchroniser(), new RegExp(`Il manque dans Brevo : ${absent}\\. Rien n'a été modifié`));
      assert.equal(monde.ligne("Magasins").length, 0);
      assert.ok(monde.brevo.etat.appels.every((a) => a.methode === "GET"));
    }
  });
  it("ni VILLE ni CODE_POSTAL dans Brevo : synchronisation complète, société lue dans COMPANY", async () => {
    const monde = petite();
    assert.ok(!["VILLE", "CODE_POSTAL", "SOCIETE"].some((nom) => monde.brevo.etat.attributs.has(nom)));
    const etat = await monde.synchroniser();
    assert.deepEqual([etat.phase, etat.lus, etat.ecrits], ["finie", 1200, 1200]);
    verifier(monde, 1200);
    const ligne = monde.ligne("Magasins").find((l) => l.email === "magasin6@demo-magasins.example");
    assert.deepEqual([ligne.societe, ligne.ville, ligne.codePostal], ["DEMO Société 6", "", ""]);
  });
  it("ville, code postal et société : lus s'ils existent ; vides ou disparus de Brevo, ceux du Sheet restent", async () => {
    const connus = { VILLE: "DEMO Ville", CODE_POSTAL: "01000", COMPANY: "DEMO Société" };
    const monde = creerMonde({ contacts: contactsFictifs(3, { plus: () => ({ attributs: connus }) }), attributs: [...NORMAUX, "VILLE", "CODE_POSTAL"] });
    const controler = () => {
      const lignes = monde.ligne("Magasins");
      assert.equal(lignes.length, 3);
      for (const l of lignes) assert.deepEqual([l.ville, l.codePostal, l.societe], ["DEMO Ville", "01000", "DEMO Société"]);
    };
    await monde.synchroniser();
    controler();
    for (const vider of [(a, nom) => (a[nom] = ""), (a, nom) => delete a[nom]]) {
      for (const contact of monde.brevo.etat.contacts.values()) for (const nom of Object.keys(connus)) vider(contact.attributes, nom);
      await monde.synchroniser();
      controler();
    }
    for (const nom of Object.keys(connus)) monde.brevo.etat.attributs.delete(nom);
    await monde.synchroniser();
    controler();
  });
  it("CODE_OFFRES présent avant l'outil : il n'est pas repris", async () => {
    const monde = petite();
    monde.brevo.etat.attributs.add("CODE_OFFRES");
    await assert.rejects(monde.synchroniser(), /n'a pas été créé par l'outil/);
    assert.ok(monde.brevo.etat.appels.every((a) => a.methode === "GET"));
  });
  it("création de l'attribut à la réponse perdue : la reprise le reconnaît", async () => {
    const monde = petite();
    Object.assign(monde.brevo.etat, { intercepter: (m, c) => (m === "POST" && c.includes("attributes") ? "apres" : null) });
    await assert.rejects(monde.synchroniser(), /ne répond pas/);
    monde.brevo.etat.intercepter = null;
    await monde.synchroniser();
    verifier(monde, 1200);
  });
  it("ralentissement demandé (429) et pannes passagères : la synchronisation continue", async () => {
    const monde = petite();
    let n = 0;
    monde.brevo.etat.intercepter = () => (++n % 5 === 0 ? { statut: 429, corps: { code: "too_many_requests" }, attente: 1 } : n % 7 === 0 ? { statut: 502, corps: null } : null);
    // La création de l'attribut n'est jamais refaite à l'aveugle : elle passe ici du premier coup.
    await monde.synchroniser();
    verifier(monde, 1200);
  });
  it("contact supprimé entre la lecture et l'écriture : signalé, jamais sélectionnable, les autres passent", async () => {
    const monde = petite();
    const perdu = [...monde.brevo.etat.contacts.values()][42];
    let fait = false;
    monde.brevo.etat.intercepter = (m, c) => {
      if (c === "/contacts/batch" && !fait) {
        fait = true;
        monde.brevo.etat.contacts.delete(perdu.id);
      }
      return null;
    };
    await monde.synchroniser();
    const lignes = monde.ligne("Magasins");
    assert.deepEqual(lignes.filter((l) => l.codeBrevo !== "OUI").map((l) => [l.email, l.codeBrevo]), [[perdu.email, "REFUSÉ"]]);
    assert.equal((await stockage.lireMagasins()).filter((m) => m.pret).length, 1199);
  });
  it("sorti de la liste Brevo : plus sélectionnable, ligne et code gardés ; revenu : même code", async () => {
    const monde = petite();
    await monde.synchroniser();
    const avant = codes(monde);
    const { membres } = monde.brevo.etat.listes.get(LISTE_MAGASINS);
    const [parti] = membres;
    membres.delete(parti);
    assert.equal((await monde.synchroniser()).absents, 1);
    assert.equal(monde.ligne("Magasins").filter((l) => l.etat === "Absent de Brevo").length, 1);
    membres.add(parti);
    await monde.synchroniser();
    assert.deepEqual(codes(monde), avant);
    assert.ok(monde.ligne("Magasins").every((l) => l.etat === ""));
  });
  it("coordonnées saisies dans une commande : gardées après une synchronisation, et rendues au magasin", async () => {
    const monde = petite();
    await monde.synchroniser();
    const { code, email } = monde.ligne("Magasins")[5];
    monde.google.contexte.creerDemo();
    const idOffre = monde.google.classeur.lire("Offres").find((o) => o.Statut === "Ouverte").ID;
    const { offre } = await stockage.lireOffre(idOffre, "");
    const [p] = offre.produits;
    const coordonnees = {
      magasin: "Nom saisi", societe: "Société saisie", siret: "01234567890123", contact: "Contact saisi", portable: "+33 6 99 00 12 34", telephone: "0199001234", email: "commande@magasin.example",
      adresse: "1 rue saisie", codePostal: "01000", ville: "Ville saisie", facturationAdresse: "", facturationCodePostal: "", facturationVille: "", observations: "",
    };
    const donnees = { idOffre, codeMagasin: code, cle: crypto.randomUUID(), quantites: { [p.id]: p.minimum }, totalHt: p.prixPiece * p.piecesParCarton * p.minimum, coordonnees };
    assert.ok(monde.google.appeler("creerCommande", { donnees }).ok);
    await monde.synchroniser();
    const ligne = monde.ligne("Magasins").find((l) => l.code === code);
    assert.deepEqual([ligne.email, ligne.code], [email, code], "l'adresse qui reçoit les offres ne change pas");
    const { magasin } = await stockage.lireOffre(idOffre, code);
    for (const cle of ["magasin", "societe", "siret", "contact", "portable", "telephone", "email", "adresse", "codePostal", "ville"]) assert.equal(magasin[cle], coordonnees[cle], cle);
  });
  it("deux onglets en même temps : une seule synchronisation travaille", async () => {
    const monde = petite();
    const resultats = await Promise.all([magasins.synchroniser(true), magasins.synchroniser(true)]);
    assert.deepEqual(resultats.map((r) => r.ok).sort(), [false, true]);
    await monde.synchroniser();
    verifier(monde, 1200);
  });
});
