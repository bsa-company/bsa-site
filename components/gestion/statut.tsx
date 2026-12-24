import { estATraiter, type StatutCommande } from "@/lib/offres/types";
import { cn } from "@/lib/utils";

/** Pastille ET texte : le statut ne dépend jamais de la couleur seule. */
export function Statut({ statut }: { statut: StatutCommande }) {
  return (
    <span className="inline-flex items-center gap-2 type-small font-semibold">
      <span
        aria-hidden="true"
        className={cn(
          "size-2.5 shrink-0 rounded-pill border-2 border-noir",
          (statut === "À confirmer" || statut === "Livrée") && "bg-noir",
          !estATraiter(statut) && "border-gris-400",
          statut === "Livrée" && "bg-gris-400",
        )}
      />
      {statut}
    </span>
  );
}
