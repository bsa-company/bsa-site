"use client";

import { useState } from "react";
import { ajouterCarton, CARTONS_MAX, normaliserQuantite, retirerCarton } from "@/lib/offres/calcul";
import { pluriel } from "@/lib/offres/format";
import { cn } from "@/lib/utils";

const bouton =
  "m-0.5 w-11 shrink-0 rounded-[8px] text-[1.375rem] leading-none transition-colors duration-150 hover:bg-gris-100 aria-disabled:cursor-not-allowed aria-disabled:text-gris-400 aria-disabled:hover:bg-transparent";

/** « – », quantité modifiable au clavier, « + ». La bordure est une ombre intérieure : elle épaissit sans rien décaler. */
export function Selecteur({
  nom,
  minimum,
  cartons,
  onChange,
}: {
  nom: string;
  minimum: number;
  cartons: number;
  onChange: (cartons: number) => void;
}) {
  /** Texte en cours de frappe, tant que le champ n'est pas quitté. */
  const [saisie, setSaisie] = useState<string | null>(null);
  const [rappel, setRappel] = useState(false);
  const affiche = saisie ?? String(cartons);

  const changer = (suivant: number) => {
    setSaisie(null);
    setRappel(false);
    if (suivant !== cartons) onChange(suivant);
  };
  const taper = (texte: string) => {
    const chiffres = texte.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 3);
    setSaisie(chiffres);
    setRappel(false);
    const nombre = Number(chiffres);
    if (nombre === 0 || nombre >= minimum) onChange(nombre);
  };
  const valider = () => {
    if (saisie === null) return;
    const nombre = Number(saisie);
    const permis = normaliserQuantite(nombre, minimum);
    changer(permis);
    setRappel(permis > nombre);
  };

  return (
    <div className="flex flex-col">
      <div
        className={cn(
          "flex h-12 rounded-field bg-white transition-shadow duration-150",
          cartons > 0 ? "shadow-[inset_0_0_0_2px_var(--color-noir)]" : "shadow-[inset_0_0_0_1px_var(--color-gris-400)]",
        )}
      >
        <button
          type="button"
          className={bouton}
          aria-label={`Retirer un carton : ${nom}`}
          aria-disabled={cartons === 0}
          onClick={() => changer(retirerCarton(cartons, minimum))}
        >
          −
        </button>
        <label
          // Un clic n'importe où entre les deux boutons (y compris sur « carton ») sélectionne le nombre, même si le champ
          // a déjà le focus. Un glissé dans le champ garde la sélection de la personne.
          onClick={(evenement) => {
            const champ = evenement.currentTarget.control as HTMLInputElement | null;
            if (!champ || (evenement.target === champ && champ.selectionStart !== champ.selectionEnd)) return;
            champ.focus();
            champ.select();
          }}
          className="flex min-w-0 flex-1 cursor-text items-center justify-center gap-[0.35ch] rounded-field font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-4 has-[:focus-visible]:outline-noir">
          <input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            aria-label={`Nombre de cartons : ${nom}`}
            value={affiche}
            style={{ width: `${Math.max(1, affiche.length)}ch` }}
            className="h-12 bg-transparent text-right text-base tabular-nums outline-none"
            onFocus={(evenement) => evenement.target.select()}
            onChange={(evenement) => taper(evenement.target.value)}
            onBlur={valider}
            onKeyDown={(evenement) => {
              if (evenement.key === "Enter") valider();
              if (evenement.key !== "ArrowUp" && evenement.key !== "ArrowDown") return;
              evenement.preventDefault();
              changer(evenement.key === "ArrowUp" ? ajouterCarton(cartons, minimum) : retirerCarton(cartons, minimum));
            }}
          />
          <span aria-hidden="true">{Number(affiche) > 1 ? "cartons" : "carton"}</span>
        </label>
        <button
          type="button"
          className={bouton}
          aria-label={`Ajouter un carton : ${nom}`}
          aria-disabled={cartons >= CARTONS_MAX}
          onClick={() => changer(ajouterCarton(cartons, minimum))}
        >
          +
        </button>
      </div>
      <div role="status" className="min-h-7 pt-2 type-small">
        {rappel && <p>Minimum {pluriel(minimum, "carton")}</p>}
      </div>
    </div>
  );
}
