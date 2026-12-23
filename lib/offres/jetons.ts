import "server-only";
import { createHmac } from "node:crypto";
import { egaux } from "./acces";
import { cleDesLiens } from "./stockage";

/** Lien signé vers un bon de commande : le numéro seul n'ouvre rien. Indépendant du mot de passe de /gestion. */
export const jetonDuBon = (numero: string) => createHmac("sha256", cleDesLiens()).update(`bon-de-commande:${numero}`).digest("base64url");
export const jetonValide = (numero: string, jeton: string | null) => Boolean(jeton) && egaux(jeton!, jetonDuBon(numero));
export const NUMERO_RE = /^CMD-\d{4}-\d{4,6}$/;
