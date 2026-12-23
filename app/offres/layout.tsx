import type { Metadata, Viewport } from "next";
import { PiedDePage } from "@/components/offres/cadre";
import { Mesure } from "@/components/offres/mesure";
import { display, text } from "@/lib/fonts";
import "../globals.css";

/**
 * Machine à offres : mise en page racine distincte de celle du site (`app/[locale]/layout.tsx`), sans menu, barre
 * d'annonce, bulle WhatsApp ni défilement fluide. En français seulement. Voir CLAUDE.md, « Machine à offres ».
 */
export const metadata: Metadata = {
  title: "Les offres de la semaine | BSA Company",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = { themeColor: "#ffffff", colorScheme: "light", viewportFit: "cover" };

export default function OffresLayout({ children }: LayoutProps<"/offres">) {
  return (
    <html
      lang="fr"
      className={`${display.variable} ${text.variable} has-[[data-barre]]:[scroll-padding-bottom:6.5rem] has-[dialog[open]]:overflow-hidden`}
    >
      <body
        data-theme="blanc"
        className="flex min-h-svh flex-col has-[[data-barre]]:pb-[calc(81px+env(safe-area-inset-bottom))]"
      >
        {children}
        <PiedDePage />
        {process.env.NEXT_PUBLIC_VERCEL_ANALYTICS === "1" && <Mesure />}
      </body>
    </html>
  );
}
