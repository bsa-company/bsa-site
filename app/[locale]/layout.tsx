import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Analytics } from "@vercel/analytics/next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { OrigineRecorder } from "@/components/goodies/origine";
import { AnnouncementBar } from "@/components/layout/announcement-bar";
import { QuoteChooser } from "@/components/layout/quote-chooser";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { WhatsAppButton } from "@/components/layout/whatsapp-button";
import { RevealObserver } from "@/components/motion/reveal";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { display, text } from "@/lib/fonts";
import { isIndexable, site, siteUrl } from "@/lib/site";
import "../globals.css";
// Tous les modules CSS dans la feuille commune (≈ 2 Ko compressés) : sinon, quand Next précharge une page liée
// (prefetch), il précharge aussi sa feuille propre sur la page courante, qui ne l'utilise pas (avertissement console).
import "@/components/brands/brands.module.css";
import "@/components/home/hero-split.module.css";
import "@/components/visuals/network-map.module.css";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  return {
    metadataBase: new URL(siteUrl),
    title: {
      default: t("home.title"),
      template: `%s | ${site.name}`,
    },
    description: t("home.description"),
    applicationName: site.name,
    authors: [{ name: site.name }],
    formatDetection: { telephone: false, email: false, address: false },
    robots: isIndexable ? undefined : { index: false, follow: false },
  };
}

export const viewport: Viewport = {
  themeColor: "#fafaf8",
  colorScheme: "light",
};

/** Messages nécessaires aux composants client (en-tête, méga-menus, menu mobile). Le reste reste côté serveur. */
const CLIENT_NAMESPACES = ["common", "header", "menu", "rayons", "poles", "devis", "quoteChooser"] as const;

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  const messages = await getMessages();
  const t = await getTranslations("common");
  const clientMessages = Object.fromEntries(
    CLIENT_NAMESPACES.map((namespace) => [namespace, messages[namespace]]),
  );

  return (
    <html lang={locale} className={`${display.variable} ${text.variable}`}>
      <body>
        <NextIntlClientProvider messages={clientMessages}>
          <a
            href="#contenu"
            className="sr-only-focusable fixed left-4 top-4 z-[60] rounded-field bg-noir px-4 py-3 type-small text-white"
          >
            {t("skip")}
          </a>
          <SmoothScroll />
          <RevealObserver />
          <OrigineRecorder />
          <SiteHeader announcement={<AnnouncementBar />} />
          <main id="contenu" tabIndex={-1} className="outline-none">
            {children}
          </main>
          <SiteFooter />
          <WhatsAppButton />
          <QuoteChooser />
        </NextIntlClientProvider>
        {/* Statistiques de visite sans cookie (Vercel Web Analytics), donc sans bandeau de consentement. Activées par
            NEXT_PUBLIC_VERCEL_ANALYTICS=1 une fois Web Analytics activé dans le tableau de bord Vercel : sinon son script
            (/_vercel/insights/script.js) répondrait 404 et laisserait une erreur dans la console. */}
        {process.env.NEXT_PUBLIC_VERCEL_ANALYTICS === "1" && <Analytics />}
      </body>
    </html>
  );
}
