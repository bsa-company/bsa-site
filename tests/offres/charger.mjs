// Permet à Node d'importer les modules du site (`@/…`, imports sans extension, `server-only`) dans les tests :
//   node --experimental-strip-types --import ./tests/offres/charger.mjs …
import { existsSync } from "node:fs";
import { register } from "node:module";
import { isMainThread } from "node:worker_threads";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

if (isMainThread) register(import.meta.url);

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

export async function resolve(demande, contexte, suivant) {
  if (demande === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  if (/^next\/[a-z]+$/.test(demande)) return suivant(`${demande}.js`, contexte);
  const absolu = demande.startsWith("@/")
    ? path.join(RACINE, demande.slice(2))
    : demande.startsWith(".") && contexte.parentURL?.startsWith("file:")
      ? path.resolve(path.dirname(fileURLToPath(contexte.parentURL)), demande)
      : null;
  if (absolu && !existsSync(absolu) && existsSync(`${absolu}.ts`)) return suivant(pathToFileURL(`${absolu}.ts`).href, contexte);
  if (absolu && demande.startsWith("@/")) return suivant(pathToFileURL(absolu).href, contexte);
  return suivant(demande, contexte);
}
