import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { BrandedObjects } from "@/components/visuals/branded-objects";
import { ContainerWall } from "@/components/visuals/container-wall";
import { mailtoHref, phoneDisplay, site } from "@/lib/site";
import { cn } from "@/lib/utils";
import styles from "./coming-soon-hero.module.css";

/**
 * Premier écran d'un univers, en attendant les pages complètes (sessions suivantes).
 * Sourcing : nuit indigo et paroi de conteneur. Entreprises : lumière et objets personnalisés.
 */
export async function ComingSoonHero({ universe }: { universe: "sourcing" | "entreprises" }) {
  const t = await getTranslations();
  const locale = await getLocale();
  const isSourcing = universe === "sourcing";

  return (
    <section
      data-theme={isSourcing ? "nuit" : "lumiere"}
      data-panel
      aria-labelledby="univers-titre"
      className={cn(styles.hero, isSourcing ? styles.sourcing : styles.entreprises)}
    >
      <div className={styles.visual}>
        {isSourcing ? (
          <ContainerWall slot="sourcing-hero" idPrefix="soon-cw" layout="large" />
        ) : (
          <div className={styles.objects}>
            <BrandedObjects slot="entreprises-hero" idPrefix="soon-bo" logoLabel={t("common.yourLogo")} />
          </div>
        )}
      </div>

      <div className={cn("container-bsa", styles.inner)}>
        <div className={styles.content}>
          <p className={cn(styles.rise, "type-small text-fg-muted")} style={{ "--i": 0 } as React.CSSProperties}>
            {isSourcing ? t("common.forRetailers") : t("common.forCompanies")}
          </p>
          <h1 id="univers-titre" className={cn(styles.name, "stencil")}>
            {isSourcing ? t("common.sourcing") : t("common.entreprises")}
          </h1>
          <p className={cn(styles.rise, "mt-5 max-w-xl type-lead")} style={{ "--i": 1 } as React.CSSProperties}>
            {isSourcing ? t("soon.sourcing.pitch") : t("soon.entreprises.pitch")}
          </p>

          <div className={cn(styles.rise, "frame mt-10 max-w-xl p-6")} style={{ "--i": 2 } as React.CSSProperties}>
            <p className="tag-mark text-tint-ink">{t("soon.badge")}</p>
            <p className="mt-2 font-display type-display-s">{t("soon.title")}</p>
            <p className="mt-2 type-small text-fg-muted">{t("soon.text")}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={mailtoHref(isSourcing ? t("common.quoteSubjectSourcing") : t("common.quoteSubjectEntreprises"))}
                className={buttonVariants({ variant: "solid", size: "md" })}
              >
                {t("common.quote")}
              </a>
              <a href={site.phone.href} className={buttonVariants({ variant: "frame", size: "md" })}>
                {phoneDisplay(locale)}
              </a>
            </div>
          </div>

          <div
            className={cn(styles.rise, "mt-8 flex flex-wrap gap-x-8 gap-y-3 type-small")}
            style={{ "--i": 3 } as React.CSSProperties}
          >
            <Link href="/" className="link-trace">
              {t("soon.back")}
            </Link>
            <Link href={isSourcing ? "/entreprises" : "/sourcing"} className="link-trace">
              {isSourcing ? t("soon.sourcing.other") : t("soon.entreprises.other")}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
