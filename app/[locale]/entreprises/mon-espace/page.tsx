import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/routing";
import { SimpleHero, entreprisesCrumbs } from "@/components/goodies/blocs";
import { SectionFormulaire } from "@/components/goodies/section-formulaire";
import { MobileQuoteBar } from "@/components/sourcing/mobile-quote-bar";
import { ESPACE_CLIENT_URL } from "@/lib/goodies/config";
import { devisEntreprisesHref } from "@/lib/rayons";
import { pageMetadata } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("monEspace");
  const meta = await getTranslations("meta");
  const locale = (await getLocale()) as Locale;
  return pageMetadata({
    locale,
    href: "/entreprises/mon-espace",
    title: t("metaTitle"),
    description: t("metaDescription"),
    ogAlt: meta("ogAlt"),
    noindexFollow: true,
  });
}

/** Mon espace (cahier des pages, D9) : demande du lien de l'espace client (même message que l'adresse soit connue ou non). */
export default async function MonEspacePage() {
  const t = await getTranslations("monEspace");
  const crumbs = await entreprisesCrumbs({ name: t("crumb"), href: "/entreprises/mon-espace" });
  return (
    <>
      <SimpleHero crumbs={crumbs} eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
      <SectionFormulaire id="acces" form={{ types: ["acces_espace"], typeInitial: "acces_espace", confirmationHeading: "h2" }} />
      {ESPACE_CLIENT_URL && (
        <section data-theme="clair" className="pb-(--section-y)">
          <div className="container-bsa">
            <p className="text-gris-600">
              {t("password")}{" "}
              <a href={`${ESPACE_CLIENT_URL}/connexion`} className="font-semibold text-noir underline underline-offset-4">
                {t("signIn")}
              </a>
            </p>
          </div>
        </section>
      )}
      <MobileQuoteBar quoteHref={devisEntreprisesHref()} configurator whatsapp />
    </>
  );
}
