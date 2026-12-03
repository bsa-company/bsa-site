import { Mail } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { buttonVariants } from "@/components/ui/button";
import { site } from "@/lib/site";

/**
 * Opportunités One Shot (partie D5) : bloc noir arrondi (16 px), padding 64 px (32 px en mobile).
 * Pour l'instant : un mailto vers contact@bsa-company.com, objet « Inscription aux opportunités One Shot ».
 * TODO (session 4) : vrai formulaire d'inscription (Supabase).
 */
export async function OneShotBlock({ as: Heading = "h2" }: { as?: "h2" | "h3" }) {
  const t = await getTranslations("sourcingPage.oneshot");
  const href = `mailto:${site.email}?subject=${encodeURIComponent(t("mailSubject"))}&body=${encodeURIComponent(t("mailBody"))}`;

  return (
    <div
      data-theme="sombre"
      data-reveal
      className="grain relative overflow-hidden rounded-card p-8 md:p-16"
    >
      <p className="eyebrow">{t("eyebrow")}</p>
      <Heading id="oneshot-titre" className="type-h2 mt-4 max-w-[18ch]">
        {t("title")}
      </Heading>
      <p className="mt-4 type-lead text-gris-400">{t("text")}</p>
      <a href={href} className={`${buttonVariants({ variant: "principalSombre" })} mt-8 w-full md:w-auto`}>
        <Mail aria-hidden="true" />
        {t("cta")}
      </a>
    </div>
  );
}
