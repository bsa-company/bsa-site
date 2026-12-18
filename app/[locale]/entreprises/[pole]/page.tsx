import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { PolePage } from "@/components/entreprises/pole-page";
import { GoodiesPage } from "@/components/goodies/page-goodies";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { POLES, devisEntreprisesHref, poleBySlug, poleHref } from "@/lib/rayons";
import { pageMetadata } from "@/lib/seo";

/**
 * Une page par pôle et par langue, avec l'URL localisée (`/entreprises/fournitures`, `/en/business/office-supplies`).
 * `/entreprises/votre-logo` (configurateur) est une route statique, prioritaire sur celle-ci.
 */
/**
 * Page entièrement générée au build (une par segment, `generateStaticParams`) qui lit `params` dès le haut de l'arbre :
 * elle ne partage pas de coquille commune avec ses voisines. `instant = false` la retire de la validation des
 * navigations instantanées (développement uniquement, avertissement « URL data outside of Suspense »), sans rien
 * changer au rendu ni au préchargement (node_modules/next/dist/docs/messages/instant-shell-url-data.md).
 */
export const instant = false;

export function generateStaticParams({ params }: { params: { locale: string } }) {
  const locale = hasLocale(routing.locales, params.locale) ? params.locale : routing.defaultLocale;
  return POLES.map((pole) => ({ pole: pole.slug[locale] }));
}

async function resolve(params: PageProps<"/[locale]/entreprises/[pole]">["params"]) {
  const { locale, pole: slug } = await params;
  if (!hasLocale(routing.locales, locale)) return null;
  const pole = poleBySlug(locale, slug);
  return pole ? { locale: locale as Locale, pole } : null;
}

export async function generateMetadata({ params }: PageProps<"/[locale]/entreprises/[pole]">): Promise<Metadata> {
  const resolved = await resolve(params);
  if (!resolved) return {};
  const { locale, pole } = resolved;
  // Session 12 : le pôle logo est la page goodies (cahier des pages, C3).
  const t = await getTranslations({ locale, namespace: pole.key === "logo" ? "goodies" : `polePages.${pole.key}` });
  const meta = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({
    locale,
    href: (target) => poleHref(pole, target),
    title: t("metaTitle"),
    description: t("metaDescription"),
    ogAlt: meta("ogAlt"),
  });
}

export default async function PoleRoute({ params }: PageProps<"/[locale]/entreprises/[pole]">) {
  const resolved = await resolve(params);
  if (!resolved) notFound();
  const { pole } = resolved;

  return (
    <>
      {pole.key === "logo" ? <GoodiesPage /> : <PolePage pole={pole} />}
      <MobileQuoteBar
        quoteHref={devisEntreprisesHref(pole.key)}
        configurator={pole.key === "logo"}
        whatsapp
      />
    </>
  );
}
