"use client";

import { useSyncExternalStore } from "react";

/**
 * Données gardées dans le navigateur (cahier des pages, § 0.3) — aucun cookie, rien n'est envoyé tant que le visiteur
 * n'envoie pas un formulaire.
 *
 * | Clé                         | Où             | Écrit par                                  | Effacé par                          |
 * |-----------------------------|----------------|--------------------------------------------|-------------------------------------|
 * | `bsa:selection:v1`          | localStorage   | fiches objet, page Ma sélection            | « Retirer », « Vider ma sélection » |
 * | `bsa:pack:v1`               | sessionStorage | configurateur (devis du pack, PDF du pack) | fin de session                      |
 * | `bsa:objet:v1`              | sessionStorage | fiche objet (devis, catalogue à vos couleurs) | fin de session                   |
 * | `bsa:origine:v1`            | sessionStorage | layout racine, première page de la session | fin de session                      |
 * | IndexedDB `bsa-site` / `logo` / `courant` | IndexedDB | configurateur (logo déposé)       | « Retirer » du configurateur        |
 *
 * Stockage indisponible (navigation privée stricte, quota) : les fonctions renvoient null / false sans erreur.
 */

/* ---------------------------------------------------------------------------------------------------------------- */
/* Accès sûr au stockage                                                                                            */
/* ---------------------------------------------------------------------------------------------------------------- */

type Area = "local" | "session";

function storage(area: Area): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    const store = area === "local" ? window.localStorage : window.sessionStorage;
    const probe = "bsa:test";
    store.setItem(probe, "1");
    store.removeItem(probe);
    return store;
  } catch {
    return null;
  }
}

