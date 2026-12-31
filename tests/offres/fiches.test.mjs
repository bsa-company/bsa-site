// Fiches techniques : contrôle du fichier, ajout au PDF joint, poids, adresse publique. Tout en mémoire, rien vers Google.
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { before, describe, it } from "node:test";
import { PDFDocument } from "@cantoo/pdf-lib";
import { ficheExemple, produit } from "./exemples.mjs";

process.env.OFFRES_STOCKAGE = "memoire";
process.env.OFFRES_BREVO = "memoire";
delete process.env.OFFRES_MEMOIRE_URL;
const { ajouterFiches, defautDeLaFiche, PDF_MAX } = await import("../../lib/offres/pdf/assemblage.ts");
const { pdfFiches } = await import("../../lib/offres/pdf/fiche.ts");
const { pieceJointe } = await import("../../lib/offres/expedition.ts");
const { empreinteOffre, mailCampagne } = await import("../../lib/offres/envoi/campagne.ts");
const { stockage } = await import("../../lib/offres/stockage.ts");
const { produitDe, saisieDe } = await import("../../lib/offres/schema-gestion.ts");
const { GET: ouvrir } = await import("../../app/api/offres/fiche-technique/[id]/route.ts");

const Mo = 1024 * 1024;
const tailles = async (octets) => (await PDFDocument.load(octets)).getPages().map((page) => Math.round(page.getWidth()));
/** Dessin exact de chaque page, décompressé. */
const dessins = async (octets) => {
  const doc = await PDFDocument.load(octets);
  return doc.getPages().map((page) => {
    page.node.normalize();
    const flux = page.node.Contents().asArray().map((ref) => Buffer.from(doc.context.lookup(ref).getContents()));
    return createHash("sha256").update(Buffer.concat(flux)).digest("hex");
  });
};

describe("fichier déposé", () => {
  it("vrai PDF accepté ; faux PDF, protégé, abîmé, trop lourd : refusés avec leur raison", async () => {
    assert.equal(await defautDeLaFiche(await ficheExemple()), null);
    assert.equal(await defautDeLaFiche(Buffer.from("<html>fiche.pdf</html>")), "pas_pdf");
    assert.equal(await defautDeLaFiche(Buffer.alloc(0)), "pas_pdf");
    assert.equal(await defautDeLaFiche(await ficheExemple({ proteger: true })), "illisible");
    assert.equal(await defautDeLaFiche(Buffer.from("%PDF-1.7\nplus rien")), "illisible");
    assert.equal(await defautDeLaFiche(await ficheExemple({ poids: 4.1 * Mo })), "trop_lourd");
    assert.equal(await defautDeLaFiche(await ficheExemple({ poids: 3.9 * Mo })), null);
  });
});

describe("PDF joint", () => {
  const trois = ["Un", "Deux", "Trois"].map((nom) => produit({ nom: `DEMO ${nom}` }));
  let base;
  before(async () => {
    base = await pdfFiches(trois, async () => null);
  });
  it("sans fiche : exactement le même fichier", async () => {
    const { octets, retirees, illisibles } = await ajouterFiches(base, [null, null, null]);
    assert.ok(octets.equals(base));
    assert.deepEqual([retirees, illisibles], [[], []]);
  });
  it("pages ajoutées juste après leur produit, sans être modifiées", async () => {
    const [deux, une] = [await ficheExemple({ pages: 2 }), await ficheExemple({ pages: 1, titre: "DEMO Autre" })];
    const { octets } = await ajouterFiches(base, [deux, null, une]);
    // Bon vierge, produit 1, sa fiche (portrait puis paysage), produit 2, produit 3, sa fiche.
    assert.deepEqual(await tailles(octets), [595, 595, 595, 842, 595, 595, 595]);
    const [tout, a, b, avant] = await Promise.all([octets, deux, une, base].map(dessins));
    assert.deepEqual([tout[2], tout[3], tout[6]], [a[0], a[1], b[0]]);
    assert.deepEqual([tout[0], tout[1], tout[4], tout[5]], avant);
  });
  it("trop lourd : la plus lourde est retirée d'abord, puis la suivante, jamais plus de 3,7 Mo", async () => {
    const fiches = await Promise.all([1.5, 2.6, 1.9].map((mo) => ficheExemple({ pages: 1, poids: mo * Mo })));
    const { octets, retirees } = await ajouterFiches(base, fiches);
    assert.deepEqual(retirees, [1]);
    assert.ok(octets.length <= PDF_MAX && octets.length > 3.4 * Mo, `${octets.length}`);
    assert.equal((await tailles(octets)).length, 1 + 3 + 2);
    const quatre = await Promise.all([3.6, 3.9, 0.1].map((mo) => ficheExemple({ pages: 1, poids: mo * Mo })));
    const suite = await ajouterFiches(base, quatre, 2 * Mo);
    assert.deepEqual(suite.retirees, [0, 1]);
    assert.ok(suite.octets.length <= 2 * Mo);
  });
  it("fiche illisible : le PDF sort sans elle, les autres restent", async () => {
    const { octets, illisibles, retirees } = await ajouterFiches(base, [Buffer.from("%PDF-1.7 abîmé"), await ficheExemple({ pages: 1 }), null]);
    assert.deepEqual([illisibles, retirees], [[0], []]);
    assert.equal((await tailles(octets)).length, 1 + 3 + 1);
  });
});

