import type { MetadataRoute } from "next";

/** Repris de brand/logo-bsa/favicon/site.webmanifest. */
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
      { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
