"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { loadGsap } from "@/components/motion/gsap";
import { prefersReducedMotion } from "@/components/motion/smooth-scroll";
import { cn } from "@/lib/utils";

/**
 * Ouverture au défilement : le bloc part d'un cadre en retrait et s'ouvre jusqu'aux bords,
 * comme une porte de conteneur (GSAP ScrollTrigger, en « scrub »).
 */
export function DoorReveal({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    let cancelled = false;
    let revert: (() => void) | undefined;

    loadGsap().then(({ gsap }) => {
      const element = ref.current;
      if (cancelled || !element) return;
      const ctx = gsap.context(() => {
        gsap.fromTo(
          element,
          { clipPath: "inset(7% 4% 7% 4% round 6px)" },
          {
            clipPath: "inset(0% 0% 0% 0% round 0px)",
            ease: "none",
            scrollTrigger: { trigger: element, start: "top 92%", end: "top 30%", scrub: 0.6 },
          },
        );
        const inner = element.querySelector("[data-door-parallax]");
        if (inner) {
          gsap.fromTo(
            inner,
            { yPercent: -6, scale: 1.08 },
            {
              yPercent: 6,
              scale: 1,
              ease: "none",
              scrollTrigger: { trigger: element, start: "top bottom", end: "bottom top", scrub: true },
            },
          );
        }
      }, element);
      revert = () => ctx.revert();
    });

    return () => {
      cancelled = true;
      revert?.();
    };
  }, []);

  return (
    <div ref={ref} className={cn("min-w-0 will-change-[clip-path]", className)}>
      {children}
    </div>
  );
}
