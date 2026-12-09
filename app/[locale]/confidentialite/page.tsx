import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { SectionHead } from "@/components/ui/section-head";
import { pageMetadata } from "@/lib/seo";
import { CompanyIdentity } from "@/components/legal/company-identity";
import { site } from "@/lib/site";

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

/** `identity` : la section affiche l'identité légale de BSA (`CompanyIdentity`, partagée avec les mentions légales). */
type PrivacySection = { title: string; text?: string; identity?: boolean; items: string[]; text2?: string };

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
 * Politique de confidentialité (/confidentialite, /en/privacy) — session 4, complétée en session 5 (identité de BSA,
 * durées de conservation et désinscription One Shot validées le 9 décembre 2026). Textes dans `messages/*.json` → `privacy`.
 */
export default async function PrivacyPage() {
  const t = await getTranslations("privacy");
  const sections = t.raw("sections") as PrivacySection[];

  return (
    <section data-theme="clair" className="section-y">
      <div className="container-bsa">
        <SectionHead as="h1" title={t("title")} lead={t("intro")} />
        <p className="mt-4 type-small text-gris-600">{t("updated")}</p>
        <div className="mt-(--head-gap) grid max-w-3xl gap-10 border-t border-gris-200 pt-10">
          {sections.map((section) => (
            <div key={section.title}>
              <h2 className="type-h3">{section.title}</h2>
              {section.text && <p className="mt-3 text-gris-600">{section.text}</p>}
              {section.identity && <CompanyIdentity className="mt-3 grid gap-1 text-gris-600" />}
              {section.items.length > 0 && (
                <ul className="mt-3 grid gap-2 text-gris-600">
                  {section.items.map((item) => (
                    <li key={item} className="flex gap-3">
                      <span aria-hidden="true" className="mt-[0.7rem] size-1.5 shrink-0 rounded-full bg-noir" />
                      <span>{linkify(item)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {section.text2 && <p className="mt-3 text-gris-600">{section.text2}</p>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
