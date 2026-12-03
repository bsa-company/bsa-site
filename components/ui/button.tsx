import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

/**
 * Boutons BSA (base shadcn/ui).
 * - `noir`         : bouton principal, encre pleine.
 * - `contour`      : contour gris 1,5 px sur fond clair.
 * - `blanc`        : blanc plein, sur photo ou fond sombre.
 * - `contourBlanc` : contour blanc, sur photo ou fond sombre.
 */
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md font-sans font-semibold transition-[background-color,color,box-shadow,border-color,transform] duration-200 ease-(--ease-carte) outline-none select-none disabled:pointer-events-none disabled:opacity-50 active:translate-y-px [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        noir: "bg-encre text-white hover:bg-[#2a2c33]",
        contour:
          "bg-transparent text-encre shadow-[inset_0_0_0_1.5px_var(--color-trait-fort)] hover:shadow-[inset_0_0_0_1.5px_var(--color-encre)]",
        blanc: "bg-white text-encre hover:bg-[#ececE7]",
        contourBlanc:
          "bg-transparent text-white shadow-[inset_0_0_0_1.5px_rgb(255_255_255/0.55)] hover:bg-white/10 hover:shadow-[inset_0_0_0_1.5px_#fff]",
      },
      size: {
        sm: "h-9 px-3.5 text-[0.8125rem]",
        md: "h-10 px-4 text-[0.84375rem]",
        lg: "h-[2.9375rem] px-[1.375rem] text-[0.9375rem]",
      },
    },
    defaultVariants: {
      variant: "noir",
      size: "lg",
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
