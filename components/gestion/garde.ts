import { useEffect, useRef, useState } from "react";

/**
 * Quitter avec des changements : fenêtre du site, jamais l'alerte du navigateur. Couvre les liens, « Se déconnecter »
 * (`data-depart`) et le bouton Retour. Recharger ou fermer l'onglet ne demande rien : la saisie est gardée.
 */
export function useGarde(active: boolean, avantDepart: () => void) {
  const [ouverte, setOuverte] = useState(false);
  const actif = useRef(active);
  const suite = useRef<() => void>(() => {});
  const posee = useRef(false);

  useEffect(() => {
    actif.current = active;
    // Une entrée d'historique en plus : le premier Retour reste sur la page.
    if (active && !posee.current) {
      posee.current = true;
      window.history.pushState(window.history.state, "");
    }
  }, [active]);

  useEffect(() => {
    const auClic = (evenement: MouseEvent) => {
      if (!actif.current || evenement.metaKey || evenement.ctrlKey || evenement.shiftKey) return;
      const cible = (evenement.target as Element).closest<HTMLElement>("a[href]:not([target]), [data-depart]");
      if (!cible) return;
      evenement.preventDefault();
      evenement.stopPropagation();
      suite.current = () => cible.click();
      setOuverte(true);
    };
    const auRetour = () => {
      if (!posee.current) return;
      if (!actif.current) {
        // Changements annulés entre-temps : l'entrée en plus ne doit pas coûter un second appui.
        window.history.back();
        return;
      }
      window.history.pushState(window.history.state, "");
      suite.current = () => window.history.go(-2);
      setOuverte(true);
    };
    document.addEventListener("click", auClic, true);
    window.addEventListener("popstate", auRetour);
    return () => {
      document.removeEventListener("click", auClic, true);
      window.removeEventListener("popstate", auRetour);
    };
  }, []);

  return {
    ouverte,
    rester: () => setOuverte(false),
    quitter: () => {
      actif.current = false;
      posee.current = false;
      avantDepart();
      setOuverte(false);
      suite.current();
    },
  };
}
