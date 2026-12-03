import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * En-tête de section : sur-titre (capitales + trait), titre H2 (règle A3), chapeau,
 * et éventuellement un lien « Voir tout → » aligné à droite.
 * Le contenu qui suit prend `mt-(--head-gap)` : 40 px desktop, 28 px mobile (règle A4).
 */
export function SectionHead({
  id,
  eyebrow,
  title,
  lead,
  action,
  align = "left",
  as: Tag = "h2",
  className,
}: {
  id?: string;
  eyebrow?: string;
  title: ReactNode;
  lead?: ReactNode;
  action?: ReactNode;
  align?: "left" | "center";
  as?: "h1" | "h2";
  className?: string;
}) {
  const centered = align === "center";
  return (
    <div
      data-reveal
      className={cn(
        "flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-10",
        centered && "items-center text-center md:flex-col md:items-center",
        className,
      )}
    >
      <div className={cn("max-w-3xl", centered && "flex flex-col items-center")}>
        {eyebrow && <p className="eyebrow mb-4">{eyebrow}</p>}
        <Tag id={id} className={Tag === "h1" ? "type-h1" : "type-h2"}>
          {title}
        </Tag>
        {lead && <p className={cn("mt-4 type-lead text-fg-muted", centered && "mx-auto")}>{lead}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
