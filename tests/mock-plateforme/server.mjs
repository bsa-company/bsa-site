// Fausse plateforme BSA (session 12) : tests du lot 2 sans la vraie plateforme. JAMAIS déployée.
// Respecte le contrat de l'annexe : lib/bsa/contract.ts et lib/bsa/signature.ts sont importés tels quels.
//
//   BSA_SITE_SECRET=<64 hex> node --experimental-strip-types tests/mock-plateforme/server.mjs
//
// Variables : BSA_SITE_SECRET (obligatoire, 64 caractères hexadécimaux, de test) ; MOCK_PORT (défaut 4010) ;
// MOCK_PUBLIC_URL (adresse des photos, défaut http://localhost:<port>) ; MOCK_CHIFFRES=1 (prix et délais FICTIFS sur
// deux objets) ; SITE_REVALIDATE_URL (adresse /api/revalidate du site, appelée après POST /__mock/catalogue).
// Routes de contrôle (non signées) : voir README.md.
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import http from "node:http";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { SiteCatalogue, SiteRequest } from "../../lib/bsa/contract.ts";
import { hashBody, isSignatureValid, signedHeaders } from "../../lib/bsa/signature.ts";
import { CHIFFRES_FICTIFS, FAMILLES, OBJETS } from "./catalogue.mjs";

const SECRET = process.env.BSA_SITE_SECRET ?? "";
if (!/^[0-9a-f]{64}$/i.test(SECRET)) {
  console.error(
    "Fausse plateforme : BSA_SITE_SECRET manquant ou invalide (64 caractères hexadécimaux attendus).\n" +
      "Exemple : BSA_SITE_SECRET=$(openssl rand -hex 32) node --experimental-strip-types tests/mock-plateforme/server.mjs",
  );
  process.exit(1);
}
const PORT = Number(process.env.MOCK_PORT ?? 4010);
const PUBLIC_URL = (process.env.MOCK_PUBLIC_URL ?? `http://localhost:${PORT}`).replace(/\/$/, "");
const CHIFFRES = process.env.MOCK_CHIFFRES === "1";
const REVALIDATE_URL = process.env.SITE_REVALIDATE_URL ?? "";

const LOGO_MAX = 10 * 1024 * 1024;
const DEMANDE_MAX = 64 * 1024;
const PAR_ADRESSE_24H = 12;

const MESSAGES = {
  400: "Des champs sont à corriger.",
  illisible: "Contenu illisible.",
  401: "Signature refusée.",
  409: "Cet identifiant a déjà servi pour une autre demande.",
  logoTropLourd: "Le fichier dépasse 10 Mo.",
  contenuTropLong: "Le contenu est trop long.",
  415: "Envoyez un PNG, un JPEG, un SVG, un PDF ou un EPS.",
  429: {
    adresse: "Trop de demandes pour cette adresse aujourd'hui. Appelez-nous directement.",
    site: "Trop de demandes en ce moment. Réessayez dans une minute.",
    visiteur: "Trop de demandes en peu de temps. Réessayez dans quelques minutes.",
  },
  serveur: "Erreur du serveur.",
  arret: "Service indisponible.",
};

/* ---------- photos : 4 tailles par photo, nom = sha1 du contenu ---------- */
const photos = new Map(); // nom de fichier → octets
const sha1 = (buffer) => createHash("sha1").update(buffer).digest("hex");

async function preparerPhoto(nom) {
  const chemin = fileURLToPath(new URL(`../../public/images/configurateur/${nom}.webp`, import.meta.url));
  const hd = await readFile(chemin);
  const { width, height } = await sharp(hd).metadata();
  const variantes = { hd };
  for (const largeur of [900, 480, 160]) {
    variantes[`w${largeur}`] = await sharp(hd).resize({ width: largeur }).webp({ quality: 82 }).toBuffer();
  }
  const adresses = {};
  for (const [cle, octets] of Object.entries(variantes)) {
    const fichier = `${sha1(octets)}.webp`;
    photos.set(fichier, octets);
    adresses[cle] = `${PUBLIC_URL}/m/${fichier}`;
  }
  return { width, height, ...adresses };
}

