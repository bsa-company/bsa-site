import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * En-tête de section : sur-titre (capitales + trait), titre en grotesque épaisse,
 * chapeau, et éventuellement un lien « Voir tout → » aligné à droite.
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
      className={cn(
        "flex flex-col gap-4 md:flex-row md:items-end md:justify-between md:gap-10",
        centered && "items-center text-center md:flex-col md:items-center",
        className,
      )}
    >
      <div className={cn("max-w-3xl", centered && "flex flex-col items-center")}>
        {eyebrow && <p className="eyebrow mb-3 text-fg">{eyebrow}</p>}
        <Tag id={id} className="title-l">
          {title}
        </Tag>
        {lead && <p className={cn("mt-3 max-w-[32rem] text-fg-muted", centered && "mx-auto")}>{lead}</p>}
      </div>
      {action && <div className="shrink-0 md:pb-1">{action}</div>}
    </div>
  );
}
