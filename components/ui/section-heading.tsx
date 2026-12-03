import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Titre de section : un court filet en dégradé (le cadre du logo, en signature),
 * un titre en Bodoni et, si besoin, un chapeau. Aligné à gauche, toujours.
 */
export function SectionHeading({
  id,
  title,
  lead,
  as: Tag = "h2",
  size = "m",
  className,
  children,
}: {
  id?: string;
  title: ReactNode;
  lead?: ReactNode;
  as?: "h1" | "h2" | "h3";
  size?: "m" | "l";
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("max-w-3xl", className)}>
      <span aria-hidden="true" className="rule-gradient mb-6 block w-12" />
      <Tag id={id} className={size === "l" ? "type-display-l" : "type-display-m"}>
        {title}
      </Tag>
      {lead && <p className="mt-5 max-w-xl type-lead text-fg-muted">{lead}</p>}
      {children}
    </div>
  );
}
