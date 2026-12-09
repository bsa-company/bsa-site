import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { RayonPage } from "@/components/sourcing/rayon-page";
import { RAYONS, rayonBySlug, rayonHref } from "@/lib/rayons";
import { pageMetadata } from "@/lib/seo";

/** Une page par rayon et par langue, avec l'URL localisée (`/sourcing/epicerie-salee`, `/en/sourcing/savoury-grocery`). */
/**
 * Page entièrement générée au build (une par segment, `generateStaticParams`) qui lit `params` dès le haut de l'arbre :
 * elle ne partage pas de coquille commune avec ses voisines. `instant = false` la retire de la validation des
 * navigations instantanées (développement uniquement, avertissement « URL data outside of Suspense »), sans rien
 * changer au rendu ni au préchargement (node_modules/next/dist/docs/messages/instant-shell-url-data.md).
 */
export const instant = false;

export function generateStaticParams({ params }: { params: { locale: string } }) {
  const locale = hasLocale(routing.locales, params.locale) ? params.locale : routing.defaultLocale;
  return RAYONS.map((rayon) => ({ rayon: rayon.slug[locale] }));
}

async function resolve(params: PageProps<"/[locale]/sourcing/[rayon]">["params"]) {
  const { locale, rayon: slug } = await params;
  if (!hasLocale(routing.locales, locale)) return null;
  const rayon = rayonBySlug(locale, slug);
  return rayon ? { locale: locale as Locale, rayon } : null;
}

export async function generateMetadata({ params }: PageProps<"/[locale]/sourcing/[rayon]">): Promise<Metadata> {
  const resolved = await resolve(params);
  if (!resolved) return {};
  const { locale, rayon } = resolved;
  const t = await getTranslations({ locale, namespace: `rayonPages.${rayon.key}` });
  const meta = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({
    locale,
    href: (target) => rayonHref(rayon, target),
    title: t("metaTitle"),
    description: t("metaDescription"),
    ogAlt: meta("ogAlt"),
  });
}

export default async function RayonRoute({ params }: PageProps<"/[locale]/sourcing/[rayon]">) {
  const resolved = await resolve(params);
  if (!resolved) notFound();
  const { rayon } = resolved;

  return (
    <>
      <RayonPage rayon={rayon} />
      <MobileQuoteBar rayon={rayon.key} whatsapp />
    </>
  );
}
