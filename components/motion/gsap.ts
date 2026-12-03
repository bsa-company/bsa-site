"use client";

/**
 * GSAP + ScrollTrigger chargés à la demande (hors du bundle initial).
 * Réservés à la narration au défilement ; les interactions d'interface utilisent Motion ou CSS.
 */
export async function loadGsap() {
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([
    import("gsap"),
    import("gsap/ScrollTrigger"),
  ]);
  gsap.registerPlugin(ScrollTrigger);
  return { gsap, ScrollTrigger };
}
