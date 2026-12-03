"use client";

import { Fragment, useEffect, useRef, type ElementType } from "react";
import { loadGsap } from "@/components/motion/gsap";
import { prefersReducedMotion } from "@/components/motion/smooth-scroll";

/**
 * Texte révélé mot à mot au défilement (GSAP ScrollTrigger, en « scrub »).
 * Sans JavaScript ou en mouvement réduit, le texte est simplement lisible.
 */
export function ScrollWords({
  text,
  as: Tag = "p",
  className,
  id,
}: {
  text: string;
  as?: ElementType;
  className?: string;
  id?: string;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    let cancelled = false;
    let revert: (() => void) | undefined;

    loadGsap().then(({ gsap }) => {
      const element = ref.current;
      if (cancelled || !element) return;
      const ctx = gsap.context(() => {
        // On anime la couleur (et non l'opacité) : même « éteint », chaque mot garde
        // un contraste d'au moins 3:1 (texte de grande taille, WCAG AA).
        const dim = getComputedStyle(element).getPropertyValue("--words-dim").trim() || "#857f9f";
        const full = getComputedStyle(element).color;
        gsap.fromTo(
          element.querySelectorAll("[data-word]"),
          { color: dim },
          {
            color: full,
            ease: "none",
            stagger: 0.1,
            scrollTrigger: {
              trigger: element,
              start: "top 85%",
              end: "bottom 55%",
              scrub: 0.5,
            },
          },
        );
      }, element);
      revert = () => ctx.revert();
    });

    return () => {
      cancelled = true;
      revert?.();
    };
  }, []);

  const words = text.split(" ");
  return (
    <Tag ref={ref} id={id} className={className}>
      {words.map((word, index) => (
        <Fragment key={index}>
          <span data-word>{word}</span>
          {index < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </Tag>
  );
}
