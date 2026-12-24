// npm run offres:mot-de-passe : choisit le mot de passe de /gestion. Écrit OFFRES_GESTION_HASH (empreinte scrypt salée,
// sans « $ ») et OFFRES_SESSION_SECRET dans .env.local, en remplaçant les anciennes valeurs. N'affiche ni l'un ni l'autre.
// Tout le monde est déconnecté. En ligne : recopier ces deux variables sur Vercel, puis redéployer.
import { chmodSync, existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { randomBytes, scryptSync } from "node:crypto";
import path from "node:path";
import readline from "node:readline";
import { Writable } from "node:stream";

const MINIMUM = 12;
const FICHIER = path.resolve(process.env.OFFRES_ENV_FICHIER ?? ".env.local");
const [N, r, p] = [32768, 8, 1];

let muet = false;
const sortie = new Writable({ write: (morceau, _codage, suite) => (muet || process.stdout.write(morceau), suite()) });
const clavier = readline.createInterface({ input: process.stdin, output: sortie, terminal: Boolean(process.stdin.isTTY) });
const lignes = clavier[Symbol.asyncIterator]();
async function demander(question) {
  process.stdout.write(question);
  muet = true;
  const { value } = await lignes.next();
  muet = false;
  process.stdout.write("\n");
  return (value ?? "").normalize("NFC");
}
function arreter(message) {
  console.error(message);
  process.exit(1);
}

console.log(`Mot de passe de l'espace offres (${MINIMUM} caractères au minimum). Rien ne s'affiche pendant la saisie.`);
const premier = await demander("Mot de passe : ");
if ([...premier].length < MINIMUM) arreter(`Trop court : ${MINIMUM} caractères au minimum. Rien n'a été modifié.`);
if (premier !== (await demander("Encore une fois : "))) arreter("Les deux saisies sont différentes. Rien n'a été modifié.");
clavier.close();

const sel = randomBytes(16);
const empreinte = scryptSync(premier, sel, 32, { N, r, p, maxmem: 256 * N * r });
const valeurs = {
  OFFRES_GESTION_HASH: ["scrypt", N, r, p, sel.toString("base64url"), empreinte.toString("base64url")].join("."),
  OFFRES_SESSION_SECRET: randomBytes(32).toString("base64url"),
};
const gardees = (existsSync(FICHIER) ? readFileSync(FICHIER, "utf8") : "")
  .split("\n")
  .filter((ligne) => !/^\s*(export\s+)?(OFFRES_GESTION_HASH|OFFRES_SESSION_SECRET)\s*=/.test(ligne));
while (gardees.length && !gardees.at(-1).trim()) gardees.pop();
const contenu = [...gardees, ...Object.entries(valeurs).map(([nom, valeur]) => `${nom}=${valeur}`), ""].join("\n");
// Écrit à côté puis renommé : une coupure ne laisse jamais un .env.local à moitié écrit.
const provisoire = `${FICHIER}.tmp`;
writeFileSync(provisoire, contenu, { mode: 0o600 });
renameSync(provisoire, FICHIER);
chmodSync(FICHIER, 0o600);
console.log("C'est fait : les deux variables sont dans .env.local. Relancez le site pour les prendre en compte.");
