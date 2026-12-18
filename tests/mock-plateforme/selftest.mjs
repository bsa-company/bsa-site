// Auto-test de la fausse plateforme (tests/mock-plateforme/server.mjs) : lance le serveur sur un port de test avec un
// secret aléatoire, envoie des requêtes signées par lib/bsa/signature.ts et contrôle chaque réponse.
//
//   node --experimental-strip-types tests/mock-plateforme/selftest.mjs
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import http from "node:http";
import { fileURLToPath } from "node:url";
import { SiteCatalogue, SiteObject, SiteRevalidate } from "../../lib/bsa/contract.ts";
import { hashBody, isSignatureValid, signedHeaders } from "../../lib/bsa/signature.ts";

const SERVEUR = fileURLToPath(new URL("./server.mjs", import.meta.url));
const SECRET = randomBytes(32).toString("hex");
const PORT = 4091;
const PORT_CHIFFRES = 4092;
const PORT_SITE = 4093;
const BASE = `http://localhost:${PORT}`;

let reussis = 0;
const echecs = [];
function verifier(condition, libelle) {
  if (condition) reussis += 1;
  else echecs.push(libelle);
  console.log(`${condition ? "ok " : "ÉCHEC"}  ${libelle}`);
}

/* ---------- faux site : reçoit l'appel signé de /api/revalidate ---------- */
const appelsSite = [];
const site = http.createServer((req, res) => {
  const morceaux = [];
  req.on("data", (m) => morceaux.push(m));
  req.on("end", () => {
    const corps = Buffer.concat(morceaux);
    const bodyHash = hashBody(corps);
    const valide =
      bodyHash === req.headers["x-bsa-body"] &&
      isSignatureValid({
        secret: SECRET,
        method: "POST",
        path: req.url,
        timestamp: req.headers["x-bsa-timestamp"],
        signature: req.headers["x-bsa-signature"],
        bodyHash,
      });
    let contenu = null;
    try {
      contenu = JSON.parse(corps.toString("utf8"));
    } catch {
      contenu = null;
    }
    appelsSite.push({ valide, contenu, path: req.url });
    if (!valide) return res.writeHead(401).end();
    if (!SiteRevalidate.safeParse(contenu).success) return res.writeHead(400).end();
    res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ ok: true }));
  });
});
await new Promise((resolve) => site.listen(PORT_SITE, resolve));

/* ---------- lancement des serveurs ---------- */
function lancer(port, env = {}) {
  const enfant = spawn(process.execPath, ["--experimental-strip-types", "--no-warnings", SERVEUR], {
    env: { ...process.env, BSA_SITE_SECRET: SECRET, MOCK_PORT: String(port), ...env },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let sortie = "";
  enfant.stdout.on("data", (d) => (sortie += d));
  enfant.stderr.on("data", (d) => (sortie += d));
  return new Promise((resolve, reject) => {
    const debut = Date.now();
    const sonder = async () => {
      try {
        const r = await fetch(`http://localhost:${port}/health`);
        if (r.ok) return resolve(enfant);
      } catch {
        // pas encore prêt
      }
      if (Date.now() - debut > 30_000) return reject(new Error(`serveur ${port} non prêt :\n${sortie}`));
      setTimeout(sonder, 200);
    };
    sonder();
  });
}

const serveur = await lancer(PORT, { SITE_REVALIDATE_URL: `http://localhost:${PORT_SITE}/api/revalidate` });

/* ---------- outils ---------- */
async function appel(method, path, { body, contentType, secret = SECRET, now, visitorIp, signer = true, base = BASE, headers = {} } = {}) {
  const octets = body === undefined ? Buffer.alloc(0) : Buffer.isBuffer(body) ? body : Buffer.from(body);
  const h = { ...headers };
  if (signer) Object.assign(h, signedHeaders(secret, method, path, octets, now));
  if (method === "POST") h["content-type"] = contentType ?? "application/json";
  if (visitorIp) h["x-bsa-visitor-ip"] = visitorIp;
  const debut = Date.now();
  const r = await fetch(`${base}${path}`, { method, headers: h, body: method === "POST" ? new Uint8Array(octets) : undefined });
  const texte = await r.text();
  let json = null;
  try {
    json = texte ? JSON.parse(texte) : null;
  } catch {
    json = null;
  }
  return { status: r.status, json, headers: r.headers, duree: Date.now() - debut };
}
const controle = (path, corps) =>
  fetch(`${BASE}${path}`, { method: "POST", body: JSON.stringify(corps ?? {}) }).then((r) => r.json());
const journal = () => fetch(`${BASE}/__mock/journal`).then((r) => r.json()).then((j) => j.data);

const demande = (extra = {}) => ({
  id: randomUUID(),
  type: "devis",
  sentAt: new Date().toISOString(),
  lang: "fr",
  person: { name: "Essai Recette", role: "Achats", email: "essai@bsa-company.com", phone: "07 44 79 32 41" },
  company: { name: "BSA Essai", website: "www.bsa-company.com", headcount: "1000-5000" },
  need: { message: "Demande d'essai de la fausse plateforme.", items: [{ ref: "BSA-G-001", qty: 200 }], poles: ["logo"] },
  origin: { page: "/entreprises", landing: "/entreprises/kits-d-accueil", utm: { source: "test", campaign: "recette" } },
  logoKey: null,
  privacyNotice: "2026-12-18",
  ...extra,
});
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), randomBytes(2048)]);
const DOCX = Buffer.concat([Buffer.from("PK\u0003\u0004", "latin1"), randomBytes(2048)]);

