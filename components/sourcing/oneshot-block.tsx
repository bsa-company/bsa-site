import { getLocale, getTranslations } from "next-intl/server";
import { OneShotForm } from "@/components/sourcing/oneshot-form";
import { ScopedIntl } from "@/components/ui/scoped-intl";
import { formsServerMode } from "@/lib/formulaires/serveur";
import { phoneDisplay } from "@/lib/site";

/**
 * Opportunités One Shot (partie D5) : bloc noir arrondi (16 px), padding 64 px (32 px en mobile).
 * Session 4 : vrai formulaire d'inscription (e-mail, nom, société, enseigne, consentement), à la place du mailto.
 */
export async function OneShotBlock({ as: Heading = "h2" }: { as?: "h2" | "h3" }) {
  const t = await getTranslations("sourcingPage.oneshot");
  const locale = await getLocale();

  return (
    <div data-theme="sombre" data-reveal className="grain relative overflow-hidden rounded-card p-8 md:p-16">
      <p className="eyebrow">{t("eyebrow")}</p>
      <Heading id="oneshot-titre" className="type-h2 mt-4 max-w-[18ch]">
        {t("title")}
      </Heading>
      <p className="mt-4 type-lead text-gris-400">{t("text")}</p>
      <ScopedIntl namespaces={["oneShotForm", "formulaires", "devis"]}>
        <OneShotForm phone={phoneDisplay(locale)} serverMode={formsServerMode()} />
      </ScopedIntl>
    </div>
  );
}
