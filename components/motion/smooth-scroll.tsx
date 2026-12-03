"use client";

import { useEffect, useSyncExternalStore } from "react";
import type Lenis from "lenis";

/* Petit magasin global : une seule instance Lenis pour tout le site. */
let instance: Lenis | null = null;
const listeners = new Set<() => void>();

function setInstance(next: Lenis | null) {
  instance = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Instance Lenis courante (null si mouvement réduit ou pas encore prête). */
export function useLenis() {
  return useSyncExternalStore(
    subscribe,
    () => instance,
    () => null,
  );
}

export function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Défilement fluide (Lenis). Désactivé si l'utilisateur préfère moins d'animations.
 * Lenis défile la fenêtre nativement : GSAP ScrollTrigger et les ancres continuent de fonctionner.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (prefersReducedMotion()) return;
    let cancelled = false;
    let lenis: Lenis | null = null;

    import("lenis").then(({ default: LenisCtor }) => {
      if (cancelled) return;
      const headerHeight =
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) * 16 || 72;
      lenis = new LenisCtor({
        autoRaf: true,
        lerp: 0.11,
        anchors: { offset: -headerHeight },
        prevent: (node) => node.closest("[data-lenis-prevent]") !== null,
      });
      setInstance(lenis);
    });

    return () => {
      cancelled = true;
      lenis?.destroy();
      setInstance(null);
    };
  }, []);

  return null;
}
