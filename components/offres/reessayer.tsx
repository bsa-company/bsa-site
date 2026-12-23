"use client";

import { Button } from "@/components/ui/button";
import { Message } from "./cadre";

export function OffresIndisponibles() {
  return (
    <Message action={<Button onClick={() => window.location.reload()}>Réessayer</Button>}>
      Les offres sont momentanément indisponibles.
    </Message>
  );
}
