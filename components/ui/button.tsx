import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * Boutons BSA (règle A6 de CLAUDE.md).
 * Hauteur 52 px en mobile, 48 px à partir de 768 px ; padding horizontal 22 px ; texte 15 px, 600.
 * Transitions 200 ms cubic-bezier(0.2, 0.8, 0.2, 1). Focus : anneau 2 px décalé de 2 px,
 * couleur de l'ambiance (`--focus` : noir sur fond clair, blanc sur fond sombre).
 *
 * - `principal`         : fond clair — fond noir, texte blanc ; survol gris 800.
 * - `secondaire`        : fond clair — contour noir 1 px ; survol fond noir, texte blanc.
 * - `principalSombre`   : fond sombre — fond blanc, texte noir ; survol gris 200.
 * - `secondaireSombre`  : fond sombre — contour blanc à 40 % ; survol contour blanc 100 %.
 *
 * Icône flèche : lui donner la classe `arrow-slide` (16 px, glisse de 4 px au survol).
 */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-field border font-sans text-[0.9375rem] font-semibold leading-none transition-[background-color,color,border-color] duration-200 ease-(--ease-bsa) select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--focus) disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        principal: "border-noir bg-noir text-white hover:border-gris-800 hover:bg-gris-800",
        secondaire: "border-noir bg-transparent text-noir hover:bg-noir hover:text-white",
        principalSombre: "border-white bg-white text-noir hover:border-gris-200 hover:bg-gris-200",
        secondaireSombre: "border-white/40 bg-transparent text-white hover:border-white",
      },
      size: {
        /** Taille standard : 52 px (mobile) → 48 px (≥ 768 px). */
        standard: "h-[52px] px-[22px] md:h-12",
        /** Bouton compact de l'en-tête mobile : 44 px (zone tactile minimale). */
        compact: "h-11 px-4",
        /** Bouton carré (icône seule) : 48 × 48. */
        icone: "size-12 px-0",
      },
    },
    defaultVariants: {
      variant: "principal",
      size: "standard",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot.Root : "button";

  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size, className }))} {...props} />;
}

export { Button, buttonVariants };
