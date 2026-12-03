"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Apparition des sections au défilement (règle A8) : ajoute `.is-revealed` aux éléments
 * `[data-reveal]` quand ils entrent dans l'écran, une seule fois. Le style (fondu + montée de
 * 16 px, 500 ms, enfants décalés de 60 ms) est dans app/globals.css. Rien à faire si
 * l'utilisateur préfère moins d'animations (le CSS ne masque alors rien).
 */
export function RevealObserver() {
  const pathname = usePathname();

  useEffect(() => {
    const targets = document.querySelectorAll<HTMLElement>("[data-reveal]:not(.is-revealed)");
    if (!targets.length) return;
    if (!("IntersectionObserver" in window)) {
      targets.forEach((target) => target.classList.add("is-revealed"));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-revealed");
          observer.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [pathname]);

  return null;
}
