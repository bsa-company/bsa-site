import { routing, type AppPathname } from "@/i18n/routing";

export type Universe = "groupe" | "sourcing" | "entreprises";
export type SurfaceTheme = "brume" | "nuit" | "lumiere";

export function universeOf(pathname: string): Universe {
  if (pathname.startsWith("/sourcing")) return "sourcing";
  if (pathname.startsWith("/entreprises")) return "entreprises";
  return "groupe";
}

export const universeTheme: Record<Universe, SurfaceTheme> = {
  groupe: "brume",
  sourcing: "nuit",
  entreprises: "lumiere",
};

/** Ramène un chemin quelconque à une route connue (pour le changement de langue). */
export function knownPathname(pathname: string): AppPathname {
  return (Object.keys(routing.pathnames) as AppPathname[]).includes(pathname as AppPathname)
    ? (pathname as AppPathname)
    : "/";
}
