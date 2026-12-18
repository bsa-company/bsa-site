import type { MetadataRoute } from "next";

/**
 * Icônes officielles du logo BSA Company (brand/bsa-company-2026/icones/, copiées sans retouche, session 9).
 * Pas d'icône « maskable » : le symbole des fichiers officiels n'est pas dans la zone de sécurité d'un masque rond.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BSA Company",
    short_name: "BSA",
    description: "Sourcing pour la grande distribution et équipement des entreprises.",
    start_url: "/",
    display: "standalone",
    background_color: "#fcfcfb",
    theme_color: "#0e0f12",
    icons: [
      { src: "/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
