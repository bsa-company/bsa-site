"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { colonne, titre } from "@/components/offres/cadre";
import { cn } from "@/lib/utils";
import { conteneur } from "./cadre";

export function Recharger() {
  return (
    <main className={cn(conteneur, "py-16")}>
      <div className={colonne}>
        <h1 className={cn(titre, "max-w-[20ch]")}>Le Google Sheet ne répond pas.</h1>
        <p className="mt-4 text-gris-600">Rien n&apos;est perdu. Réessayez dans un instant.</p>
        <Button className="mt-6" onClick={() => window.location.reload()}>
          Réessayer
        </Button>
      </div>
    </main>
  );
}

export function Introuvable({ children }: { children: ReactNode }) {
  return (
    <main className={cn(conteneur, "py-16")}>
      <div className={colonne}>
        <h1 className={titre}>{children}</h1>
      </div>
    </main>
  );
}
