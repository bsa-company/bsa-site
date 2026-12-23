"use client";

import { Button } from "@/components/ui/button";
import { conteneur, titre } from "@/components/offres/cadre";
import { cn } from "@/lib/utils";

export function Recharger() {
  return (
    <main className={cn(conteneur, "py-16")}>
      <h1 className={cn(titre, "max-w-[20ch]")}>Le Google Sheet ne répond pas.</h1>
      <p className="mt-4 text-gris-600">Rien n&apos;est perdu. Réessayez dans un instant.</p>
      <Button className="mt-6" onClick={() => window.location.reload()}>
        Réessayer
      </Button>
    </main>
  );
}