describe("circuit complet en mémoire", () => {
  const adresse = (id) => ouvrir(new Request("http://x/"), { params: Promise.resolve({ id }) });
  const deposer = async (options) => (await stockage.enregistrerFicheTechnique(await ficheExemple(options))).id;
  it("adresse publique : 404 tant que rien ne cite la fiche, puis PDF affiché dans le navigateur", async () => {
    const id = await deposer({ pages: 1 });
    const refus = await adresse(id);
    assert.equal(refus.status, 404);
    assert.match(refus.headers.get("cache-control"), /no-store/);
    for (const faux of ["../../etc", "x", "fichier_inconnu_1"]) assert.equal((await adresse(faux)).status, 404, faux);
    const { produits } = await stockage.lireGestion();
    const donnees = { ...produitDe(produits[0].id, { ...saisieDe({ ...produits[0], photo: "photo_de_test" }), ficheTechnique: id }), nouveau: false };
    assert.deepEqual(await stockage.enregistrerProduit(donnees), { ok: true });
    const reponse = await adresse(id);
    assert.equal(reponse.status, 200);
    assert.equal(reponse.headers.get("content-type"), "application/pdf");
    assert.match(reponse.headers.get("content-disposition"), /^inline/);
    assert.equal(reponse.headers.get("x-content-type-options"), "nosniff");
    assert.equal(Buffer.from(await reponse.arrayBuffer()).subarray(0, 5).toString(), "%PDF-");
  });
  it("pièce jointe : fiche ajoutée, produits trop lourds signalés ; fiche introuvable : PDF sans elle, pas gardé", async () => {
    const legere = await deposer({ pages: 1 });
    const lourdes = [await deposer({ pages: 1, poids: 3 * Mo }), await deposer({ pages: 1, poids: 2 * Mo })];
    const produits = [legere, ...lourdes].map((ficheTechnique, i) => produit({ nom: `DEMO ${i}`, ficheTechnique }));
    const { octets, retirees } = await pieceJointe({ produits });
    assert.deepEqual(retirees, [1]);
    assert.ok(octets.length <= PDF_MAX && octets.subarray(0, 5).toString() === "%PDF-");
    assert.deepEqual(await pieceJointe({ produits }), { octets, retirees });
    const gardes = globalThis.__offresCache.valeurs.size;
    const perdue = await pieceJointe({ produits: [produit({ ficheTechnique: "fiche_disparue_1" })] });
    assert.equal((await tailles(perdue.octets)).length, 2);
    assert.equal(globalThis.__offresCache.valeurs.size, gardes);
  });
  it("une autre fiche est une autre version de l'offre ; campagne : adresse officielle", () => {
    const offre = (ficheTechnique) => ({ id: "a".repeat(20), objet: "", introduction: "", produits: [produit({ ficheTechnique })] });
    const id = `fiche_${randomBytes(6).toString("hex")}`;
    assert.equal(new Set([null, "fiche_de_test_1", id].map((f) => empreinteOffre(offre(f)))).size, 3);
    assert.ok(mailCampagne(offre(id)).html.includes(`href="https://www.bsa-company.com/api/offres/fiche-technique/${id}"`));
    assert.ok(!mailCampagne(offre(null)).html.includes("fiche-technique"));
  });
});
