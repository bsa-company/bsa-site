import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { SectionHead } from "@/components/ui/section-head";
import { pageMetadata } from "@/lib/seo";
import { phoneDisplay, site } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({
    locale,
    href: "/mentions-legales",
    title: t("legal.title"),
    description: t("legal.description"),
    ogAlt: t("ogAlt"),
  });
}

/**
 * Mentions légales — gabarit à compléter (session « mentions légales et RGPD »).
 * TODO-RAPHY : raison sociale, forme juridique, capital, siège, RCS, TVA, directeur de la publication.
 */
export default async function LegalPage() {
  const t = await getTranslations("legal");
  const locale = await getLocale();

  const rows: { label: string; value: string }[] = [
    { label: t("publisher"), value: "BSA Company — TODO-RAPHY (forme juridique, capital, siège social, RCS, n° de TVA)" },
    { label: t("director"), value: "TODO-RAPHY" },
    { label: t("host"), value: `${t("hostValue")} — TODO-RAPHY (adresse de l'hébergeur à vérifier)` },
    { label: t("contact"), value: `${phoneDisplay(locale)} · ${site.email}` },
  ];

  return (
    <section data-theme="clair" className="section-y">
      <div className="container-bsa">
        <SectionHead as="h1" title={t("title")} lead={t("intro")} />
        <dl className="mt-(--head-gap) grid max-w-3xl border-t border-gris-200">
          {rows.map((row) => (
            <div key={row.label} className="grid gap-1 border-b border-gris-200 py-5 md:grid-cols-[14rem_1fr] md:gap-8">
              <dt className="font-semibold">{row.label}</dt>
              <dd className="text-gris-600">{row.value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-12 max-w-3xl">
          <h2 className="type-h3">{t("privacy")}</h2>
          <p className="mt-3 text-gris-600">{t("privacyText")}</p>
        </div>
      </div>
    </section>
  );
}
