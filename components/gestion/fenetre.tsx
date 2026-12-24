"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const boutonRouge = "border-erreur bg-erreur hover:border-erreur hover:bg-white hover:text-erreur";

/** Fenêtre de confirmation du site (élément `dialog` natif : Échap, focus gardé dedans). Montée = ouverte. */
export function Fenetre({
  titre,
  children,
  confirmer,
  annuler,
  onConfirmer,
  onFermer,
  onAnnuler = onFermer,
  desactive = false,
  danger = false,
  large = false,
}: {
  titre: string;
  children?: ReactNode;
  confirmer: string;
  annuler: string;
  onConfirmer: () => void;
  /** Échap ou clic à côté. */
  onFermer: () => void;
  /** Second bouton, s'il ne fait pas que fermer. */
  onAnnuler?: () => void;
  desactive?: boolean;
  /** Bouton rouge. */
  danger?: boolean;
  large?: boolean;
}) {
  const fenetre = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const element = fenetre.current;
    const origine = document.activeElement as HTMLElement | null;
    element?.showModal();
    element?.querySelector("h2")?.focus();
    return () => {
      element?.close();
      origine?.focus?.();
    };
  }, []);
  return (
    <dialog
      ref={fenetre}
      aria-labelledby={id}
      onCancel={(evenement) => {
        evenement.preventDefault();
        onFermer();
      }}
      onClick={(evenement) => evenement.target === evenement.currentTarget && onFermer()}
      className={cn("m-auto w-[calc(100%-32px)] rounded-card bg-white text-noir backdrop:bg-noir/60", large ? "max-w-[560px]" : "max-w-[440px]")}
    >
      <div className="p-5 md:p-6">
        <h2 id={id} tabIndex={-1} className="font-display text-[1.375rem] font-bold leading-7 outline-none">
          {titre}
        </h2>
        {children && <div className="mt-2 text-gris-600">{children}</div>}
        <div className="mt-6 grid gap-3">
          <Button className={cn("h-[52px] md:h-[52px]", danger && boutonRouge)} disabled={desactive} onClick={onConfirmer}>
            {confirmer}
          </Button>
          <Button variant="secondaire" className="h-[52px] md:h-[52px]" onClick={onAnnuler}>
            {annuler}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
