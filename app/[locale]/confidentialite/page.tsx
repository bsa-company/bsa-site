import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { SectionHead } from "@/components/ui/section-head";
import { pageMetadata } from "@/lib/seo";
import { isProductionSite, isTodo, site } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({
    locale,
    href: "/confidentialite",
    title: t("privacy.title"),
    description: t("privacy.description"),
    ogAlt: t("ogAlt"),
  });
}

type PrivacySection = { title: string; text?: string; items: string[]; text2?: string };

/** Adresse e-mail et site de la CNIL rendus cliquables dans un texte. */
function linkify(text: string) {
  const parts = text.split(/(contact@bsa-company\.com|www\.cnil\.fr)/);
  return parts.map((part, index) => {
    if (part === site.email)
      return (
        <a key={index} href={`mailto:${site.email}`} className="font-semibold text-noir underline underline-offset-4">
          {part}
        </a>
      );
    if (part === "www.cnil.fr")
      return (
        <a key={index} href="https://www.cnil.fr" className="font-semibold text-noir underline underline-offset-4">
          {part}
        </a>
      );
    return part;
  });
}

/**
 * Politique de confidentialité (/confidentialite, /en/privacy) — session 4. Textes dans `messages/*.json` → `privacy`.
 * Les lignes « TODO-RAPHY » (identité de la société, durée de conservation) sont visibles sur la prévisualisation et
 * masquées en production (`NEXT_PUBLIC_SITE_ENV=production`).
 */
export default async function PrivacyPage() {
  const t = await getTranslations("privacy");
  const sections = (t.raw("sections") as PrivacySection[]).map((section) => ({
    ...section,
    items: section.items.filter((item) => !(isProductionSite && isTodo(item))),
  }));

  return (
    <section data-theme="clair" className="section-y">
      <div className="container-bsa">
        <SectionHead as="h1" title={t("title")} lead={t("intro")} />
        <p className="mt-4 type-small text-gris-600">{t("updated")}</p>
        <div className="mt-(--head-gap) grid max-w-3xl gap-10 border-t border-gris-200 pt-10">
          {sections
            .filter((section) => section.items.length)
            .map((section) => (
              <div key={section.title}>
                <h2 className="type-h3">{section.title}</h2>
                {section.text && <p className="mt-3 text-gris-600">{section.text}</p>}
                <ul className="mt-3 grid gap-2 text-gris-600">
                  {section.items.map((item) => (
                    <li key={item} className="flex gap-3">
                      <span aria-hidden="true" className="mt-[0.7rem] size-1.5 shrink-0 rounded-full bg-noir" />
                      <span>{linkify(item)}</span>
                    </li>
                  ))}
                </ul>
                {section.text2 && <p className="mt-3 text-gris-600">{section.text2}</p>}
              </div>
            ))}
        </div>
      </div>
    </section>
  );
}
