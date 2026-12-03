import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { hasLocale } from "next-intl";
import { routing, type Locale } from "@/i18n/routing";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { RayonPage } from "@/components/sourcing/rayon-page";
import { RAYONS, rayonBySlug, rayonHref } from "@/lib/rayons";
import { pageMetadata } from "@/lib/seo";
import { getPathname } from "@/i18n/navigation";
import { whatsappHref } from "@/lib/site";

/** Une page par rayon et par langue, avec l'URL localisée (`/sourcing/epicerie-salee`, `/en/sourcing/savoury-grocery`). */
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
  const { locale, rayon } = resolved;
  const whatsapp = whatsappHref();

  return (
    <>
      <RayonPage rayon={rayon} />
      <MobileQuoteBar
        rayon={rayon.key}
        whatsappHref={whatsapp ?? `${getPathname({ locale, href: "/" })}#contact`}
        whatsappExternal={Boolean(whatsapp)}
      />
    </>
  );
}
