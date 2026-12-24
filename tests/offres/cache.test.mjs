// Cache des lectures du Google Sheet : dernière version connue, écritures, séparation des magasins, chiffrement.
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

process.env.OFFRES_STOCKAGE = "memoire";
delete process.env.OFFRES_MEMOIRE_URL;
delete process.env.VERCEL;
const { corriger, dejaLu, fichierGarde, lireAvecCache, oublier, poser } = await import("../../lib/offres/cache.ts");
const { valeurs, etiquettes } = globalThis.__offresCache;
const tour = (ms = 5) => new Promise((suite) => setTimeout(suite, ms));
/** Fait vieillir l'horloge le temps d'un essai. */
async function plusTard(ms, travail) {
  const vraie = Date.now;
  Date.now = () => vraie() + ms;
  try {
    return await travail();
  } finally {
    Date.now = vraie;
  }
}

describe("cache", () => {
  beforeEach(() => {
    valeurs.clear();
    etiquettes.clear();
  });

  it("rend la version connue sans relire, puis la relit en arrière-plan", async () => {
    let lectures = 0;
    const lire = async () => ({ n: ++lectures });
    assert.deepEqual(await lireAvecCache("a", lire), { valeur: { n: 1 }, perime: false });
    assert.deepEqual(await lireAvecCache("a", lire), { valeur: { n: 1 }, perime: false });
    await plusTard(11_000, async () => {
      assert.deepEqual(await lireAvecCache("a", lire), { valeur: { n: 1 }, perime: true });
      await tour();
      assert.deepEqual(await lireAvecCache("a", lire), { valeur: { n: 2 }, perime: false });
    });
    assert.equal(lectures, 2);
  });

  it("demandes simultanées : une seule lecture du Sheet", async () => {
    let lectures = 0;
    const lire = async () => (lectures++, await tour(20), "v");
    await Promise.all(Array.from({ length: 8 }, () => lireAvecCache("b", lire)));
    assert.equal(lectures, 1);
  });

  it("une écriture faite pendant une lecture l'emporte sur elle", async () => {
    let finir;
    const lente = lireAvecCache("c", () => new Promise((suite) => (finir = suite)));
    await tour(20);
    await poser("c", "écrit");
    finir("ancien");
    await lente;
    await tour();
    assert.equal((await lireAvecCache("c", async () => "relu")).valeur, "écrit");
  });

  it("corriger : visible tout de suite, et relu à la demande suivante ; plusieurs corrections se suivent", async () => {
    await lireAvecCache("d", async () => [1]);
    await Promise.all([2, 3, 4].map((n) => corriger("d", (liste) => [...liste, n])));
    assert.deepEqual(await lireAvecCache("d", async () => [1, 2, 3, 4]), { valeur: [1, 2, 3, 4], perime: true });
  });

  it("oublier, inconnu, panne de lecture : jamais une vieille valeur gardée à tort", async () => {
    await poser("e", "x");
    await oublier("e");
    assert.equal(await dejaLu("e", 60_000), null);
    assert.equal((await lireAvecCache("e", async () => null)).valeur, null);
    assert.equal((await lireAvecCache("e", async () => "arrivé")).valeur, "arrivé");
    await assert.rejects(lireAvecCache("f", async () => Promise.reject(new Error("panne"))));
    assert.equal((await lireAvecCache("f", async () => "ok")).valeur, "ok");
  });

  it("valeurs chiffrées, et illisibles sous le nom d'un autre magasin", async () => {
    await poser("magasin:A", { ville: "DEMO-VILLE-A" });
    await poser("magasin:B", { ville: "DEMO-VILLE-B" });
    const [cleA, cleB] = ["A", "B"].map((m) => [...valeurs.keys()].find((k) => k.endsWith(`magasin:${m}`) && !k.startsWith("etiquette")));
    assert.ok(![...valeurs.values()].some((v) => v.includes("DEMO") || Buffer.from(v, "base64").toString("latin1").includes("DEMO")));
    valeurs.set(cleB, valeurs.get(cleA));
    assert.equal((await lireAvecCache("magasin:B", async () => ({ ville: "relue" }))).valeur.ville, "relue");
  });

  it("fichier : gros contenu découpé et rendu identique ; un fichier incomplet n'est pas gardé", async () => {
    const gros = Buffer.alloc(3_000_000, 7);
    let fabriques = 0;
    const fabriquer = (garder) => async () => (fabriques++, { octets: gros, garder });
    await fichierGarde("pdf:1", fabriquer(true));
    assert.ok(gros.equals(await fichierGarde("pdf:1", fabriquer(true))));
    assert.equal(fabriques, 1);
    await fichierGarde("pdf:2", fabriquer(false));
    await fichierGarde("pdf:2", fabriquer(false));
    assert.equal(fabriques, 3);
    assert.ok([...valeurs.values()].every((v) => v.length < 2_000_000));
  });
});
