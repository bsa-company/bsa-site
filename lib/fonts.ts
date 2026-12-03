import { Bricolage_Grotesque, IBM_Plex_Sans } from "next/font/google";

/**
 * Bricolage Grotesque : grotesque géométrique épaisse pour tous les titres (800),
 * avec son axe optique (opsz) qui resserre les très grands titres.
 */
export const display = Bricolage_Grotesque({
  subsets: ["latin"],
  axes: ["opsz"],
  display: "swap",
  variable: "--font-bricolage",
  fallback: ["Arial", "Helvetica", "sans-serif"],
});

/** IBM Plex Sans : texte courant, boutons, étiquettes. Deux graisses seulement (perf). */
export const text = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "600"],
  display: "swap",
  variable: "--font-plex",
  fallback: ["Arial", "Helvetica", "sans-serif"],
});
