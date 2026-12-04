import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { PoleCards } from "@/components/entreprises/pole-cards";
import { SectionHead } from "@/components/ui/section-head";

/** Accueil : l'univers Entreprises, les trois pôles en cartes carrées (partie B3), vers leurs pages. */
export async function EntreprisesPoles() {
  const t = await getTranslations("entreprisesSection");

  return (
    <section data-theme="clair" aria-labelledby="poles-titre" className="pb-(--section-y)">
      <div className="container-bsa">
        <SectionHead
          id="poles-titre"
          eyebrow={t("eyebrow")}
          title={t("title")}
          lead={t("lead")}
          action={
            <Link href="/entreprises" className="link-all">
              {t("all")}
              <ArrowRight aria-hidden="true" className="arrow-slide size-4" />
            </Link>
          }
        />
        <PoleCards className="mt-(--head-gap)" />
      </div>
    </section>
  );
}
