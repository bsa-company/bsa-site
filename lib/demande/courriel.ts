import "server-only";
import fr from "@/messages/fr.json";
import { TYPE_LABELS_FR, type DemandePayload, type RequestType } from "@/lib/demande/regles";
import { sanitizeCell } from "@/lib/formulaires/serveur";

/**
 * « E-mail de secours » (cahier des pages, B8, adaptation BSA a.) : le mécanisme actuel, le script Google Apps Script
 * du compte contact@ (apps-script/Code.gs, formulaire « demande »). Il écrit une ligne dans l'onglet « Demandes
 * Entreprises », range le logo dans le dossier Drive, envoie l'alerte (objet, Répondre-à, corps ci-dessous, logo joint
 * s'il fait moins de 3 Mo) et ne garde qu'une ligne par identifiant. Phase 1 : chemin normal ; phase 2 : secours.
 */

export type ScriptLogo = { name: string; mimeType: string; base64: string };

const NB = "\u00a0";
const labels = fr.demande.fields;

/** Libellé FR du champ « Produits » ou « Message » selon le type (B2). */
function productsLabel(type: RequestType) {
  if (type === "echantillons") return labels.productsEchantillons;
  if (type === "objet_sur_mesure") return labels.productsSurMesure;
  return labels.products;
}
function messageLabel(type: RequestType) {
  if (type === "objet_sur_mesure") return labels.messageSurMesure;
  if (type === "question") return labels.messageQuestion;
  if (type === "dossier_fournisseur") return labels.messageDossier;
  return labels.message;
}

/** AAAA-MM-JJ → JJ/MM/AAAA. */
const frenchDate = (iso: string | null | undefined) => (iso ? iso.split("-").reverse().join("/") : "");

function utmText(utm: Record<string, string | null | undefined> | undefined): string {
  return Object.entries(utm ?? {})
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}=${value}`)
    .join(" · ");
}

type Built = { request: DemandePayload; summary: string };

/** Colonnes de l'onglet « Demandes Entreprises » (clés de apps-script/Code.gs), valeurs en français. */
export function sheetFields({ request, summary }: Built): Record<string, string> {
  const { person, company, need, origin } = request;
  const value = (text: unknown) => (text === null || text === undefined ? "" : String(text));
  const fields: Record<string, string> = {
    type: TYPE_LABELS_FR[request.type],
    langue: request.lang === "en" ? "EN" : "FR",
    nom: value(person.name),
    societe: value(company.name),
    fonction: value(person.role),
    email: value(person.email),
    telephone: value(person.phone),
    site: value(company.website),
    salaries: company.headcount ? fr.demande.headcounts[company.headcount] : "",
    poles: need.poles.map((pole) => fr.demande.poles[pole]).join(", "),
    produits: value(need.products),
    adresses: value(need.addresses),
    date: frenchDate(need.neededBy),
    adresseEchantillons: value(need.shippingAddress),
    moment: value(need.moment),
    message: value(need.message),
    resume: summary,
    page: value(origin.page),
    arrivee: value(origin.landing),
    provenance: value(origin.referrer),
    utm: utmText(origin.utm),
    identifiant: request.id,
  };
  return Object.fromEntries(Object.entries(fields).map(([key, text]) => [key, sanitizeCell(text.replace(/\u00a0/g, " ").trim())]));
}

/** Objet de l'alerte (B8) : « Demande du site · {type} · {société, ou e-mail} · {8 premiers caractères de l'id} ». */
export function alertSubject({ request }: Built): string {
  const who = request.company?.name || request.person.email;
  return `Demande du site · ${TYPE_LABELS_FR[request.type]} · ${who} · ${request.id.slice(0, 8)}`;
}

/**
 * Corps de l'alerte (B8) : une ligne par champ rempli (libellés FR du formulaire), le résumé, la page, la page
 * d'arrivée, la provenance et les utm, puis « Données complètes : » et le JSON de la demande, indenté.
 */
export function alertBody({ request, summary }: Built): string {
  const { person, company, need, origin } = request;
  const lines: [string, unknown][] = [
    ["Type", TYPE_LABELS_FR[request.type]],
    ["Langue", request.lang === "en" ? "EN" : "FR"],
    [labels.name, person.name],
    [labels.company, company.name],
    [labels.role, person.role],
    [labels.email, person.email],
    [labels.phone, person.phone],
    [labels.companySite, company.website],
    [labels.headcount, company.headcount ? fr.demande.headcounts[company.headcount] : ""],
    [labels.poles, need.poles.map((pole) => fr.demande.poles[pole]).join(", ")],
    [productsLabel(request.type), need.products],
    [labels.shippingAddress, need.shippingAddress],
    [labels.moment, need.moment],
    [labels.addresses, need.addresses],
    [labels.date, frenchDate(need.neededBy)],
    [messageLabel(request.type), need.message],
    ["Résumé", summary],
    ["Page", origin.page],
    ["Page d'arrivée", origin.landing],
    ["Provenance", origin.referrer],
    ["utm", utmText(origin.utm)],
    ["Identifiant", request.id],
  ];
  const filled = lines
    .filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== "")
    .map(([label, value]) => {
      const text = String(value).trim();
      return text.includes("\n") ? `${label}${NB}:\n${text}` : `${label}${NB}: ${text}`;
    });
  return [...filled, "", `Données complètes${NB}:`, JSON.stringify(request, null, 2)].join("\n");
}

export type ScriptOutcome = "ok" | "absent" | "echec";

/** Mode « e-mail de secours » disponible (variables du script posées). */
export function scriptConfigured(): boolean {
  return Boolean(process.env.APPS_SCRIPT_URL && process.env.APPS_SCRIPT_SECRET);
}

/**
 * Envoi au script Google (formulaire « demande »). Le secret voyage dans le corps (HTTPS) ; 12 s au plus.
 * Le script répond { ok: true } (ou { ok: true, doublon: true } pour un identifiant déjà reçu).
 */
export async function sendToScript(built: Built, logo: ScriptLogo | null): Promise<ScriptOutcome> {
  const url = process.env.APPS_SCRIPT_URL;
  const secret = process.env.APPS_SCRIPT_SECRET;
  if (!url || !secret) return "absent";
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        secret,
        form: "demande",
        fields: sheetFields(built),
        objet: alertSubject(built),
        corps: alertBody(built),
        logo,
      }),
      redirect: "follow",
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    const text = await response.text();
    let json: { ok?: unknown; error?: unknown } | null = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    if (response.ok && json?.ok === true) return "ok";
    // Aucune donnée personnelle dans les journaux.
    console.error("[demande] script Google : refus", response.status, typeof json?.error === "string" ? json.error : "");
    return "echec";
  } catch (error) {
    console.error("[demande] script Google injoignable :", (error as Error)?.name ?? "erreur");
    return "echec";
  }
}
