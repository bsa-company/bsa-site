/** Styles partagés des formulaires de devis (Sourcing et Entreprises) : libellés, champs, pastilles. */
export const labelClass = "mb-2 block text-[0.875rem] font-semibold leading-5";

export const controlClass =
  "w-full rounded-field border border-gris-300 bg-white px-4 text-base text-noir placeholder:text-gris-400 transition-[border-color,box-shadow] duration-200 ease-(--ease-bsa) focus:border-noir focus:outline-none focus:ring-3 focus:ring-noir/10 aria-invalid:border-erreur aria-invalid:focus:ring-erreur/10";

/** Pastille de choix (radio ou case à cocher masquée en `peer`) : noire quand elle est cochée. */
export const choicePillClass =
  "flex h-11 cursor-pointer select-none items-center rounded-pill border px-5 text-[0.9375rem] font-semibold transition-colors duration-200 ease-(--ease-bsa) peer-checked:border-noir peer-checked:bg-noir peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-noir";