function readJson<T>(area: Area, key: string): T | null {
  const store = storage(area);
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(area: Area, key: string, value: unknown): boolean {
  const store = storage(area);
  if (!store) return false;
  try {
    store.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const clip = (value: unknown, max: number): string | null =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;

/* ---------------------------------------------------------------------------------------------------------------- */
/* Ma sélection (localStorage)                                                                                      */
/* ---------------------------------------------------------------------------------------------------------------- */

export const SELECTION_KEY = "bsa:selection:v1";
export const SELECTION_MAX = 50;
export const QTY_MAX = 1_000_000;
const SELECTION_EVENT = "bsa:selection";

export type SelectionItem = {
  ref: string;
  slug: string;
  family: string;
  name: string;
  nameEn: string | null;
  photo160: string | null;
  /** Entier de 1 à 1 000 000, ou null (« à préciser »). */
  qty: number | null;
};

type SelectionData = { items: SelectionItem[]; updatedAt: string };

function sanitizeItem(raw: unknown): SelectionItem | null {
  if (!raw || typeof raw !== "object") return null;
  const item = raw as Record<string, unknown>;
  const ref = clip(item.ref, 40);
  if (!ref || !/^[A-Z0-9-]{3,40}$/.test(ref)) return null;
  const qty = typeof item.qty === "number" && Number.isInteger(item.qty) && item.qty >= 1 && item.qty <= QTY_MAX ? item.qty : null;
  return {
    ref,
    slug: clip(item.slug, 120) ?? "",
    family: clip(item.family, 120) ?? "",
    name: clip(item.name, 200) ?? ref,
    nameEn: clip(item.nameEn, 200),
    photo160: clip(item.photo160, 500),
    qty,
  };
}

/** Lignes de la sélection (sans doublon, 50 au plus), ou null si le stockage est indisponible. */
export function readSelection(): SelectionItem[] | null {
  if (!storage("local")) return null;
  const data = readJson<SelectionData>("local", SELECTION_KEY);
  const seen = new Set<string>();
  const items: SelectionItem[] = [];
  for (const raw of Array.isArray(data?.items) ? data.items : []) {
    const item = sanitizeItem(raw);
    if (!item || seen.has(item.ref)) continue;
    seen.add(item.ref);
    items.push(item);
    if (items.length === SELECTION_MAX) break;
  }
  return items;
}

function saveSelection(items: SelectionItem[]): boolean {
  const ok = writeJson("local", SELECTION_KEY, { items, updatedAt: new Date().toISOString() } satisfies SelectionData);
  if (ok) window.dispatchEvent(new Event(SELECTION_EVENT));
  return ok;
}

export type AddResult = "added" | "present" | "full" | "unavailable";

export function addToSelection(item: Omit<SelectionItem, "qty"> & { qty?: number | null }): AddResult {
  const items = readSelection();
  if (!items) return "unavailable";
  if (items.some((line) => line.ref === item.ref)) return "present";
  if (items.length >= SELECTION_MAX) return "full";
  return saveSelection([...items, { ...item, qty: item.qty ?? null }]) ? "added" : "unavailable";
}

export function removeFromSelection(ref: string): boolean {
  const items = readSelection();
  if (!items) return false;
  return saveSelection(items.filter((line) => line.ref !== ref));
}

export function setSelectionQuantity(ref: string, qty: number | null): boolean {
  const items = readSelection();
  if (!items) return false;
  return saveSelection(items.map((line) => (line.ref === ref ? { ...line, qty } : line)));
}

export function clearSelection(): boolean {
  return saveSelection([]);
}

/* Abonnement (useSyncExternalStore) : même onglet (événement interne) et autres onglets (événement `storage`). */

let selectionRaw: string | null | undefined;
let selectionSnapshot: SelectionItem[] | null = null;

function selectionSnapshotOf(): SelectionItem[] | null {
  const store = storage("local");
  const raw = store ? (store.getItem(SELECTION_KEY) ?? "") : null;
  if (raw !== selectionRaw) {
    selectionRaw = raw;
    selectionSnapshot = raw === null ? null : readSelection();
  }
  return selectionSnapshot;
}

function subscribeSelection(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SELECTION_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(SELECTION_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(SELECTION_EVENT, callback);
  };
}

const SERVER_SELECTION: SelectionItem[] | null | "serveur" = "serveur";

/**
 * Sélection courante, mise à jour à chaque changement (cet onglet et les autres). Renvoie "serveur" pendant le rendu
 * serveur et l'hydratation (rien n'est affiché avant le navigateur : pas d'écart d'hydratation), null si le stockage
 * est indisponible.
 */
export function useSelection(): SelectionItem[] | null | "serveur" {
  return useSyncExternalStore(subscribeSelection, selectionSnapshotOf, () => SERVER_SELECTION);
}

/* ---------------------------------------------------------------------------------------------------------------- */
/* Pack du configurateur et objet choisi (sessionStorage)                                                          */
/* ---------------------------------------------------------------------------------------------------------------- */

export const PACK_KEY = "bsa:pack:v1";
export const OBJET_KEY = "bsa:objet:v1";

/** Couleur du logo telle que le configurateur la stocke (convertie en `original` / `white` / `black` à l'envoi). */
export type ConfiguratorColor = "original" | "blanc" | "noir";

export type PackObject = {
  /** Référence du catalogue (BSA-G-012) ou identifiant d'un objet de secours du configurateur (mug, gourde…). */
  key: string;
  name: string;
  nameEn: string | null;
  photo160: string | null;
  /** Quantité saisie dans la vue « pack complet » : 0 = à préciser. */
  qty: number;
  /** Libellé de l'emplacement affiché dans le configurateur (« Face », « Cœur »…). */
  placementLabel: string;
  /** Clé de l'emplacement dans le configurateur (face, coeur, centre, coin). */
  placement?: string;
};

export type PackData = {
  objects: PackObject[];
  logoColor: ConfiguratorColor;
  /** Taille envoyée à la plateforme (C4.4) ; null pour les 8 objets de secours. */
  sizePct: number | null;
  /** Valeur du curseur « Taille » (60 à 140 %). */
  sliderPct: number;
  /** Emplacement de l'objet affiché au moment du clic (clé du configurateur). */
  placement: string;
  hasLogo: boolean;
  /** Objet affiché au moment du clic (clé), pour « Modifier le pack ». */
  current?: string;
};

export function writePack(pack: PackData): boolean {
  return writeJson("session", PACK_KEY, pack);
}

export function readPack(): PackData | null {
  const pack = readJson<PackData>("session", PACK_KEY);
  if (!pack || !Array.isArray(pack.objects) || pack.objects.length === 0) return null;
  return pack;
}

export type ObjetData = {
  ref: string;
  slug: string;
  family: string;
  name: string;
  nameEn: string | null;
  photo160: string | null;
};

export function writeObjet(objet: ObjetData): boolean {
  return writeJson("session", OBJET_KEY, objet);
}

export function readObjet(): ObjetData | null {
  const objet = readJson<ObjetData>("session", OBJET_KEY);
  return objet && typeof objet.ref === "string" ? objet : null;
}

/* ---------------------------------------------------------------------------------------------------------------- */
/* Origine de la visite (sessionStorage)                                                                            */
/* ---------------------------------------------------------------------------------------------------------------- */

export const ORIGINE_KEY = "bsa:origine:v1";
export const UTM_KEYS = ["source", "medium", "campaign", "term", "content"] as const;
export type UtmKey = (typeof UTM_KEYS)[number];

export type OrigineData = {
  landing: string | null;
  referrer: string | null;
  utm: Partial<Record<UtmKey, string>>;
};

/**
 * Première page vue de la session : `landing` = chemin (300 caractères au plus), `referrer` = site d'où vient le
 * visiteur s'il est différent de celui-ci, `utm_*` de l'adresse (150 caractères au plus, absents = clé omise).
 * N'écrit rien si la clé existe déjà.
 */
export function recordOrigine(): void {
  const store = storage("session");
  if (!store || store.getItem(ORIGINE_KEY)) return;
  const url = new URL(window.location.href);
  let referrer: string | null = null;
  try {
    if (document.referrer && new URL(document.referrer).host !== url.host) referrer = document.referrer.slice(0, 300);
  } catch {
    referrer = null;
  }
  const utm: OrigineData["utm"] = {};
  for (const key of UTM_KEYS) {
    const value = clip(url.searchParams.get(`utm_${key}`), 150);
    if (value) utm[key] = value;
  }
  writeJson("session", ORIGINE_KEY, { landing: url.pathname.slice(0, 300), referrer, utm } satisfies OrigineData);
}

export function readOrigine(): OrigineData {
  const data = readJson<OrigineData>("session", ORIGINE_KEY);
  return { landing: data?.landing ?? null, referrer: data?.referrer ?? null, utm: data?.utm ?? {} };
}

/* ---------------------------------------------------------------------------------------------------------------- */
/* Logo du configurateur (IndexedDB `bsa-site`, magasin `logo`, clé `courant`)                                      */
/* ---------------------------------------------------------------------------------------------------------------- */

const DB_NAME = "bsa-site";
/** Version 2 (session 12) : magasin `logo` ; l'ancien magasin `fichiers` (logo gardé 24 h, session 4) est supprimé. */
const DB_VERSION = 2;
const LOGO_STORE = "logo";
const LOGO_KEY = "courant";
const LOGO_EVENT = "bsa:logo";

type StoredLogo = { blob: Blob; name: string; type: string; savedAt: number };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("indexedDB indisponible"));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (db.objectStoreNames.contains("fichiers")) db.deleteObjectStore("fichiers");
      if (!db.objectStoreNames.contains(LOGO_STORE)) db.createObjectStore(LOGO_STORE);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("indexedDB bloquée"));
  });
}

