// Barrière réseau des tests et des serveurs d'essai : toute connexion vers autre chose que cet ordinateur échoue.
//   node --import ./tests/offres/sans-reseau.mjs …   ou   NODE_OPTIONS="--import=$PWD/tests/offres/sans-reseau.mjs" npm run start
// Les tentatives sont comptées dans globalThis.__reseauInterdit : un test vérifie que la liste est vide.
import net from "node:net";
import dns from "node:dns";
import { syncBuiltinESMExports } from "node:module";

const tentatives = (globalThis.__reseauInterdit ??= []);
/** Exception du seul `next build`, qui télécharge les polices : SANS_RESEAU_SAUF=fonts.googleapis.com,fonts.gstatic.com */
const permis = new Set((process.env.SANS_RESEAU_SAUF ?? "").split(",").filter(Boolean));
const local = (hote) => !hote || permis.has(String(hote)) || /^(localhost|127\.\d+\.\d+\.\d+|::1|0\.0\.0\.0|::|::ffff:127\.0\.0\.1)$/.test(String(hote));
function refuser(hote) {
  tentatives.push(String(hote));
  console.error(`[test] CONNEXION INTERDITE vers ${hote}`);
  throw new Error(`Connexion interdite pendant les tests : ${hote}`);
}
const connecter = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const options = Array.isArray(args[0]) ? args[0][0] : args[0];
  const hote = options && typeof options === "object" ? (options.path ? null : options.host) : typeof options === "number" && typeof args[1] === "string" ? args[1] : null;
  if (!local(hote)) refuser(hote);
  return connecter.apply(this, args);
};
const chercher = dns.lookup;
dns.lookup = function (hote, ...reste) {
  if (!local(hote)) refuser(hote);
  return chercher.call(this, hote, ...reste);
};
// Aucune résolution DNS directe (MX compris) : les tests utilisent un résolveur simulé.
for (const objet of [dns, dns.promises, dns.Resolver.prototype, dns.promises.Resolver.prototype]) {
  for (const nom of Object.getOwnPropertyNames(objet)) if (/^(resolve|reverse)/.test(nom) && typeof objet[nom] === "function") objet[nom] = (hote) => refuser(hote);
}
syncBuiltinESMExports();
const demander = globalThis.fetch;
globalThis.fetch = (entree, options) => {
  const { hostname } = new URL(entree instanceof Request ? entree.url : String(entree));
  if (!local(hostname.replace(/^\[|\]$/g, ""))) {
    try {
      refuser(hostname);
    } catch (erreur) {
      return Promise.reject(erreur);
    }
  }
  return demander(entree, options);
};
