import type { Metadata, Viewport } from "next";
import { display, text } from "@/lib/fonts";
import "../globals.css";

/**
 * Espace de gestion des offres (privé) : troisième mise en page racine, sans rien du site public ni mesure d'audience.
 * Voir CLAUDE.md, « Machine à offres ». La session est vérifiée par chaque page (`exigerSession`), pas ici.
 */
export const metadata: Metadata = {
  title: "Offres BSA",
  robots: { index: false, follow: false },
  referrer: "same-origin",
  formatDetection: { telephone: false, email: false, address: false },
  manifest: "/offres-bsa.webmanifest",
  appleWebApp: { title: "Offres BSA" },
};
export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light", viewportFit: "cover" };

export default function GestionLayout({ children }: LayoutProps<"/gestion">) {
  return (
    <html
      lang="fr"
      className={`${display.variable} ${text.variable} [scroll-padding-top:7.5rem] md:[scroll-padding-top:4.5rem] has-[[data-barre]]:[scroll-padding-bottom:6.5rem] max-md:has-[[data-barre-mobile]]:[scroll-padding-bottom:6.5rem] has-[dialog[open]]:overflow-hidden`}
    >
      <body
        data-theme="blanc"
        className="flex min-h-svh flex-col max-md:has-[[data-barre-mobile]]:pb-[calc(81px+env(safe-area-inset-bottom))]"
      >
        {children}
      </body>
    </html>
  );
}
