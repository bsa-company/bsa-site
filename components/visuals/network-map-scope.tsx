"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { prefersReducedMotion } from "@/components/motion/smooth-scroll";

/**
 * Zone de la carte « Un réseau international » (carte + liste des pays), côté navigateur :
 * - apparition : les pays passent du gris au noir quand la carte entre dans l'écran (rien si
 *   l'utilisateur préfère moins d'animations, ni si la carte est déjà visible au chargement) ;
 * - survol à la souris, ou toucher (session 10), d'un pays (liste, carte, pastille, repère) : `data-hover` sur tous
 *   ses éléments `[data-country]`.
 * Le SVG reste rendu côté serveur : aucun tracé dans le JavaScript.
 */
export function NetworkMapScope({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    const map = root?.querySelector<HTMLElement>("[data-map]");
    if (!root || !map) return;

    // --- Apparition au défilement ---
    let observer: IntersectionObserver | null = null;
    const box = map.getBoundingClientRect();
    const visible = box.top < window.innerHeight && box.bottom > 0;
    if (!prefersReducedMotion() && !visible && "IntersectionObserver" in window) {
      map.dataset.mapState = "attente";
      observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          // Une image plus tard, pour que la transition parte bien du gris.
          requestAnimationFrame(() => {
            map.dataset.mapState = "visible";
          });
          observer?.disconnect();
        },
        { threshold: 0.35 },
      );
      observer.observe(map);
    }

    // --- Survol croisé liste ↔ carte (souris) ---
    let current: string | null = null;
    const set = (code: string | null) => {
      if (code === current) return;
      root.querySelectorAll("[data-hover]").forEach((element) => element.removeAttribute("data-hover"));
      if (code) {
        root.querySelectorAll(`[data-country="${code}"]`).forEach((element) => element.setAttribute("data-hover", ""));
      }
      current = code;
    };
    const countryOf = (event: PointerEvent) =>
      (event.target as Element).closest<HTMLElement | SVGElement>("[data-country]")?.dataset.country ?? null;
    const onOver = (event: PointerEvent) => {
      if (event.pointerType === "mouse") set(countryOf(event));
    };
    const onLeave = (event: PointerEvent) => {
      if (event.pointerType === "mouse") set(null);
    };
    // --- Toucher (doigt, stylet, session 10) : un tap sur un pays (carte, pastille, repère ou liste) le met en avant ;
    // un second tap sur lui, ou un tap ailleurs, l'efface ---
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse") return;
      const code = countryOf(event);
      set(code === current ? null : code);
    };
    const onOutside = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && !root.contains(event.target as Node)) set(null);
    };
    root.addEventListener("pointerover", onOver);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerdown", onOutside);

    return () => {
      observer?.disconnect();
      root.removeEventListener("pointerover", onOver);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointerdown", onDown);
      document.removeEventListener("pointerdown", onOutside);
    };
  }, []);

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
