import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { SectionHead } from "@/components/ui/section-head";
import { pageMetadata } from "@/lib/seo";
import { CompanyIdentity } from "@/components/legal/company-identity";
import { company } from "@/lib/site";

const linkClass = "inline-flex min-h-11 items-center font-semibold text-noir underline underline-offset-4";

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
 * Mentions légales (/mentions-legales, /en/legal-notice) — complètes depuis la session 5 (informations validées par BSA
 * le 9 décembre 2026). Identité de l'éditeur partagée avec la confidentialité (`CompanyIdentity`, `lib/site.ts`).
 * Adresse de l'hébergeur : vercel.com/legal (Privacy Notice du 1er juin 2026 et Terms of Service), vérifiée le 9 décembre 2026.
 */
export default async function LegalPage() {
  const t = await getTranslations("legal");
  const external = (chunks: ReactNode) => (
    <a href="https://vercel.com" target="_blank" rel="noopener noreferrer" className={linkClass}>
      {chunks}
    </a>
  );

  const rows: { label: string; value: ReactNode }[] = [
    { label: t("publisher"), value: <CompanyIdentity className="grid gap-1" /> },
    { label: t("director"), value: <p>{t("directorValue", { name: company.director })}</p> },
    {
      label: t("host"),
      value: (
        <ul className="grid gap-1">
          {(t.raw("hostLines") as string[]).map((line) => (
            <li key={line}>{line}</li>
          ))}
          <li>{t.rich("hostSite", { link: external })}</li>
        </ul>
      ),
    },
    {
      label: t("ip"),
      value: (
        <div className="grid gap-3">
          {(t.raw("ipText") as string[]).map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      ),
    },
    {
      label: t("privacy"),
      value: (
        <>
          <p>{t("privacyText")}</p>
          <Link href="/confidentialite" className={`${linkClass} mt-1`}>
            {t("privacyLink")}
          </Link>
        </>
      ),
    },
  ];

  return (
    <section data-theme="clair" className="section-y">
      <div className="container-bsa">
        {/* Bloc du haut : la bulle WhatsApp reste masquée tant qu'il est visible (mobile). */}
        <div id="premier-ecran">
          <SectionHead as="h1" title={t("title")} lead={t("intro")} />
        </div>
        <dl className="mt-(--head-gap) grid max-w-4xl border-t border-gris-200">
          {rows.map((row) => (
            <div key={row.label} className="grid gap-2 border-b border-gris-200 py-6 md:grid-cols-[14rem_1fr] md:gap-8">
              <dt className="font-semibold">{row.label}</dt>
              <dd className="text-gris-600">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