/* ---------- catalogue ---------- */
const DEPART = Date.now();
const photosObjets = new Map(); // ref → photo du contrat
const retires = new Set();
const renommes = new Map();
let catalogue;
let etag;
let version = 0;

function construireCatalogue() {
  version += 1;
  const maintenant = new Date();
  const objets = OBJETS.filter((objet) => !retires.has(objet.ref)).map((objet, index) => {
    const photo = objet.photo ? photosObjets.get(objet.ref) : null;
    const chiffres = CHIFFRES ? CHIFFRES_FICTIFS[objet.ref] : undefined;
    return {
      ref: objet.ref,
      slug: objet.slug,
      family: objet.family,
      name: renommes.get(objet.ref) ?? objet.name,
      nameEn: objet.nameEn,
      material: objet.material,
      format: objet.format,
      marking: objet.marking,
      moq: chiffres?.moq ?? null,
      leadTimeDays: chiffres?.leadTimeDays ?? null,
      priceFrom: chiffres?.priceFrom ?? null,
      photo,
      printZone: photo && objet.zone ? objet.zone(photo.width) : null,
      // Dates différentes d'un objet à l'autre (lastmod du sitemap) ; l'objet renommé prend l'heure de la modification.
      updatedAt: renommes.has(objet.ref)
        ? maintenant.toISOString()
        : new Date(DEPART - (OBJETS.length - index) * 3_600_000).toISOString(),
    };
  });
  const families = FAMILLES.map((famille) => ({
    ...famille,
    // `count` = objets publiés de la famille (celui sans photo compris).
    count: objets.filter((objet) => objet.family === famille.slug).length,
  }));
  const updatedAt = version === 1 ? new Date(DEPART).toISOString() : maintenant.toISOString();
  catalogue = SiteCatalogue.parse({ updatedAt, families, objects: objets });
  etag = `"${sha1(JSON.stringify(catalogue))}"`;
}

/* ---------- état : logos, demandes, journal, modes forcés ---------- */
const logos = new Map(); // clé → { type, size, octets }
const demandes = new Map(); // id → { email, type, demande }
const parAdresse = new Map(); // email → [horodatages]
let journal = [];
const forces = []; // { route, status, error, motif, errors, fois, attente, coupure }
let arretJusqua = 0;
let arretCoupure = false;

function noter(entree) {
  journal.push({ at: new Date().toISOString(), ...entree });
  if (journal.length > 500) journal = journal.slice(-500);
}

/* ---------- outils HTTP ---------- */
function envoyer(res, status, corps, entetes = {}) {
  const texte = corps === undefined ? "" : JSON.stringify(corps);
  res.writeHead(status, {
    ...(corps === undefined ? {} : { "Content-Type": "application/json; charset=utf-8" }),
    "Cache-Control": "no-store",
    ...entetes,
  });
  res.end(texte);
  return status;
}

/** Lit tout le corps ; au-delà de `max`, ne garde plus les octets (taille seulement). */
function lireCorps(req, max) {
  return new Promise((resolve, reject) => {
    const morceaux = [];
    let taille = 0;
    req.on("data", (morceau) => {
      taille += morceau.length;
      if (taille <= max + 1) morceaux.push(morceau);
    });
    req.on("end", () => resolve({ octets: Buffer.concat(morceaux), taille }));
    req.on("error", reject);
  });
}

