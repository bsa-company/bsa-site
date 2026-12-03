"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { prefersReducedMotion } from "@/components/motion/smooth-scroll";
import { cn } from "@/lib/utils";

/*
 * Compteur mécanique : chaque chiffre est un tambour qui tourne derrière sa fenêtre,
 * comme un compteur de camion ou un tableau des départs. Inspiré du composant
 * 21st.dev « Mechanical Odometer » (cipriantitire), réécrit en CSS pur pour BSA.
 * Le rendu serveur affiche directement la valeur finale (lisible sans JavaScript).
 */

const TURNS = 2; // tours complets avant de s'arrêter sur le bon chiffre

function useRollOnView<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [state, setState] = useState<"final" | "armed" | "rolling">("final");

  useEffect(() => {
    const element = ref.current;
    if (!element || prefersReducedMotion()) return;

    // Déjà visible au chargement : on laisse la valeur finale.
    const rect = element.getBoundingClientRect();
    if (rect.top < window.innerHeight && rect.bottom > 0) return;

    const arm = requestAnimationFrame(() => setState("armed"));
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setState("rolling");
          observer.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    observer.observe(element);
    return () => {
      cancelAnimationFrame(arm);
      observer.disconnect();
    };
  }, []);

  return { ref, state };
}

export function Odometer({
  value,
  suffix,
  label,
  className,
}: {
  value: number;
  suffix?: string;
  /** Texte lu par les lecteurs d'écran (ex. « Plus de 20 »). */
  label: string;
  className?: string;
}) {
  const { ref, state } = useRollOnView<HTMLSpanElement>();
  const digits = String(value).split("").map(Number);

  return (
    <span ref={ref} className={cn("inline-flex items-start", className)}>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="flex">
        {digits.map((digit, index) => {
          const steps = TURNS * 10 + digit;
          const offset = state === "armed" ? 0 : steps;
          return (
            <span
              key={index}
              className="relative inline-block h-[1lh] overflow-hidden"
              style={{ width: "0.62em" }}
            >
              <span
                className="absolute left-0 top-0 flex w-full flex-col items-center"
                style={
                  {
                    translate: `0 calc(${-offset} * 1lh)`,
                    transition:
                      state === "rolling"
                        ? `translate ${1.7 + index * 0.35}s cubic-bezier(0.2, 0.75, 0.15, 1.02) ${index * 0.08}s`
                        : "none",
                  } as CSSProperties
                }
              >
                {Array.from({ length: steps + 1 }, (_, i) => (
                  <span key={i} className="block h-[1lh]">
                    {i % 10}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
      {suffix && (
        <span aria-hidden="true" className="block h-[1lh] whitespace-pre">
          {suffix}
        </span>
      )}
    </span>
  );
}

/** Même mécanique pour un mot : le tambour tourne d'une face vide jusqu'au mot. */
export function DrumWord({ word, className }: { word: string; className?: string }) {
  const { ref, state } = useRollOnView<HTMLSpanElement>();
  const armed = state === "armed";
  return (
    <span ref={ref} className={cn("relative inline-block h-[1lh] overflow-hidden align-bottom", className)}>
      <span
        className="block"
        style={{
          translate: armed ? "0 105%" : "0 0",
          transition: state === "rolling" ? "translate 1.3s cubic-bezier(0.2, 0.75, 0.15, 1.04) 0.15s" : "none",
        }}
      >
        {word}
      </span>
    </span>
  );
}
