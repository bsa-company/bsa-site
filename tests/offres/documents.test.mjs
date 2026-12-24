// Accès, PDF et mails, sans navigateur. Lecture du texte des PDF : DOC_TOOLS=~/outils-doc/node_modules (pdfjs-dist), sinon ce contrôle est passé.
import assert from "node:assert/strict";
import { randomBytes, scryptSync } from "node:crypto";
import { createRequire } from "node:module";
import path from "node:path";
import { describe, it } from "node:test";
import { COMPLET, DEMESURE, DOUZE, HOSTILE, commande, lirePhoto, produit } from "./exemples.mjs";

const empreinte = (motDePasse) => {
  const sel = randomBytes(16);
  return `scrypt.16384.8.1.${sel.toString("base64url")}.${scryptSync(motDePasse, sel, 32).toString("base64url")}`;
};
process.env.OFFRES_GESTION_HASH = empreinte("mot de passe d'été");
process.env.OFFRES_SESSION_SECRET = randomBytes(32).toString("base64url");
process.env.OFFRES_STOCKAGE = "memoire";
const { cleDEssai, motDePasseJuste, sessionValide, valeurDeSession } = await import("../../lib/offres/acces.ts");
const { jetonDuBon, jetonValide } = await import("../../lib/offres/jetons.ts");
const { cleDesLiens } = await import("../../lib/offres/stockage.ts");
const { pdfFiches } = await import("../../lib/offres/pdf/fiche.ts");
const { pdfBon } = await import("../../lib/offres/pdf/bon.ts");
const { mailOffre, objetPropose } = await import("../../lib/offres/mails/offre.ts");
const { mailCommande } = await import("../../lib/offres/mails/commande.ts");
const net = (texte) => texte.replace(/\s+/g, " ");

