import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { getPathname } from "@/i18n/navigation";
import { PolePage } from "@/components/entreprises/pole-page";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { POLES, devisEntreprisesHref, poleBySlug, poleHref } from "@/lib/rayons";
import { pageMetadata } from "@/lib/seo";
import { whatsappHref } from "@/lib/site";

/**
 * Une page par pôle et par langue, avec l'URL localisée (`/entreprises/fournitures`, `/en/business/office-supplies`).
 * `/entreprises/votre-logo` (configurateur) est une route statique, prioritaire sur celle-ci.
 */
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
  const t = await getTranslations({ locale, namespace: `polePages.${pole.key}` });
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
  const { locale, pole } = resolved;
  const whatsapp = whatsappHref();

  return (
    <>
      <PolePage pole={pole} />
      <MobileQuoteBar
        quoteHref={devisEntreprisesHref(pole.key)}
        configurator={pole.key === "logo"}
        whatsappHref={whatsapp ?? `${getPathname({ locale, href: "/" })}#contact`}
        whatsappExternal={Boolean(whatsapp)}
      />
    </>
  );
}
