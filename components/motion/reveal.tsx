"use client";

import { useLayoutEffect } from "react";
import { usePathname } from "next/navigation";

/** État posé sur un bloc `[data-reveal]` (styles dans app/globals.css, A8). Sans attribut : bloc visible. */
const STATE = "data-reveal-state";
/** Durée de l'apparition (500 ms) + plus long décalage des enfants (540 ms) : ensuite, l'attribut est retiré. */
const DONE_AFTER = 1100;

/**
 * Apparition des sections au défilement (règle A8, revue en session 5) : fondu + montée de 16 px, 500 ms, enfants
 * décalés de 60 ms, une seule fois.
 *
 * Rien n'est masqué par défaut (ni par le serveur, ni sans JavaScript, ni si le script est lent) : au démarrage, le
 * script ne met « en attente » (`data-reveal-state="attente"`) que les blocs encore SOUS l'écran. Ensuite :
 * - un bloc qui entre dans l'écran (seuil bas : `rootMargin` −10 % en bas, `threshold` 0) apparaît en fondu ;
 * - un bloc déjà au-dessus de l'écran (saut avec « Fin », ancre, défilement rapide) est affiché tout de suite, sans
 *   animation — vérifié à chaque défilement, car l'IntersectionObserver ne voit pas un bloc qu'un saut a enjambé ;
 * - l'arrivée par une ancre (#devis, #contact) affiche immédiatement la section ciblée et tout ce qui la précède ;
 * - un bloc ajouté plus tard (contenu diffusé dans un Suspense) n'a pas d'attribut : il est visible.
 * Mouvement réduit : rien n'est mis en attente.
 */
export function RevealObserver() {
  const pathname = usePathname();

  useLayoutEffect(() => {
    if (!("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const pending = new Set<HTMLElement>();
    const timers = new Set<number>();

    const show = (element: HTMLElement, animate: boolean) => {
      if (!pending.delete(element)) return;
      observer.unobserve(element);
      if (!animate) {
        element.removeAttribute(STATE);
        return;
      }
      element.setAttribute(STATE, "visible");
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        element.removeAttribute(STATE);
      }, DONE_AFTER);
      timers.add(timer);
    };

    /** Section ciblée par l'ancre : elle, ses blocs, et tout ce qui la précède dans la page. */
    const revealUpTo = (hash: string) => {
      const id = decodeURIComponent(hash.replace(/^#/, ""));
      const target = id ? document.getElementById(id) : null;
      if (!target) return;
      for (const element of [...pending]) {
        const before = element.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING;
        if (before || element.contains(target) || target.contains(element)) show(element, false);
      }
    };

    /** Blocs déjà atteints : au-dessus de l'écran → tout de suite ; dans l'écran → en fondu. */
    const sweep = () => {
      const line = window.innerHeight * 0.9;
      for (const element of [...pending]) {
        const rect = element.getBoundingClientRect();
        if (rect.bottom <= 0) show(element, false);
        else if (rect.top < line) show(element, true);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const element = entry.target as HTMLElement;
          if (entry.isIntersecting) show(element, true);
          else if (entry.boundingClientRect.bottom <= 0) show(element, false);
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0 },
    );

    // Mise en attente : uniquement les blocs entièrement sous la ligne des 90 % de l'écran (ce qui est déjà visible,
    // ou au-dessus, reste affiché tel quel), hors section ciblée par l'ancre et ce qui la précède.
    const line = window.innerHeight * 0.9;
    for (const element of document.querySelectorAll<HTMLElement>("[data-reveal]")) {
      if (element.hasAttribute(STATE)) continue;
      if (element.getBoundingClientRect().top < line) continue;
      element.setAttribute(STATE, "attente");
      pending.add(element);
    }
    revealUpTo(window.location.hash);
    pending.forEach((element) => observer.observe(element));

    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        sweep();
      });
    };
    const onHashChange = () => revealUpTo(window.location.hash);
    // Lien vers une ancre de la page (ex. « Demander un devis » → #devis) : la cible est affichée avant le défilement.
    const onClick = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest?.("a[href*='#']");
      if (!(link instanceof HTMLAnchorElement)) return;
      const url = new URL(link.href, window.location.href);
      if (url.pathname === window.location.pathname && url.hash) revealUpTo(url.hash);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    window.addEventListener("hashchange", onHashChange);
    document.addEventListener("click", onClick, true);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("hashchange", onHashChange);
      document.removeEventListener("click", onClick, true);
      if (frame) window.cancelAnimationFrame(frame);
      timers.forEach((timer) => window.clearTimeout(timer));
      // Changement de page : rien ne doit rester masqué.
      pending.forEach((element) => element.removeAttribute(STATE));
      document.querySelectorAll(`[${STATE}]`).forEach((element) => element.removeAttribute(STATE));
    };
  }, [pathname]);

  return null;
}