async function runDb<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(LOGO_STORE, mode).objectStore(LOGO_STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

/** Garde le logo déposé dans le configurateur (rechargé à la visite suivante). */
export async function saveLogo(blob: Blob, name: string): Promise<boolean> {
  try {
    const value: StoredLogo = { blob, name, type: blob.type, savedAt: Date.now() };
    await runDb("readwrite", (store) => store.put(value, LOGO_KEY));
    window.dispatchEvent(new Event(LOGO_EVENT));
    return true;
  } catch {
    return false;
  }
}

/** Efface le logo (« Retirer » du configurateur). */
export async function clearLogo(): Promise<void> {
  try {
    await runDb("readwrite", (store) => store.delete(LOGO_KEY));
  } catch {
    // Stockage indisponible : rien à effacer.
  }
  window.dispatchEvent(new Event(LOGO_EVENT));
}

/** Logo gardé, sous forme de fichier, ou null. */
export async function loadLogo(): Promise<File | null> {
  try {
    const value = (await runDb("readonly", (store) => store.get(LOGO_KEY))) as StoredLogo | undefined;
    if (!value?.blob) return null;
    return new File([value.blob], value.name || "logo", { type: value.type || value.blob.type });
  } catch {
    return null;
  }
}

/** Prévient quand le logo change (dépôt ou retrait), dans cet onglet. */
export function onLogoChange(callback: () => void): () => void {
  window.addEventListener(LOGO_EVENT, callback);
  return () => window.removeEventListener(LOGO_EVENT, callback);
}
