import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { SectionHeading } from "@/components/ui/section-heading";
import { pageMetadata } from "@/lib/seo";
import { phoneDisplay, site } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("meta");
  const locale = await getLocale();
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
    <section data-theme="brume" className="section-y pt-[calc(var(--header-h)+var(--section-y))]">
      <div className="container-bsa">
        <SectionHeading title={t("title")} lead={t("intro")} as="h1" />
        <dl className="mt-14 grid max-w-3xl border-t border-line">
          {rows.map((row) => (
            <div key={row.label} className="grid gap-1 border-b border-line py-6 sm:grid-cols-[14rem_1fr] sm:gap-8">
              <dt className="font-semibold">{row.label}</dt>
              <dd className="text-fg-muted">{row.value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-14 max-w-3xl">
          <h2 className="type-display-s">{t("privacy")}</h2>
          <p className="mt-4 text-fg-muted">{t("privacyText")}</p>
        </div>
      </div>
    </section>
  );
}