describe("accès", () => {
  const maintenant = Date.UTC(2026, 11, 23);
  it("mot de passe : seul le bon passe, quelle que soit la forme des accents", async () => {
    assert.equal(await motDePasseJuste("mot de passe d'été"), true);
    assert.equal(await motDePasseJuste("mot de passe d'été".normalize("NFD")), true);
    for (const faux of ["", "mot de passe", "mot de passe d'été "]) assert.equal(await motDePasseJuste(faux), false);
  });
  it("session : 90 jours, puis expirée ; falsifiée ou vide, refusée", () => {
    const valeur = valeurDeSession(maintenant);
    const jours = (n) => maintenant + n * 86_400_000;
    assert.equal(sessionValide(valeur, jours(89)), true);
    assert.equal(sessionValide(valeur, jours(91)), false);
    const [fin, signature] = valeur.split(".");
    for (const faux of [undefined, "", "oui", `${Number(fin) + 1}.${signature}`, `${fin}.${"A".repeat(43)}`, `${fin}.`, `${valeur}x`]) assert.equal(sessionValide(faux, maintenant), false);
  });
  it("changer le mot de passe ou retirer une variable ferme les sessions", async () => {
    const valeur = valeurDeSession();
    const avant = process.env.OFFRES_GESTION_HASH;
    process.env.OFFRES_GESTION_HASH = empreinte("un autre");
    assert.equal(sessionValide(valeur), false);
    delete process.env.OFFRES_GESTION_HASH;
    assert.equal(sessionValide(valeurDeSession()), false);
    assert.equal(await motDePasseJuste(""), false);
    process.env.OFFRES_GESTION_HASH = avant;
    assert.equal(sessionValide(valeur), true);
  });
  it("le compteur d'essais ne contient pas l'adresse du visiteur", () => {
    const cle = cleDEssai(new Request("http://x", { headers: { "x-forwarded-for": "203.0.113.7" } }));
    assert.match(cle, /^[\w-]{43}$/);
  });
  it("bon de commande : le jeton d'un numéro n'ouvre pas les autres", () => {
    const jeton = jetonDuBon("CMD-2026-0001");
    assert.equal(jetonValide("CMD-2026-0001", jeton), true);
    for (const faux of [null, "", "x", jetonDuBon("CMD-2026-0002")]) assert.equal(jetonValide("CMD-2026-0001", faux), false);
  });
  it("OFFRES_STOCKAGE=memoire est refusé en production, sans repli sur le script", () => {
    const { NODE_ENV } = process.env;
    Object.assign(process.env, { NODE_ENV: "production", OFFRES_SCRIPT_URL: "http://localhost:9/exec", OFFRES_SCRIPT_SECRET: "x" });
    assert.throws(cleDesLiens, /OFFRES_STOCKAGE/);
    if (NODE_ENV === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = NODE_ENV;
    delete process.env.OFFRES_SCRIPT_URL;
    delete process.env.OFFRES_SCRIPT_SECRET;
    assert.ok(cleDesLiens());
  });
});

describe("PDF", async () => {
  const pdfjs = process.env.DOC_TOOLS && (await import(createRequire(path.join(process.env.DOC_TOOLS, "noop.js")).resolve("pdfjs-dist/legacy/build/pdf.mjs")));
  const lire = async (octets) => {
    const doc = await pdfjs.getDocument({ data: new Uint8Array(octets), verbosity: 0 }).promise;
    return Promise.all(Array.from({ length: doc.numPages }, async (_, i) => net((await (await doc.getPage(i + 1)).getTextContent()).items.map((t) => t.str).join(" "))));
  };
  const nombreDePages = (octets) => octets.toString("latin1").match(/\/Type \/Page\b/g).length;
  it("fiche : montants exacts, une page par produit", async (t) => {
    const octets = await pdfFiches([COMPLET, produit({ nom: "DEMO Minimal", tva: 55 })], lirePhoto);
    assert.equal(nombreDePages(octets), 2);
    if (!pdfjs) return t.diagnostic("texte non lu : DOC_TOOLS absent");
    const [complet, minimal] = await lire(octets);
    for (const attendu of ["3,49 € HT", "167,52 € HT", "670,08 € HT", "TVA 20 % en sus", "2,34 € HT"]) assert.ok(complet.includes(attendu), `${attendu} : ${complet}`);
    assert.ok(minimal.includes("TVA 5,5 % en sus") && !/undefined|null|NaN/.test(minimal));
  });
  it("12 produits avec photos : moins de 4 Mo ; textes démesurés ou hostiles : une page, aucune erreur", async () => {
    const douze = await pdfFiches(Array.from({ length: 12 }, (_, i) => ({ ...COMPLET, id: `p${i}` })), lirePhoto);
    assert.equal(nombreDePages(douze), 12);
    assert.ok(douze.length < 4 * 1024 * 1024, `${douze.length} octets`);
    assert.equal(nombreDePages(await pdfFiches([DEMESURE, HOSTILE], lirePhoto)), 2);
  });
  it("bon : montants, mention selon le type, 12 lignes", async (t) => {
    const enLigne = await pdfBon(commande([{}]));
    const aSigner = await pdfBon(commande(DOUZE, { type: "Bon à signer", statut: "En attente de signature" }));
    assert.ok(nombreDePages(aSigner) >= 2);
    if (!pdfjs) return t.diagnostic("texte non lu : DOC_TOOLS absent");
    const [a, b] = [(await lire(enLigne)).join(" "), (await lire(aSigner)).join(" ")];
    assert.ok(a.includes("167,52 €") && a.includes("670,08 €") && a.includes("804,10 €") && /Validé en ligne/.test(a) && !/Cachet/.test(a), a);
    assert.ok(/Cachet et signature/.test(b) && !/Validé en ligne/.test(b));
    for (let i = 1; i <= 12; i++) assert.ok(b.includes(String(i)));
  });
});

describe("mails", () => {
  const offre = (produits, plus = {}) => mailOffre({ produits, objet: "", introduction: "", lien: "https://x.example/offres?o=a&m=b", photo: () => "cid:photo", logo: "cid:logo", ...plus });
  it("offre : montants, texte brut, moins de 90 Ko pour 12 produits", () => {
    const { html, texte, objet } = offre([COMPLET]);
    for (const corps of [html, texte]) for (const attendu of ["167,52", "670,08", "3,49"]) assert.ok(corps.includes(attendu), attendu);
    assert.equal(objet, objetPropose([COMPLET]));
    assert.ok(html.includes("o=a&#38;m=b") && texte.includes("o=a&m=b"));
    assert.ok(Buffer.byteLength(offre(Array(12).fill(DEMESURE)).html) < 90 * 1024);
  });
  it("saisies hostiles : échappées partout, objet sur une ligne", () => {
    const { html, objet } = offre([HOSTILE], { objet: "Objet\r\nBcc: x@x.example <b>", introduction: '<script>x</script>\n"><img src=x>' });
    assert.ok(!/<script|<img src=x|<b>gras/.test(html));
    assert.ok(!/[\r\n]/.test(objet));
    const coordonnees = { ...commande([{}]).coordonnees, magasin: "<script>x</script>\r\nBcc: x", observations: "<img src=x onerror=1>\n=1+1" };
    for (const nature of ["reception", "alerte", "confirmation"]) {
      const mail = mailCommande(commande([{ nom: HOSTILE.nom }], { coordonnees, magasin: coordonnees.magasin }), nature);
      assert.ok(!/<script|<img src=x/.test(mail.html) && !/[\r\n]/.test(mail.objet), nature);
    }
  });
  it("commande : mêmes montants que la page, jamais « ferme » pour un bon à signer", () => {
    const ferme = mailCommande(commande([{}]), "reception");
    assert.ok(ferme.html.includes("670,08") && ferme.texte.includes("804,10"));
    const bon = mailCommande(commande([{}], { type: "Bon à signer", statut: "En attente de signature" }), "reception");
    assert.ok(/sign/i.test(bon.texte) && !/commande est enregistrée/.test(bon.texte));
  });
});