const attendre = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Type réel d'un logo, lu dans ses premiers octets (comme la plateforme). */
function typeDuFichier(octets) {
  const debut = octets.subarray(0, 16);
  const ascii = debut.toString("latin1");
  if (debut.length >= 8 && debut.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (debut[0] === 0xff && debut[1] === 0xd8 && debut[2] === 0xff) return "jpg";
  if (ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP") return "webp";
  if (ascii.startsWith("%PDF-")) return "pdf";
  if (ascii.startsWith("%!PS")) return "eps";
  if (debut[0] === 0xc5 && debut[1] === 0xd0 && debut[2] === 0xd3 && debut[3] === 0xc6) return "eps"; // EPS binaire (DOS)
  const texte = octets.subarray(0, 2048).toString("utf8").replace(/^\uFEFF/, "").trimStart();
  if (texte.startsWith("<") && /<svg[\s>]/i.test(texte)) return "svg";
  return null;
}

/** Vérifie les en-têtes de signature (avant de lire le corps) puis, une fois le corps lu, son empreinte. */
function signatureDesEntetes(req) {
  const timestamp = req.headers["x-bsa-timestamp"];
  const signature = req.headers["x-bsa-signature"];
  const bodyHash = req.headers["x-bsa-body"];
  if (!timestamp || !signature || !bodyHash) return "absente";
  const valide = isSignatureValid({
    secret: SECRET,
    method: req.method,
    path: req.url,
    timestamp: String(timestamp),
    signature: String(signature),
    bodyHash: String(bodyHash),
  });
  return valide ? "ok" : "refusee";
}

/** Mode forcé pour cette route (consommé), ou null. */
function prendreForce(route) {
  const index = forces.findIndex((force) => force.route === route);
  if (index === -1) return null;
  const force = forces[index];
  force.fois -= 1;
  if (force.fois <= 0) forces.splice(index, 1);
  return force;
}

function messageForce(force, route) {
  if (force.error) return force.error;
  if (force.status === 429) return MESSAGES[429][force.motif] ?? MESSAGES[429].visiteur;
  if (force.status === 413) return route === "/site/v1/logos" ? MESSAGES.logoTropLourd : MESSAGES.contenuTropLong;
  if (force.status >= 500) return MESSAGES.serveur;
  return MESSAGES[force.status] ?? `Erreur ${force.status}`;
}

/* ---------- routes du contrat ---------- */
async function routeLogos(req, res, base) {
  const { octets, taille } = await lireCorps(req, LOGO_MAX);
  if (taille > LOGO_MAX) return envoyer(res, 413, { ok: false, error: MESSAGES.logoTropLourd });
  if (hashBody(octets) !== req.headers["x-bsa-body"]) {
    base.signature = "empreinte-fausse";
    return envoyer(res, 401, { ok: false, error: MESSAGES[401] });
  }
  const type = typeDuFichier(octets);
  if (!type) return envoyer(res, 415, { ok: false, error: MESSAGES[415] });
  const key = `${sha1(octets)}.${type}`;
  logos.set(key, { type, size: taille, octets });
  base.logo = { key, type, size: taille };
  return envoyer(res, 201, { ok: true, data: { key } });
}

async function routeDemandes(req, res, base) {
  const { octets, taille } = await lireCorps(req, DEMANDE_MAX);
  if (taille > DEMANDE_MAX) return envoyer(res, 413, { ok: false, error: MESSAGES.contenuTropLong });
  if (hashBody(octets) !== req.headers["x-bsa-body"]) {
    base.signature = "empreinte-fausse";
    return envoyer(res, 401, { ok: false, error: MESSAGES[401] });
  }
  let valeur;
  try {
    valeur = JSON.parse(octets.toString("utf8"));
  } catch {
    return envoyer(res, 400, { ok: false, error: MESSAGES.illisible });
  }
  base.recu = valeur;
  const resultat = SiteRequest.safeParse(valeur);
  if (!resultat.success) {
    const errors = resultat.error.issues.map((issue) => ({ field: issue.path.join("."), message: issue.message }));
    base.errors = errors;
    return envoyer(res, 400, { ok: false, error: MESSAGES[400], errors });
  }
  const demande = resultat.data;
  if (demande.logoKey && !logos.has(demande.logoKey)) {
    const errors = [{ field: "logoKey", message: "Logo introuvable : renvoyez le fichier." }];
    base.errors = errors;
    return envoyer(res, 400, { ok: false, error: MESSAGES[400], errors });
  }
  const email = demande.person.email;
  const deja = demandes.get(demande.id);
  if (deja) {
    if (deja.email !== email || deja.type !== demande.type) return envoyer(res, 409, { ok: false, error: MESSAGES[409] });
    base.doublon = true;
    return envoyer(res, 202, { ok: true, data: { id: demande.id, status: "recu" } });
  }
  const maintenant = Date.now();
  const recentes = (parAdresse.get(email) ?? []).filter((t) => maintenant - t < 24 * 3_600_000);
  if (recentes.length >= PAR_ADRESSE_24H) {
    return envoyer(res, 429, { ok: false, error: MESSAGES[429].adresse });
  }
  parAdresse.set(email, [...recentes, maintenant]);
  demandes.set(demande.id, { email, type: demande.type, demande });
  base.demande = demande;
  return envoyer(res, 202, { ok: true, data: { id: demande.id, status: "recu" } });
}

function routeCatalogue(req, res) {
  if (req.headers["if-none-match"] === etag) return envoyer(res, 304, undefined, { ETag: etag });
  return envoyer(res, 200, { ok: true, data: catalogue }, { ETag: etag });
}

const ROUTES = {
  "POST /site/v1/logos": routeLogos,
  "POST /site/v1/demandes": routeDemandes,
  "GET /site/v1/catalogue": routeCatalogue,
};

/* ---------- routes de contrôle (/__mock/) ---------- */
async function lireJson(req) {
  const { octets } = await lireCorps(req, 1024 * 1024);
  if (!octets.length) return {};
  return JSON.parse(octets.toString("utf8"));
}

async function prevenirLeSite(refs, families) {
  if (!REVALIDATE_URL) return null;
  const url = new URL(REVALIDATE_URL);
  const corps = Buffer.from(JSON.stringify({ refs, families }));
  try {
    const reponse = await fetch(url, {
      method: "POST",
      headers: { ...signedHeaders(SECRET, "POST", url.pathname + url.search, corps), "content-type": "application/json" },
      body: new Uint8Array(corps),
      signal: AbortSignal.timeout(10_000),
    });
    const texte = await reponse.text();
    return { status: reponse.status, corps: texte.slice(0, 500) };
  } catch (erreur) {
    return { status: null, erreur: erreur.message };
  }
}

async function controle(req, res, chemin) {
  if (req.method === "GET" && chemin === "/__mock/journal") {
    return envoyer(res, 200, {
      ok: true,
      data: {
        journal,
        demandes: [...demandes.values()].map((entree) => entree.demande),
        logos: [...logos.entries()].map(([key, { type, size }]) => ({ key, type, size })),
        forces,
        arret: arretJusqua > Date.now() ? new Date(arretJusqua).toISOString() : null,
        catalogue: { updatedAt: catalogue.updatedAt, etag, objets: catalogue.objects.length },
      },
    });
  }
  if (req.method !== "POST") return envoyer(res, 405, { ok: false, error: "POST attendu." });
  let corps;
  try {
    corps = await lireJson(req);
  } catch {
    return envoyer(res, 400, { ok: false, error: "JSON illisible." });
  }
  switch (chemin) {
    case "/__mock/reset":
      journal = [];
      demandes.clear();
      logos.clear();
      parAdresse.clear();
      forces.length = 0;
      arretJusqua = 0;
      retires.clear();
      renommes.clear();
      construireCatalogue();
      return envoyer(res, 200, { ok: true });
    case "/__mock/prochaine": {
      if (!Object.keys(ROUTES).some((cle) => cle.endsWith(` ${corps.route}`))) {
        return envoyer(res, 400, { ok: false, error: "route inconnue" });
      }
      const force = {
        route: corps.route,
        status: corps.status ?? null,
        error: corps.error ?? null,
        motif: corps.motif ?? "visiteur",
        errors: corps.errors ?? null,
        fois: Math.max(1, Number(corps.fois ?? 1)),
        attente: Number(corps.attente ?? 0),
        coupure: Boolean(corps.coupure),
      };
      forces.push(force);
      return envoyer(res, 200, { ok: true, data: force });
    }
    case "/__mock/catalogue": {
      const refs = [];
      if (corps.retirer) {
        retires.add(corps.retirer);
        refs.push(corps.retirer);
      }
      if (corps.renommer?.ref && corps.renommer?.name) {
        renommes.set(corps.renommer.ref, corps.renommer.name);
        refs.push(corps.renommer.ref);
      }
      if (corps.remettre) {
        refs.push(...retires, ...renommes.keys());
        retires.clear();
        renommes.clear();
      }
      construireCatalogue();
      const families = [...new Set(refs.map((ref) => OBJETS.find((objet) => objet.ref === ref)?.family).filter(Boolean))];
      const site = await prevenirLeSite(refs, families);
      noter({ method: "POST", path: "/__mock/catalogue", modification: corps, revalidate: site });
      return envoyer(res, 200, { ok: true, data: { updatedAt: catalogue.updatedAt, etag, revalidate: site } });
    }
    case "/__mock/arret":
      arretJusqua = Date.now() + Math.max(0, Number(corps.secondes ?? 0)) * 1000;
      arretCoupure = Boolean(corps.coupure);
      return envoyer(res, 200, { ok: true, data: { jusqua: new Date(arretJusqua).toISOString(), coupure: arretCoupure } });
    default:
      return envoyer(res, 404, { ok: false, error: "Route de contrôle inconnue." });
  }
}

/* ---------- serveur ---------- */
async function traiter(req, res) {
  const url = new URL(req.url, "http://localhost");
  const chemin = url.pathname;

  if (chemin.startsWith("/__mock/")) return controle(req, res, chemin);

  if (arretJusqua > Date.now()) {
    noter({ method: req.method, path: req.url, arret: true });
    if (arretCoupure) return req.socket.destroy();
    return envoyer(res, 503, { ok: false, error: MESSAGES.arret });
  }

  if (req.method === "GET" && chemin === "/health") return envoyer(res, 200, { ok: true });

  if (req.method === "GET" && chemin.startsWith("/m/")) {
    const octets = photos.get(chemin.slice(3));
    if (!octets) return envoyer(res, 404, { ok: false, error: "Photo introuvable." }, { "Access-Control-Allow-Origin": "*" });
    res.writeHead(200, {
      "Content-Type": "image/webp",
      "Content-Length": octets.length,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=31536000, immutable",
    });
    return res.end(octets);
  }
  if (req.method === "OPTIONS" && chemin.startsWith("/m/")) {
    res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET" });
    return res.end();
  }

  const route = ROUTES[`${req.method} ${chemin}`];
  if (!route) return envoyer(res, 404, { ok: false, error: "Adresse inconnue." });

  const base = {
    method: req.method,
    path: req.url,
    visitorIp: req.headers["x-bsa-visitor-ip"] ?? null,
    contentType: req.headers["content-type"] ?? null,
  };
  base.signature = signatureDesEntetes(req);
  if (base.signature !== "ok") {
    req.resume();
    base.status = envoyer(res, 401, { ok: false, error: MESSAGES[401] });
    return noter(base);
  }

  const force = prendreForce(chemin);
  if (force) {
    base.force = { ...force };
    if (force.attente) await attendre(force.attente);
    if (force.coupure) {
      noter({ ...base, status: "coupure" });
      return req.socket.destroy();
    }
    if (force.status) {
      // Corps lu pour le journal : identifiant de la demande (tests : même identifiant aux nouvelles tentatives).
      const brut = await lireCorps(req, 11 * 1024 * 1024).catch(() => null);
      if (brut && chemin === "/site/v1/demandes") {
        try {
          base.recu = { id: JSON.parse(brut.octets.toString("utf8")).id };
        } catch {
          // corps illisible : rien à noter
        }
      }
      const corps = { ok: false, error: messageForce(force, chemin) };
      if (force.status === 400) corps.errors = force.errors ?? [{ field: "person.email", message: "Adresse e-mail à vérifier." }];
      base.status = envoyer(res, force.status, corps);
      return noter(base);
    }
  }
  base.status = await route(req, res, base);
  return noter(base);
}

const serveur = http.createServer((req, res) => {
  traiter(req, res).catch((erreur) => {
    console.error("Fausse plateforme :", erreur);
    if (!res.headersSent) envoyer(res, 500, { ok: false, error: MESSAGES.serveur });
  });
});

for (const objet of OBJETS) {
  if (objet.photo) photosObjets.set(objet.ref, await preparerPhoto(objet.photo));
}
construireCatalogue();

serveur.listen(PORT, () => {
  console.log(`Fausse plateforme BSA prête : http://localhost:${PORT} (${catalogue.objects.length} objets, ${photos.size} photos)`);
  if (CHIFFRES) console.log("MOCK_CHIFFRES=1 : prix et délais FICTIFS sur BSA-G-001 et BSA-G-005.");
});
