"use client";

import { useId, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export type AccordionItem = { q: string; a: ReactNode };

/**
 * Accordéon de FAQ (règle D9) : une seule question ouverte à la fois, icône « + » qui tourne
 * en « × », transition de hauteur de 250 ms. Les réponses restent dans le HTML (référencement) ;
 * fermées, elles sont `inert` (ni focus ni lecture d'écran).
 */
export function Accordion({ items, className }: { items: AccordionItem[]; className?: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const baseId = useId();

  return (
    <ul className={cn("border-t border-gris-200", className)}>
      {items.map((item, index) => {
        const expanded = open === index;
        const buttonId = `${baseId}-q${index}`;
        const panelId = `${baseId}-a${index}`;
        return (
          <li key={item.q} className="border-b border-gris-200">
            <h3>
              <button
                id={buttonId}
                type="button"
                aria-expanded={expanded}
                aria-controls={panelId}
                onClick={() => setOpen(expanded ? null : index)}
                className="flex min-h-16 w-full items-center justify-between gap-6 py-4 text-left font-display text-[1.0625rem] font-semibold leading-6 md:text-[1.1875rem]"
              >
                {item.q}
                <Plus
                  aria-hidden="true"
                  strokeWidth={2}
                  className={cn(
                    "size-5 shrink-0 transition-transform duration-250 ease-(--ease-bsa)",
                    expanded && "rotate-45",
                  )}
                />
              </button>
            </h3>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              inert={!expanded}
              className={cn(
                "grid transition-[grid-template-rows] duration-250 ease-(--ease-bsa)",
                expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
              )}
            >
              <div className="overflow-hidden">
                <p className="pb-6 pr-10 text-gris-600">{item.a}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
