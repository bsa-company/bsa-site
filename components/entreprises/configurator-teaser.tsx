import { ArrowRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { TeaserDemo } from "@/components/entreprises/teaser-demo";
import { buttonVariants } from "@/components/ui/button";
import { produitByKey } from "@/lib/configurateur/produits";
import { getMedia } from "@/lib/media";
import { cn } from "@/lib/utils";

/** Produits de la démonstration, dans l'ordre d'apparition. */
const DEMO = ["mug", "tshirt", "gourde", "totebag"] as const;

/**
 * Teaser du configurateur « Votre logo partout » (/entreprises, session 3) : bloc noir, arrondi 16 px,
 * padding 64 px (32 px en mobile). À gauche le texte et le bouton blanc ; à droite la mini-démonstration.
 */
export async function ConfiguratorTeaser() {
  const t = await getTranslations("entreprisesPage.teaser");
  const items = await Promise.all(
    DEMO.map(async (key) => ({ key, source: await getMedia(produitByKey(key)?.image ?? "") })),
  );

  return (
    <section data-theme="clair" aria-labelledby="teaser-titre" className="pb-(--section-y)">
      <div className="container-bsa">
        <div
          data-theme="sombre"
          className="grid items-center gap-10 overflow-hidden rounded-card p-8 md:p-16 lg:grid-cols-2 lg:gap-16"
        >
          <div data-reveal>
            <p className="eyebrow">{t("eyebrow")}</p>
            <h2 id="teaser-titre" className="type-h2 mt-4 text-white">
              {t("title")}
            </h2>
            <p className="mt-5 type-lead text-gris-400">{t("text")}</p>
            <Link
              href="/entreprises/votre-logo"
              className={cn(buttonVariants({ variant: "principalSombre" }), "mt-8 w-full md:w-auto")}
            >
              {t("cta")}
              <ArrowRight aria-hidden="true" className="arrow-slide" />
            </Link>
          </div>
          <TeaserDemo items={items} label={t("demoLabel")} />
        </div>
      </div>
    </section>
  );
}