try {
  /* Santé et signature */
  const sante = await fetch(`${BASE}/health`).then((r) => r.json());
  verifier(sante.ok === true, "GET /health (non signé) → {ok:true}");

  let r = await appel("GET", "/site/v1/catalogue", { signer: false });
  verifier(r.status === 401 && r.json?.error === "Signature refusée.", "catalogue sans signature → 401 « Signature refusée. »");
  r = await appel("GET", "/site/v1/catalogue", { now: Date.now() - 6 * 60_000 });
  verifier(r.status === 401, "signature datée de 6 minutes → 401");
  r = await appel("GET", "/site/v1/catalogue", { secret: "f".repeat(64) });
  verifier(r.status === 401, "mauvais secret → 401");
  {
    // Signature valide pour un autre corps : l'empreinte ne correspond pas aux octets reçus.
    const h = signedHeaders(SECRET, "POST", "/site/v1/logos", PNG);
    const reponse = await fetch(`${BASE}/site/v1/logos`, {
      method: "POST",
      headers: { ...h, "content-type": "application/octet-stream" },
      body: new Uint8Array(Buffer.concat([PNG, Buffer.from("x")])),
    });
    verifier(reponse.status === 401, "corps modifié après signature → 401");
  }
  r = await appel("GET", "/site/v1/catalogue?x=1", { signer: false, headers: signedHeaders(SECRET, "GET", "/site/v1/catalogue", "") });
  verifier(r.status === 401 || r.status === 404, "chemin signé sans la chaîne de requête → refusé");

  /* Logos */
  r = await appel("POST", "/site/v1/logos", { body: PNG, contentType: "application/octet-stream", visitorIp: "203.0.113.7" });
  const cleLogo = r.json?.data?.key;
  verifier(r.status === 201 && /^[0-9a-f]{40}\.png$/.test(cleLogo ?? ""), `logo PNG → 201 clé ${cleLogo}`);
  r = await appel("POST", "/site/v1/logos", { body: DOCX, contentType: "application/octet-stream" });
  verifier(
    r.status === 415 && r.json?.error === "Envoyez un PNG, un JPEG, un SVG, un PDF ou un EPS.",
    "fichier .docx → 415 « Envoyez un PNG, un JPEG, un SVG, un PDF ou un EPS. »",
  );
  r = await appel("POST", "/site/v1/logos", {
    body: Buffer.from('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"/>'),
    contentType: "application/octet-stream",
  });
  verifier(r.status === 201 && r.json.data.key.endsWith(".svg"), "logo SVG → clé .svg");
  r = await appel("POST", "/site/v1/logos", { body: Buffer.from("%PDF-1.7\n%…"), contentType: "application/octet-stream" });
  verifier(r.status === 201 && r.json.data.key.endsWith(".pdf"), "logo PDF → clé .pdf");
  r = await appel("POST", "/site/v1/logos", { body: Buffer.from("%!PS-Adobe-3.0 EPSF-3.0\n"), contentType: "application/octet-stream" });
  verifier(r.status === 201 && r.json.data.key.endsWith(".eps"), "logo EPS → clé .eps");
  r = await appel("POST", "/site/v1/logos", {
    body: Buffer.concat([PNG, Buffer.alloc(10 * 1024 * 1024)]),
    contentType: "application/octet-stream",
  });
  verifier(r.status === 413 && r.json?.error === "Le fichier dépasse 10 Mo.", "logo de plus de 10 Mo → 413 « Le fichier dépasse 10 Mo. »");

  /* Demandes */
  const premiere = demande({ logoKey: cleLogo });
  r = await appel("POST", "/site/v1/demandes", { body: JSON.stringify(premiere), visitorIp: "203.0.113.7" });
  verifier(
    r.status === 202 && r.json?.data?.id === premiere.id && r.json.data.status === "recu",
    "demande valide avec logo → 202 {id, status: recu}",
  );
  r = await appel("POST", "/site/v1/demandes", { body: JSON.stringify({ ...premiere, sentAt: new Date().toISOString() }) });
  verifier(r.status === 202, "même id, même e-mail, même type → 202");
  let etat = await journal();
  verifier(etat.demandes.filter((d) => d.id === premiere.id).length === 1, "même id envoyé deux fois → une seule demande");
  verifier(
    etat.journal.some((e) => e.path === "/site/v1/demandes" && e.visitorIp === "203.0.113.7"),
    "en-tête x-bsa-visitor-ip noté dans le journal",
  );
  r = await appel("POST", "/site/v1/demandes", {
    body: JSON.stringify({ ...premiere, person: { ...premiere.person, email: "autre@bsa-company.com" } }),
  });
  verifier(r.status === 409 && r.json?.error === "Cet identifiant a déjà servi pour une autre demande.", "même id, autre e-mail → 409");
  r = await appel("POST", "/site/v1/demandes", { body: JSON.stringify({ ...premiere, type: "question" }) });
  verifier(r.status === 409, "même id, autre type → 409");

  r = await appel("POST", "/site/v1/demandes", {
    body: JSON.stringify(demande({ person: { email: "essai@bsa-company.com" }, company: {} })),
  });
  const champs = (r.json?.errors ?? []).map((e) => e.field);
  verifier(
    r.status === 400 &&
      r.json.error === "Des champs sont à corriger." &&
      champs.includes("company.name") &&
      champs.includes("person.name"),
    `devis sans nom ni société → 400 + errors ${JSON.stringify(champs)}`,
  );
  r = await appel("POST", "/site/v1/demandes", {
    body: JSON.stringify(demande({ type: "catalogue", company: { name: "BSA Essai" } })),
  });
  verifier(
    r.status === 400 && r.json.errors.some((e) => e.field === "company.website"),
    "catalogue sans site ni logo → erreur sur company.website",
  );
  r = await appel("POST", "/site/v1/demandes", { body: JSON.stringify(demande({ logoKey: `${"a".repeat(40)}.png` })) });
  verifier(r.status === 400 && r.json.errors.some((e) => e.field === "logoKey"), "logoKey inconnue → erreur sur logoKey");
  r = await appel("POST", "/site/v1/demandes", { body: "pas du JSON" });
  verifier(r.status === 400 && r.json?.error === "Contenu illisible.", "corps non JSON → 400 « Contenu illisible. »");
  r = await appel("POST", "/site/v1/demandes", {
    body: JSON.stringify(demande({ need: { message: "x".repeat(70_000) } })),
  });
  verifier(r.status === 413 && r.json?.error === "Le contenu est trop long.", "demande de plus de 64 Ko → 413 « Le contenu est trop long. »");

  // Limite par adresse : 12 demandes par 24 h (la première est déjà comptée).
  const adresse = "limite@bsa-company.com";
  let statuts = [];
  for (let i = 0; i < 13; i += 1) {
    const reponse = await appel("POST", "/site/v1/demandes", {
      body: JSON.stringify(demande({ person: { name: "Essai", email: adresse } })),
    });
    statuts.push(reponse.status);
    if (i === 12) r = reponse;
  }
  verifier(
    statuts.slice(0, 12).every((s) => s === 202) &&
      r.status === 429 &&
      r.json.error === "Trop de demandes pour cette adresse aujourd'hui. Appelez-nous directement.",
    "13e demande de la même adresse en 24 h → 429 (phrase « adresse »)",
  );

  /* Catalogue */
  r = await appel("GET", "/site/v1/catalogue");
  const etag = r.headers.get("etag");
  const cat = SiteCatalogue.safeParse(r.json?.data);
  verifier(r.status === 200 && r.json?.ok === true && cat.success, "catalogue signé → 200, validé par SiteCatalogue");
  const objets = cat.data.objects;
  const avecPhoto = objets.filter((o) => o.photo);
  const types = avecPhoto.map((o) => (o.printZone.cylinder ? "cylinder" : o.printZone.quad ? "quad" : "rectangle"));
  verifier(
    cat.data.families.map((f) => f.slug).join(",") === "au-quotidien,sacs-et-textile" && avecPhoto.length === 8 && objets.length === 9,
    "2 familles dans l'ordre, 8 objets avec photo + 1 sans photo",
  );
  verifier(
    types.filter((t) => t === "cylinder").length === 2 && types.filter((t) => t === "quad").length === 2 && types.filter((t) => t === "rectangle").length === 4,
    `printZone : 2 cylinder, 2 quad, 4 rectangle (${types.join(", ")})`,
  );
  verifier(
    objets.every((o) => o.moq === null && o.leadTimeDays === null && o.priceFrom === null),
    "par défaut : moq, leadTimeDays, priceFrom null partout",
  );
  verifier(objets.some((o) => o.nameEn === null) && objets.some((o) => o.nameEn !== null), "nameEn null pour certains objets, rempli pour d'autres");
  verifier(objets.some((o) => o.material === null && o.format === null), "un objet sans matière ni format");
  verifier(
    objets.every((o) => !o.photo || (o.printZone.center[0] > 0 && o.printZone.center[0] < o.photo.width && o.printZone.center[1] < o.photo.height)),
    "centres des zones dans la photo hd",
  );
  verifier(
    r.json.data.objects.every((o) => Object.keys(o).sort().join(",") === Object.keys(SiteObject.shape).sort().join(",")),
    "aucun champ hors contrat dans un objet (ni fournisseur, ni coût, ni note)",
  );
  verifier(Boolean(etag), `en-tête ETag ${etag}`);
  r = await appel("GET", "/site/v1/catalogue", { headers: { "if-none-match": etag } });
  verifier(r.status === 304, "If-None-Match identique → 304");

  /* Photos */
  const photo = avecPhoto[0].photo;
  const p = await fetch(photo.w480);
  const octetsPhoto = Buffer.from(await p.arrayBuffer());
  verifier(
    p.status === 200 && p.headers.get("access-control-allow-origin") === "*" && p.headers.get("content-type") === "image/webp" && octetsPhoto.length > 1000,
    "photo w480 servie avec Access-Control-Allow-Origin: * et image/webp",
  );
  verifier(/^http:\/\/localhost:\d+\/m\/[0-9a-f]{40}\.webp$/.test(photo.hd), "adresses absolues /m/<sha1>.webp");

  /* Modes forcés */
  await controle("/__mock/prochaine", { route: "/site/v1/demandes", status: 429, motif: "visiteur" });
  r = await appel("POST", "/site/v1/demandes", { body: JSON.stringify(demande()) });
  verifier(
    r.status === 429 && r.json.error === "Trop de demandes en peu de temps. Réessayez dans quelques minutes.",
    "forcé 429 (visiteur) → phrase du contrat",
  );
  r = await appel("POST", "/site/v1/demandes", { body: JSON.stringify(demande()) });
  verifier(r.status === 202, "après le 429 forcé : réponse normale");
  await controle("/__mock/prochaine", { route: "/site/v1/demandes", status: 429, motif: "site" });
  r = await appel("POST", "/site/v1/demandes", { body: JSON.stringify(demande()) });
  verifier(r.status === 429 && r.json.error === "Trop de demandes en ce moment. Réessayez dans une minute.", "forcé 429 (site) → phrase du contrat");

  await controle("/__mock/prochaine", { route: "/site/v1/demandes", status: 500, fois: 2 });
  const a = await appel("POST", "/site/v1/demandes", { body: JSON.stringify(demande()) });
  const b = await appel("POST", "/site/v1/demandes", { body: JSON.stringify(demande()) });
  const c = await appel("POST", "/site/v1/demandes", { body: JSON.stringify(demande()) });
  verifier(a.status === 500 && b.status === 500 && c.status === 202, "forcé 500 deux fois → 500, 500, puis 202");
  await controle("/__mock/prochaine", { route: "/site/v1/catalogue", status: 503 });
  r = await appel("GET", "/site/v1/catalogue");
  verifier(r.status === 503 && r.json.ok === false, "forcé 503 sur le catalogue");
  for (const [status, attendu] of [
    [409, "Cet identifiant a déjà servi pour une autre demande."],
    [413, "Le fichier dépasse 10 Mo."],
    [415, "Envoyez un PNG, un JPEG, un SVG, un PDF ou un EPS."],
  ]) {
    await controle("/__mock/prochaine", { route: "/site/v1/logos", status });
    r = await appel("POST", "/site/v1/logos", { body: PNG, contentType: "application/octet-stream" });
    verifier(r.status === status && r.json.error === attendu, `forcé ${status} sur les logos → « ${attendu} »`);
  }
  await controle("/__mock/prochaine", { route: "/site/v1/demandes", status: 400 });
  r = await appel("POST", "/site/v1/demandes", { body: JSON.stringify(demande()) });
  verifier(r.status === 400 && Array.isArray(r.json.errors) && r.json.errors[0].field === "person.email", "forcé 400 → errors[] (person.email)");

  await controle("/__mock/prochaine", { route: "/site/v1/demandes", attente: 1500 });
  r = await appel("POST", "/site/v1/demandes", { body: JSON.stringify(demande()) });
  verifier(r.status === 202 && r.duree >= 1400, `forcé attente 1,5 s → 202 après ${r.duree} ms`);

  await controle("/__mock/prochaine", { route: "/site/v1/demandes", coupure: true });
  let coupe = false;
  try {
    await appel("POST", "/site/v1/demandes", { body: JSON.stringify(demande()) });
  } catch {
    coupe = true;
  }
  verifier(coupe, "forcé coupure → connexion fermée sans réponse");

  await controle("/__mock/arret", { secondes: 1 });
  const pendant = await fetch(`${BASE}/health`);
  r = await appel("GET", "/site/v1/catalogue");
  verifier(pendant.status === 503 && r.status === 503, "plateforme arrêtée → 503 partout");
  await new Promise((resolve) => setTimeout(resolve, 1100));
  r = await appel("GET", "/site/v1/catalogue");
  verifier(r.status === 200, "après l'arrêt : catalogue de nouveau servi");
  await controle("/__mock/arret", { secondes: 1, coupure: true });
  coupe = false;
  try {
    await fetch(`${BASE}/health`);
  } catch {
    coupe = true;
  }
  verifier(coupe, "arrêt avec coupure → connexion fermée");
  await new Promise((resolve) => setTimeout(resolve, 1100));

  /* Modification du catalogue + appel signé du site */
  let modif = await controle("/__mock/catalogue", { retirer: "BSA-G-003" });
  r = await appel("GET", "/site/v1/catalogue", { headers: { "if-none-match": etag } });
  verifier(
    r.status === 200 && r.json.data.objects.length === 8 && !r.json.data.objects.some((o) => o.ref === "BSA-G-003") && r.headers.get("etag") !== etag,
    "retirer BSA-G-003 → catalogue sans lui, nouvel ETag",
  );
  verifier(
    modif.data.revalidate?.status === 200 && appelsSite.at(-1)?.valide && appelsSite.at(-1).contenu.refs[0] === "BSA-G-003" &&
      appelsSite.at(-1).contenu.families[0] === "au-quotidien" && appelsSite.at(-1).path === "/api/revalidate",
    "appel signé de SITE_REVALIDATE_URL reçu et valide ({refs, families}), réponse du site 200",
  );
  modif = await controle("/__mock/catalogue", { renommer: { ref: "BSA-G-001", name: "Mug blanc (renommé)" } });
  r = await appel("GET", "/site/v1/catalogue");
  verifier(r.json.data.objects.find((o) => o.ref === "BSA-G-001").name === "Mug blanc (renommé)", "renommer un objet");
  modif = await controle("/__mock/catalogue", { remettre: true });
  r = await appel("GET", "/site/v1/catalogue");
  verifier(
    r.json.data.objects.length === 9 && r.json.data.objects.find((o) => o.ref === "BSA-G-001").name === "Mug blanc",
    "remettre → catalogue d'origine",
  );

  /* Journal et remise à zéro */
  etat = await journal();
  verifier(
    etat.logos.some((l) => l.key === cleLogo && l.type === "png" && l.size === PNG.length) &&
      etat.journal.some((e) => e.signature === "absente") &&
      etat.journal.some((e) => e.signature === "refusee"),
    "journal : logos (clé, type, taille), signatures absentes et refusées",
  );
  await controle("/__mock/reset");
  etat = await journal();
  verifier(etat.journal.length === 0 && etat.demandes.length === 0 && etat.logos.length === 0, "POST /__mock/reset vide le journal");

  /* MOCK_CHIFFRES=1 : valeurs fictives sur deux objets */
  const serveurChiffres = await lancer(PORT_CHIFFRES, { MOCK_CHIFFRES: "1" });
  try {
    r = await appel("GET", "/site/v1/catalogue", { base: `http://localhost:${PORT_CHIFFRES}` });
    const chiffres = r.json.data.objects.filter((o) => o.priceFrom || o.moq || o.leadTimeDays);
    verifier(
      SiteCatalogue.safeParse(r.json.data).success && chiffres.length === 2 && chiffres.every((o) => o.priceFrom && o.moq && o.leadTimeDays),
      `MOCK_CHIFFRES=1 → 2 objets avec prix, minimum et délai fictifs (${chiffres.map((o) => o.ref).join(", ")})`,
    );
  } finally {
    serveurChiffres.kill();
  }

  /* Secret absent : arrêt avec un message clair */
  const sansSecret = spawn(process.execPath, ["--experimental-strip-types", "--no-warnings", SERVEUR], {
    env: { ...process.env, BSA_SITE_SECRET: "", MOCK_PORT: "4094" },
  });
  let message = "";
  sansSecret.stderr.on("data", (d) => (message += d));
  const code = await new Promise((resolve) => sansSecret.on("exit", resolve));
  verifier(code !== 0 && message.includes("BSA_SITE_SECRET"), "sans BSA_SITE_SECRET → arrêt avec un message clair");
} catch (erreur) {
  echecs.push(`exception : ${erreur.stack}`);
  console.error(erreur);
} finally {
  serveur.kill();
  site.close();
}

console.log(`\n${reussis} contrôles réussis, ${echecs.length} échec(s).`);
if (echecs.length) {
  console.log(echecs.map((e) => `- ${e}`).join("\n"));
  process.exit(1);
}
