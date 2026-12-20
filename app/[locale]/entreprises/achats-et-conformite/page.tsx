import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { GoodiesSection, SimpleHero, entreprisesCrumbs } from "@/components/goodies/blocs";
import { SectionFormulaire } from "@/components/goodies/section-formulaire";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { ACHATS_DOCUMENTS, ACHATS_PAIEMENT, ACHATS_PUBLISHED } from "@/lib/goodies/config";
import { devisEntreprisesHref } from "@/lib/rayons";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  if (!ACHATS_PUBLISHED) return {};
  const t = await getTranslations("achats");
  const meta = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({ locale, href: "/entreprises/achats-et-conformite", title: t("metaTitle"), description: t("metaDescription"), ogAlt: meta("ogAlt") });
}

/**
 * Achats et conformité (cahier des pages, D7) : construite, publiée seulement quand `ACHATS_PUBLISHED` passe à true
 * (points 8 et 9 de Raphaël). Avant : 404 (proxy.ts et ici), absente du menu, du pied de page et du sitemap.
 */
export default async function AchatsPage() {
  if (!ACHATS_PUBLISHED) notFound();
  const t = await getTranslations("achats");
  const locale = (await getLocale()) as Locale;
  const crumbs = await entreprisesCrumbs({ name: t("crumb"), href: "/entreprises/achats-et-conformite" });
  const dateFormat = new Intl.DateTimeFormat(locale === "en" ? "en-GB" : "fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const bullet = <span aria-hidden="true" className="mt-[0.7rem] size-1.5 shrink-0 rounded-full bg-noir" />;

  return (
    <>
      <SimpleHero crumbs={crumbs} eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} primary={{ label: t("cta"), href: "#dossier" }} />
      {ACHATS_DOCUMENTS.length > 0 && (
        <GoodiesSection id="documents" title={t("documentsTitle")}>
          <ul className="grid max-w-3xl gap-2 text-gris-600">
            {ACHATS_DOCUMENTS.map((document) => (
              <li key={document.fr} className="flex gap-3">
                {bullet}
                <span>{t("documentLine", { document: document[locale], date: dateFormat.format(new Date(`${document.date}T00:00:00Z`)) })}</span>
              </li>
            ))}
          </ul>
        </GoodiesSection>
      )}
      <GoodiesSection id="identite" title={t("identityTitle")} flushTop={ACHATS_DOCUMENTS.length > 0}>
        <ul className="grid max-w-3xl gap-2 text-gris-600">
          {(t.raw("identity") as string[]).map((line) => (
            <li key={line} className="flex gap-3">
              {bullet}
              <span>{line}</span>
            </li>
          ))}
        </ul>
      </GoodiesSection>
      <GoodiesSection id="conditions" title={t("orderingTitle")} flushTop>
        <div className="grid max-w-3xl gap-3 text-gris-600">
          <p>{t("ordering")}</p>
          {ACHATS_PAIEMENT.map((sentence) => (
            <p key={sentence.fr}>{sentence[locale]}</p>
          ))}
        </div>
      </GoodiesSection>
      <SectionFormulaire
        id="dossier"
        eyebrow={t("form.eyebrow")}
        title={t("form.title")}
        lead={t("form.lead")}
        form={{ types: ["dossier_fournisseur"], typeInitial: "dossier_fournisseur" }}
      />
      <MobileQuoteBar quoteHref={devisEntreprisesHref("logo")} whatsapp />
    </>
  );
}
