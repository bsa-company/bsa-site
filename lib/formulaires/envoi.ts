import type { DevisEntreprisesValues } from "@/lib/devis/entreprises-schema";
import type { DevisValues } from "@/lib/devis/schema";
import type { OneShotValues } from "@/lib/formulaires/oneshot-schema";

/**
 * Envoi des formulaires vers la route `/api/formulaires` (session 4), qui relaie vers le script Google Apps Script
 * du compte contact@ (ligne dans le Google Sheet, logo dans Drive, e-mail d'alerte). Types partagés par le navigateur
 * et la route.
 */
export type FormKind = "sourcing" | "entreprises" | "oneshot";

export type FormMeta = {
  locale: string;
  /** Page d'origine (chemin + paramètres). */
  page: string;
  /** Temps écoulé entre l'affichage du formulaire et l'envoi (ms, mesuré par le navigateur pour ne pas dépendre
   *  de son horloge) : anti-spam, 3 s au minimum. */
  elapsed: number;
  /** Champ piège invisible : rempli = robot. */
  website: string;
};

export type LogoPayload = { name: string; type: string; size: number; base64: string };

export type FormPayload =
  | (FormMeta & { form: "sourcing"; data: DevisValues })
  | (FormMeta & { form: "entreprises"; data: DevisEntreprisesValues; pack: string; logo: LogoPayload | null })
  | (FormMeta & { form: "oneshot"; data: OneShotValues });

export type ApiResponse =
  | { ok: true; logo?: "saved" | "rejected" | "none" }
  | { ok: false; reason: "fallback" | "invalid" | "envoi" | "timeout" };

/** Délai minimum entre l'affichage du formulaire et l'envoi (anti-spam). */
export const MIN_DELAY_MS = 3000;
/** Délai maximum d'attente côté navigateur. */
export const CLIENT_TIMEOUT_MS = 15000;
/** Délai maximum de la route vers Apps Script : la route répond avant que le navigateur abandonne. */
export const SERVER_TIMEOUT_MS = 12000;

/** Page d'origine, sans l'ancre. */
export function currentPage(): string {
  if (typeof window === "undefined") return "";
  return `${window.location.pathname}${window.location.search}`.slice(0, 500);
}

/** Fichier → base64 (sans le préfixe `data:…;base64,`). */
export function fileToBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * POST vers la route. Attend d'abord que 3 s se soient écoulées depuis l'affichage (un visiteur rapide n'est donc
 * jamais pris pour un robot), puis 15 s au maximum.
 */
export async function postForm(payload: FormPayload, startedAt: number): Promise<ApiResponse> {
  const before = Date.now() - startedAt;
  if (before < MIN_DELAY_MS) await wait(MIN_DELAY_MS - before + 50);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CLIENT_TIMEOUT_MS);
  try {
    const response = await fetch("/api/formulaires", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payload, elapsed: Date.now() - startedAt }),
      signal: controller.signal,
    });
    const json = (await response.json().catch(() => null)) as ApiResponse | null;
    if (json && typeof json === "object" && "ok" in json) return json;
    return { ok: false, reason: "envoi" };
  } catch (error) {
    return { ok: false, reason: (error as Error)?.name === "AbortError" ? "timeout" : "envoi" };
  } finally {
    clearTimeout(timer);
  }
}
