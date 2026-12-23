import { useEffect, useRef, useSyncExternalStore } from "react";
import { allerA } from "./lien";

/** Appels de /gestion depuis le navigateur, nombre de commandes à traiter, actualisation. */
export type Reponse<T = object> = ({ ok: true } & T) | { ok: false; erreur: string; statut?: string };

async function appeler<T>(url: string, options: RequestInit, delai: number): Promise<Reponse<T>> {
  try {
    const reponse = await fetch(url, { ...options, signal: AbortSignal.timeout(delai) });
    if (reponse.status === 401) {
      // Session expirée ou mot de passe changé. Les saisies du formulaire sont gardées dans l'onglet.
      allerA(`/gestion/connexion?suite=${encodeURIComponent(window.location.pathname)}`);
      return { ok: false, erreur: "session" };
    }
    const corps = await reponse.json();
    return corps && typeof corps === "object" && "ok" in corps ? corps : { ok: false, erreur: "serveur" };
  } catch {
    return { ok: false, erreur: "reseau" };
  }
}
export const lire = <T>(url: string) => appeler<T>(url, { cache: "no-store" }, 30_000);
export const ecrire = <T = object>(url: string, corps: object) =>
  appeler<T>(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }, 62_000);

/** Commandes à traiter : dernière valeur connue, gardée d'une page à l'autre. */
const CLE = "bsa:gestion:a-traiter";
const abonnes = new Set<() => void>();
let connu: number | null = null;
const valeur = () => {
  if (connu === null) {
    try {
      connu = Number(window.sessionStorage.getItem(CLE)) || 0;
    } catch {
      connu = 0;
    }
  }
  return connu;
};
export function noterATraiter(nombre: number) {
  connu = Math.max(0, nombre);
  try {
    window.sessionStorage.setItem(CLE, String(connu));
  } catch {
    // Le nombre reste en mémoire.
  }
  abonnes.forEach((prevenir) => prevenir());
}
export const aTraiterConnu = valeur;
const abonner = (prevenir: () => void) => {
  abonnes.add(prevenir);
  return () => abonnes.delete(prevenir);
};
export const useATraiter = () => useSyncExternalStore(abonner, valeur, () => 0);

/** Au retour sur la page, puis toutes les 40 secondes tant qu'elle est visible. */
export function useActualisation(actualiser: () => void) {
  const derniere = useRef(actualiser);
  useEffect(() => {
    derniere.current = actualiser;
  });
  useEffect(() => {
    const siVisible = () => document.visibilityState === "visible" && derniere.current();
    const auRetour = (evenement: PageTransitionEvent) => evenement.persisted && siVisible();
    const minuteur = window.setInterval(siVisible, 40_000);
    document.addEventListener("visibilitychange", siVisible);
    window.addEventListener("pageshow", auRetour);
    return () => {
      window.clearInterval(minuteur);
      document.removeEventListener("visibilitychange", siVisible);
      window.removeEventListener("pageshow", auRetour);
    };
  }, []);
}

const jamais = () => () => {};
/** Faux pendant le rendu du serveur : pour ce qui dépend du stockage de l'onglet. */
export const useNavigateur = () => useSyncExternalStore(jamais, () => true, () => false);
