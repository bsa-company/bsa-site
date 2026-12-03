import type { CSSProperties } from "react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { BrandedObjects } from "@/components/visuals/branded-objects";
import { ContainerWall } from "@/components/visuals/container-wall";
import { cn } from "@/lib/utils";
import styles from "./hero-split.module.css";

const i = (index: number) => ({ "--i": index }) as CSSProperties;

export async function HeroSplit() {
  const t = await getTranslations();
  const sourcingTags = t.raw("hero.sourcing.tags") as string[];
  const entreprisesTags = t.raw("hero.entreprises.tags") as string[];

  return (
    <section className={styles.hero} aria-labelledby="hero-titre">
      <h1 id="hero-titre" className="sr-only">
        {t("hero.title")}
      </h1>

      <div className={styles.panels}>
        {/* ---------------- Sourcing ---------------- */}
        <article data-panel data-theme="nuit" className={cn(styles.panel, styles.sourcing)} aria-labelledby="panneau-sourcing">
          <div className={styles.surface}>
            <div className={styles.visual}>
              <ContainerWall slot="accueil-hero-sourcing" idPrefix="hero-cw" />
            </div>
          </div>

          <div className={styles.content}>
            <p className={cn(styles.audience, styles.rise)} style={i(0)}>
              {t("hero.sourcing.audience")}
            </p>
            <h2 id="panneau-sourcing" className={cn(styles.name, "stencil")}>
              {t("common.sourcing")}
            </h2>
            <p className={cn(styles.pitch, styles.riseSoft)} style={i(1)}>
              {t("hero.sourcing.pitch")}
            </p>
            <ul className={cn(styles.tags, styles.rise, "tag-mark")} style={i(2)}>
              {sourcingTags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
            <div className={cn(styles.ctaRow, styles.rise)} style={i(3)}>
              <Link href="/sourcing" className={cn(buttonVariants({ variant: "solid", size: "lg" }), styles.cta)}>
                {t("hero.sourcing.cta")}
              </Link>
            </div>
          </div>

          <p className={cn(styles.hinge, "frame bg-brume px-4 py-2 type-small text-encre")} data-theme="brume">
            {t("hero.hint")}
          </p>
        </article>

        {/* ---------------- Entreprises ---------------- */}
        <article
          data-panel
          data-theme="lumiere"
          className={cn(styles.panel, styles.entreprises)}
          aria-labelledby="panneau-entreprises"
        >
          <div className={styles.surface}>
            <div className={cn(styles.visual, styles.objects)}>
              <BrandedObjects slot="accueil-hero-entreprises" idPrefix="hero-bo" logoLabel={t("common.yourLogo")} />
            </div>
          </div>

          <div className={styles.content}>
            <p className={cn(styles.audience, styles.rise)} style={i(1)}>
              {t("hero.entreprises.audience")}
            </p>
            <h2 id="panneau-entreprises" className={cn(styles.name, "stencil")}>
              {t("common.entreprises")}
            </h2>
            <p className={cn(styles.pitch, styles.riseSoft)} style={i(2)}>
              {t("hero.entreprises.pitch")}
            </p>
            <ul className={cn(styles.tags, styles.rise, "tag-mark")} style={i(3)}>
              {entreprisesTags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
            <div className={cn(styles.ctaRow, styles.rise)} style={i(4)}>
              <Link href="/entreprises" className={cn(buttonVariants({ variant: "solid", size: "lg" }), styles.cta)}>
                {t("hero.entreprises.cta")}
              </Link>
            </div>
          </div>
        </article>
      </div>

      <div className={styles.frame} aria-hidden="true">
        <span className={styles.top} />
        <span className={styles.right} />
        <span className={styles.bottom} />
        <span className={styles.left} />
      </div>
    </section>
  );
}
