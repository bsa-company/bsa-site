import { useSyncExternalStore } from "react";
import { MODES_PAIEMENT, type ModePaiement } from "./calcul";
import type { CommandeEnregistree } from "./types";

/**
 * Panier d'un magasin pour une offre, gardé dans l'onglet (`sessionStorage`) et en mémoire si le stockage est refusé
 * (navigation privée, stockage plein). La clé anti-doublon y reste tant que la commande n'a pas abouti : recharger la
 * page après une coupure, puis commander à nouveau, ne crée pas une seconde commande. Aucune coordonnée n'y est écrite.
 */
export type Session = {
  quantites: Record<string, number>;
  cle: string | null;
  /** Mode de paiement choisi pour la commande en cours ; null tant que le magasin n'a rien choisi. */
  paiement: ModePaiement | null;
  /** Dernière commande confirmée, tant que l'écran « Merci » est affiché. */
  merci: (CommandeEnregistree & { differente: boolean }) | null;
};

const VIDE: Session = { quantites: {}, cle: null, paiement: null, merci: null };
const memoire = new Map<string, Session>();
const abonnes = new Set<() => void>();

const nomDe = (idOffre: string, codeMagasin: string) => `bsa:offres:v1:${idOffre}:${codeMagasin}`;

function lire(nom: string): Session {
  const connue = memoire.get(nom);
  if (connue) return connue;
  let session = VIDE;
  try {
    const brut = JSON.parse(window.sessionStorage.getItem(nom) ?? "null") as Partial<Session> | null;
    if (brut && typeof brut === "object") {
      const quantites = Object.entries(brut.quantites ?? {}).filter(([, n]) => Number.isInteger(n) && n > 0);
      session = {
        quantites: Object.fromEntries(quantites),
        cle: typeof brut.cle === "string" ? brut.cle : null,
        paiement: MODES_PAIEMENT.find((mode) => mode === brut.paiement) ?? null,
        merci: brut.merci?.numero && brut.merci.jeton && Array.isArray(brut.merci.lignes) ? brut.merci : null,
      };
    }
  } catch {
    // Stockage indisponible ou illisible : on repart d'un panier vide.
  }
  memoire.set(nom, session);
  return session;
}

function ecrire(nom: string, changements: Partial<Session>) {
  const session = { ...lire(nom), ...changements };
  memoire.set(nom, session);
  try {
    window.sessionStorage.setItem(nom, JSON.stringify(session));
  } catch {
    // Le panier reste en mémoire.
  }
  abonnes.forEach((prevenir) => prevenir());
}

const abonner = (prevenir: () => void) => {
  abonnes.add(prevenir);
  return () => abonnes.delete(prevenir);
};

export function useSession(idOffre: string, codeMagasin: string) {
  const nom = nomDe(idOffre, codeMagasin);
  const session = useSyncExternalStore(abonner, () => lire(nom), () => VIDE);
  return {
    session,
    modifier: (changements: Partial<Session>) => ecrire(nom, changements),
    /** Valeur à l'instant (après une attente, le rendu en cours peut être dépassé). */
    actuelle: () => lire(nom),
  };
}

/** UUID v4, y compris hors HTTPS (test sur téléphone à l'adresse locale du poste), où `randomUUID` n'existe pas. */
export function nouvelleCle(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const octets = crypto.getRandomValues(new Uint8Array(16));
  octets[6] = (octets[6] & 0x0f) | 0x40;
  octets[8] = (octets[8] & 0x3f) | 0x80;
  const hexa = Array.from(octets, (octet) => octet.toString(16).padStart(2, "0")).join("");
  return hexa.replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, "$1-$2-$3-$4-$5");
}
