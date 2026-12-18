// Faux serveur Apps Script (tests de bout en bout, aucun compte Google nécessaire).
// Imite l'application web publiée : POST /exec → 302 vers /echo (comme script.googleusercontent.com) → JSON.
// Le vrai Code.gs y est exécuté sur des services Google en mémoire (tests/apps-script/fakes.mjs).
//
//   node tests/apps-script/mock-server.mjs            (port 4010, secret = MOCK_SECRET ou valeur de test)
//   APPS_SCRIPT_URL=http://localhost:4010/exec APPS_SCRIPT_SECRET=<même secret> npm run build && npm start
//
// Pilotage : POST /__mode {"mode":"success"|"error"|"secret"|"timeout"|"html"} · GET /__state · GET /__journal ·
// POST /__reset
//
// Formulaires acceptés : ceux de Code.gs (sourcing, oneshot, entreprises, et « demande » de la route /api/demande,
// session 12). Le dédoublonnage des demandes sur leur identifiant est celui du vrai Code.gs : un identifiant déjà
// enregistré répond {"ok":true,"doublon":true}, sans nouvelle ligne ni nouvel e-mail.
// - GET /__state   : onglets (lignes sans l'en-tête), e-mails (destinataires, objet, Répondre à, corps, pièces jointes :
//                    nom, type, taille), fichiers enregistrés dans le faux Drive, nombre de requêtes reçues ;
// - GET /__journal : chaque requête reçue sur /exec, dans l'ordre : heure, mode, corps JSON tel que la route l'a envoyé
//                    (secret remplacé par "***", base64 du logo remplacé par sa taille décodée), réponse du script.
//                    Sert aux tests Playwright pour vérifier ce que la route a envoyé. Vidé par /__reset.
import http from "node:http";
import { createAppsScript } from "./fakes.mjs";

const PORT = Number(process.env.MOCK_PORT ?? 4010);
const SECRET = process.env.MOCK_SECRET ?? "secret-de-test-assez-long-0123456789";

let mode = "success";
let env;
const pending = new Map();
let counter = 0;
let keys = 0;
let journal = [];

/** Corps reçu, lisible et sans secret : secret masqué, logo réduit à sa taille. */
function forJournal(text) {
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    return { illisible: text.slice(0, 500) };
  }
  if (body && typeof body === "object") {
    if ("secret" in body) body.secret = "***";
    if (body.logo && typeof body.logo.base64 === "string") {
      const { base64, ...logo } = body.logo;
      body.logo = { ...logo, size: Buffer.from(base64, "base64").length };
    }
  }
  return body;
}

function reset() {
  env = createAppsScript({ properties: { SECRET } });
  env.context.initialiser();
}
reset();

const send = (res, status, body, type = "application/json") => {
  res.writeHead(status, { "Content-Type": type });
  res.end(typeof body === "string" ? body : JSON.stringify(body));
};

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
  });
}

function summary() {
  const sheets = Object.fromEntries(env.state.spreadsheet.sheets.map((sheet) => [sheet.name, sheet.rows.slice(1)]));
  return {
    mode,
    sheets,
    mails: env.state.mails.map(({ to, subject, replyTo, body, attachments }) => ({
      to,
      subject,
      replyTo,
      body,
      attachments: (attachments ?? []).map(({ name, mimeType, bytes }) => ({ name, mimeType, size: bytes.length })),
    })),
    files: env.state.files.map(({ name, mimeType, bytes }) => ({ name, mimeType, size: bytes.length })),
    requests: counter,
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (req.method === "POST" && url.pathname === "/__mode") {
    mode = JSON.parse((await readBody(req)) || "{}").mode ?? "success";
    return send(res, 200, { ok: true, mode });
  }
  if (req.method === "POST" && url.pathname === "/__reset") {
    reset();
    counter = 0;
    journal = [];
    mode = "success";
    return send(res, 200, { ok: true });
  }
  if (req.method === "GET" && url.pathname === "/__state") return send(res, 200, summary());
  if (req.method === "GET" && url.pathname === "/__journal") return send(res, 200, journal);

  if (req.method === "POST" && url.pathname === "/exec") {
    const body = await readBody(req);
    counter++;
    const entry = { at: new Date().toISOString(), mode, body: forJournal(body), reply: null };
    journal.push(entry);
    if (mode === "timeout") return; // ne répond jamais : la route doit abandonner au bout de 12 s
    let reply;
    if (mode === "error") reply = { ok: false, error: "server" };
    else if (mode === "html") reply = "<!DOCTYPE html><html><body>Autorisation requise</body></html>";
    else if (mode === "secret") {
      // Le script attend un autre secret : vrai chemin de refus de Code.gs.
      const other = createAppsScript({ properties: { SECRET: "un-autre-secret-tres-long-9876543210" } });
      reply = other.post(body);
    } else reply = env.post(body);
    entry.reply = reply;
    const key = String(++keys);
    pending.set(key, reply);
    // Comme Google : 302 vers une URL de lecture (suivie en GET par fetch).
    res.writeHead(302, { Location: `http://localhost:${PORT}/echo?key=${key}` });
    return res.end();
  }
  if (req.method === "GET" && url.pathname === "/echo") {
    const reply = pending.get(url.searchParams.get("key"));
    pending.delete(url.searchParams.get("key"));
    if (reply === undefined) return send(res, 404, "Not found", "text/plain");
    return typeof reply === "string" ? send(res, 200, reply, "text/html") : send(res, 200, reply);
  }
  if (req.method === "GET" && url.pathname === "/exec") return send(res, 200, JSON.parse(env.context.doGet().getContent()));
  send(res, 404, "Not found", "text/plain");
});

server.listen(PORT, () => console.log(`Faux Apps Script : http://localhost:${PORT}/exec (mode ${mode})`));
