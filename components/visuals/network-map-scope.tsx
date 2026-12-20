"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { prefersReducedMotion } from "@/components/motion/smooth-scroll";

/** Écart entre le bas de la pastille et le point d'ancrage du pays (px). */
const TIP_GAP = 6;

/**
 * Zone des cartes « Un réseau international » (cartes + liste des pays), côté navigateur :
 * - apparition : les pays passent du gris au noir quand les cartes entrent dans l'écran, la carte A puis la carte B
 *   (rien si l'utilisateur préfère moins d'animations, ni si les cartes sont déjà visibles au chargement) ;
 * - survol à la souris, ou toucher, d'un pays (liste ou carte) : `data-hover` sur tous ses éléments `[data-country]`
 *   et pastille de son nom sur sa carte, au-dessus de son point d'ancrage, recalée pour ne jamais sortir de la carte.
 *   Toucher : un tap sur un pays le met en avant ; un second tap sur lui, ou un tap ailleurs, l'efface.
 * Le SVG reste rendu côté serveur : aucun tracé dans le JavaScript.
 */
export function NetworkMapScope({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    const group = root?.querySelector<HTMLElement>("[data-map-group]");
    if (!root || !group) return;

    // --- Apparition au défilement ---
    let observer: IntersectionObserver | null = null;
    const box = group.getBoundingClientRect();
    const visible = box.top < window.innerHeight && box.bottom > 0;
    if (!prefersReducedMotion() && !visible && "IntersectionObserver" in window) {
      group.dataset.mapState = "attente";
      observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          // Une image plus tard, pour que la transition parte bien du gris.
          requestAnimationFrame(() => {
            group.dataset.mapState = "visible";
          });
          observer?.disconnect();
        },
        { threshold: 0.35 },
      );
      observer.observe(group);
    }

    // --- Pastille du nom : au-dessus du point d'ancrage du pays, dans les limites de la carte ---
    const placeTip = (code: string) => {
      const country = root.querySelector<SVGUseElement>(`[data-map] use[data-country="${code}"][data-anchor-x]`);
      const map = country?.closest<HTMLElement>("[data-map]");
      const svg = map?.querySelector("svg");
      const tip = map?.querySelector<HTMLElement>("[data-map-tip]");
      if (!country || !map || !svg || !tip) return;
      const name = root.querySelector(`li[data-country="${code}"] [data-name]`)?.textContent ?? "";
      if (tip.textContent !== name) tip.textContent = name;
      // Cadre (viewBox) centré dans la boîte, à l'échelle qui le fait tenir entier (« meet »).
      const { width, height } = map.getBoundingClientRect();
      const frame = svg.viewBox.baseVal;
      const scale = Math.min(width / frame.width, height / frame.height);
      const x = (width - frame.width * scale) / 2 + Number(country.dataset.anchorX) * scale;
      const y = (height - frame.height * scale) / 2 + Number(country.dataset.anchorY) * scale;
      const tipWidth = tip.offsetWidth;
      const tipHeight = tip.offsetHeight;
      const left = Math.min(Math.max(x - tipWidth / 2, 0), width - tipWidth);
      const top = Math.min(Math.max(y - tipHeight - TIP_GAP, 0), height - tipHeight);
      tip.style.translate = `${Math.round(left)}px ${Math.round(top)}px`;
      tip.dataset.visible = "";
      tip.dataset.country = code;
    };

    // --- Survol croisé liste ↔ cartes ---
    let current: string | null = null;
    const set = (code: string | null) => {
      if (code === current) return;
      root.querySelectorAll("[data-hover]").forEach((element) => element.removeAttribute("data-hover"));
      root.querySelectorAll<HTMLElement>("[data-map-tip][data-visible]").forEach((tip) => {
        if (tip.dataset.country !== code) delete tip.dataset.visible;
      });
      if (code) {
        root.querySelectorAll(`[data-country="${code}"]`).forEach((element) => element.setAttribute("data-hover", ""));
        placeTip(code);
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
    const onDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse") return;
      const code = countryOf(event);
      set(code === current ? null : code);
    };
    const onOutside = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && !root.contains(event.target as Node)) set(null);
    };
    // La boîte des cartes change de taille (rotation, fenêtre) : la pastille affichée suit son pays.
    const resize = new ResizeObserver(() => {
      if (current) placeTip(current);
    });
    resize.observe(group);
    root.addEventListener("pointerover", onOver);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointerdown", onDown);
    document.addEventListener("pointerdown", onOutside);

    return () => {
      observer?.disconnect();
      resize.disconnect();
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
