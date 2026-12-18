"use client";

import { useEffect } from "react";
import { recordOrigine } from "@/lib/goodies/stockage";

/**
 * Composant client du layout racine (cahier des pages, C0) : à la première page vue de la session, écrit
 * `bsa:origine:v1` (page d'arrivée, site d'où vient le visiteur, paramètres utm de l'adresse) et rien d'autre.
 * Ces valeurs ne partent qu'avec un formulaire envoyé. Aucun cookie.
 */
export function OrigineRecorder() {
  useEffect(() => {
    recordOrigine();
  }, []);
  return null;
}
