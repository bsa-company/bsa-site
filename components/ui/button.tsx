import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * Bouton BSA (base shadcn/ui, adaptée à la DA).
 * - `solid`  : aplat de l'accent de l'univers (indigo, kraft ou orchidée selon data-theme).
 * - `frame`  : le cadre du logo, filet en dégradé. Signature de la marque.
 * - `ghost`  : texte seul, souligné en dégradé au survol.
 * - `inverse`: blanc sur fond sombre / encre sur fond clair.
 */
const buttonVariants = cva(
  "group/button relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xs font-sans font-medium tracking-[0.005em] transition-[background-color,color,box-shadow,transform] duration-300 ease-(--ease-sortie) outline-none select-none disabled:pointer-events-none disabled:opacity-50 active:translate-y-px [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        solid:
          "bg-tint text-primary-foreground shadow-[0_1px_0_rgb(255_255_255/0.18)_inset] hover:brightness-110 hover:shadow-[0_10px_24px_-12px_var(--accent)]",
        frame: "frame text-fg hover:bg-[color-mix(in_oklab,var(--accent)_10%,transparent)]",
        ghost: "link-trace rounded-none px-0 text-fg",
        inverse: "bg-fg text-[var(--bg)] hover:bg-[color-mix(in_oklab,var(--fg)_88%,var(--accent))]",
      },
      size: {
        sm: "h-9 px-3.5 type-small",
        md: "h-11 px-5 type-small",
        lg: "h-13 px-7 type-body",
      },
    },
    compoundVariants: [{ variant: "ghost", className: "h-auto px-0" }],
    defaultVariants: {
      variant: "solid",
      size: "md",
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

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
