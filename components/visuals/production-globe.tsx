"use client";

import { useEffect, useRef, useState } from "react";
import type { Globe } from "cobe";
import { prefersReducedMotion } from "@/components/motion/smooth-scroll";
import { cn } from "@/lib/utils";

/*
 * Globe de production (France, Espagne, Portugal).
 * Adapté du composant 21st.dev « COBE Globe » (shuding) : même moteur cobe 2,
 * repères et arcs, glisser pour tourner avec inertie. Repris pour BSA :
 * centré sur l'Europe de l'Ouest (il oscille au lieu de tourner sur lui-même),
 * couleurs de la marque, arcs qui se tracent vers la France, chargé seulement
 * quand il entre dans l'écran (aucun coût au chargement de la page).
 */

type Placement = "top" | "left" | "right";
type Country = { id: string; label: string; location: [number, number]; size: number; placement: Placement };

const PLACEMENT: Record<Placement, React.CSSProperties> = {
  top: { bottom: "anchor(top)", left: "anchor(center)", translate: "-50% -8px" },
  left: { right: "anchor(left)", top: "anchor(center)", translate: "-8px -50%" },
  right: { left: "anchor(right)", top: "anchor(center)", translate: "8px -50%" },
};

const FRANCE: [number, number] = [46.6, 2.4];

// Orientation qui place l'Europe de l'Ouest face à nous (réglée à l'œil sur cobe 2).
const FOCUS_PHI = 4.93;
const FOCUS_THETA = 0.86;

export function ProductionGlobe({
  countries,
  label,
  className,
}: {
  countries: { fr: string; es: string; pt: string };
  label: string;
  className?: string;
}) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [anchors, setAnchors] = useState(false);

  const markers: Country[] = [
    { id: "fr", label: countries.fr, location: FRANCE, size: 0.085, placement: "top" },
    { id: "es", label: countries.es, location: [40.2, -3.7], size: 0.05, placement: "right" },
    { id: "pt", label: countries.pt, location: [39.7, -8.1], size: 0.045, placement: "left" },
  ];

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const canvas = canvasRef.current;
    if (!wrapper || !canvas) return;

    let globe: Globe | null = null;
    let frame = 0;
    let disposed = false;
    const reduce = prefersReducedMotion();

    // Glisser pour tourner (repris du composant 21st.dev, simplifié)
    let dragStart: number | null = null;
    let dragOffset = 0;
    let phiOffset = 0;
    let velocity = 0;
    let lastX = 0;

    const onPointerDown = (event: PointerEvent) => {
      dragStart = event.clientX;
      lastX = event.clientX;
      canvas.style.cursor = "grabbing";
    };
    const onPointerMove = (event: PointerEvent) => {
      if (dragStart === null) return;
      dragOffset = (event.clientX - dragStart) / 260;
      velocity = Math.max(-0.08, Math.min(0.08, (event.clientX - lastX) / 260));
      lastX = event.clientX;
    };
    const onPointerUp = () => {
      if (dragStart === null) return;
      phiOffset += dragOffset;
      dragOffset = 0;
      dragStart = null;
      canvas.style.cursor = "grab";
    };

    const arcs = markers
      .filter((marker) => marker.id !== "fr")
      .map((marker) => ({ id: `arc-${marker.id}`, from: marker.location, to: FRANCE, progress: 0 }));
    let startTime = 0;

    const render = (now: number) => {
      const elapsed = (now - startTime) / 1000;
      if (dragStart === null) {
        phiOffset += velocity;
        velocity *= 0.94;
        // Retour doux vers l'Europe après un glisser
        phiOffset *= 0.985;
      }
      const sway = reduce ? 0 : Math.sin(elapsed * 0.3) * 0.14;
      const progress = reduce ? 1 : Math.min(1, Math.max(0, (elapsed - 0.6) / 1.6));
      globe?.update({
        phi: FOCUS_PHI + sway + phiOffset + dragOffset,
        arcs: arcs.map((arc) => ({ ...arc, progress })),
      });
      frame = requestAnimationFrame(render);
    };

    const play = () => {
      if (!frame) frame = requestAnimationFrame(render);
    };
    const pause = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };

    const create = async () => {
      const { default: createGlobe } = await import("cobe");
      if (disposed || globe) return;
      const width = canvas.offsetWidth;
      if (!width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      globe = createGlobe(canvas, {
        devicePixelRatio: dpr,
        width: width * dpr,
        height: width * dpr,
        phi: FOCUS_PHI,
        theta: FOCUS_THETA,
        dark: 0,
        diffuse: 1.4,
        mapSamples: 14000,
        mapBrightness: 7,
        mapBaseBrightness: 0.02,
        baseColor: [0.94, 0.94, 0.93],
        markerColor: [0.05, 0.06, 0.07],
        glowColor: [0.93, 0.93, 0.91],
        arcColor: [0.35, 0.36, 0.38],
        arcWidth: 0.6,
        arcHeight: 0.18,
        markerElevation: 0.01,
        opacity: 0.92,
        markers: markers.map(({ id, location, size }) => ({ id, location, size })),
        arcs,
      });
      startTime = performance.now();
      setReady(true);
      setAnchors(CSS.supports("anchor-name: --a"));
      play();
    };

    // Chargé et animé seulement quand il est visible
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          if (globe) play();
          else void create();
        } else {
          pause();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(wrapper);

    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerup", onPointerUp, { passive: true });

    return () => {
      disposed = true;
      observer.disconnect();
      cancelAnimationFrame(frame);
      globe?.destroy();
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
    // Les repères sont stables pour une langue donnée.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={wrapperRef} className={cn("relative aspect-square select-none", className)}>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={label}
        className={cn(
          "size-full cursor-grab rounded-full transition-opacity duration-1000 [touch-action:pan-y]",
          ready ? "opacity-100" : "opacity-0",
        )}
      />
      {anchors &&
        markers.map((marker) => (
          <span
            key={marker.id}
            aria-hidden="true"
            className="pointer-events-none absolute whitespace-nowrap rounded-[6px] bg-encre px-2 py-1 text-[0.75rem] font-semibold text-white transition-opacity duration-700"
            style={
              {
                positionAnchor: `--cobe-${marker.id}`,
                ...PLACEMENT[marker.placement],
                opacity: `var(--cobe-visible-${marker.id}, 0)`,
              } as React.CSSProperties
            }
          >
            {marker.label}
          </span>
        ))}
    </div>
  );
}
