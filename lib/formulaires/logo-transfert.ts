/**
 * Transmission du logo du configurateur au devis Entreprises (session 4), par IndexedDB (sur l'appareil, rien
 * n'est envoyé) : sessionStorage ne garde que des chaînes (5 Mo au plus), IndexedDB garde le fichier tel quel.
 *
 * - Le configurateur enregistre le fichier déposé (ou, s'il dépasse 3 Mo, sa version PNG de 1 200 px).
 * - Le devis Entreprises le pré-attache quand on arrive du configurateur (`?pack=` dans l'URL).
 * - Effacé quand on retire le logo du configurateur, au début d'une nouvelle session, et au bout de 24 h.
 */
const DB_NAME = "bsa-site";
const STORE = "fichiers";
const KEY = "logo-configurateur";
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

type Stored = { name: string; type: string; blob: Blob; savedAt: number };

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") return reject(new Error("indexedDB indisponible"));
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function saveConfiguratorLogo(blob: Blob, name: string): Promise<void> {
  try {
    const value: Stored = { name, type: blob.type, blob, savedAt: Date.now() };
    await run("readwrite", (store) => store.put(value, KEY));
  } catch {
    // Navigation privée stricte ou stockage plein : le logo ne sera simplement pas pré-attaché.
  }
}

export async function clearConfiguratorLogo(): Promise<void> {
  try {
    await run("readwrite", (store) => store.delete(KEY));
  } catch {}
}

export async function loadConfiguratorLogo(): Promise<File | null> {
  try {
    const value = (await run("readonly", (store) => store.get(KEY))) as Stored | undefined;
    if (!value?.blob) return null;
    if (Date.now() - value.savedAt > MAX_AGE_MS) {
      await clearConfiguratorLogo();
      return null;
    }
    return new File([value.blob], value.name, { type: value.type });
  } catch {
    return null;
  }
}
