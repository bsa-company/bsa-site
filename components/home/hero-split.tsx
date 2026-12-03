import { ArrowRight, Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { devisHref } from "@/lib/rayons";
import { mailtoHref } from "@/lib/site";
import { cn } from "@/lib/utils";
import styles from "./hero-split.module.css";

/**
 * Premier écran de l'accueil (partie B1) : deux panneaux unis avec grain léger.
 * - Sourcing : fond noir, textes blancs, bouton principal blanc + secondaire contour blanc.
 * - Entreprises : fond gris 100, textes noirs, bouton principal noir + secondaire contour noir.
 * Au survol (desktop), le panneau visé passe de flex 1 à 1.25 en 500 ms ; le texte de l'autre à 70 %.
 */
export async function HeroSplit() {
  const t = await getTranslations();

  const panels = [
    { key: "sourcing" as const, href: "/sourcing" as const, theme: "sombre" as const },
    { key: "entreprises" as const, href: "/entreprises" as const, theme: "gris" as const },
  ];

  return (
    <section aria-labelledby="hero-titre">
      <h1 id="hero-titre" className="sr-only">
        {t("hero.title")}
      </h1>
      <div className={styles.panels}>
        {panels.map((panel) => {
          const checks = t.raw(`hero.${panel.key}.checks`) as string[];
          const dark = panel.theme === "sombre";
          const quoteClass = cn(buttonVariants({ variant: dark ? "secondaireSombre" : "secondaire" }), styles.button);
          return (
            <article
              key={panel.key}
              data-theme={panel.theme}
              className={cn(styles.panel, "grain")}
              aria-labelledby={`panneau-${panel.key}`}
            >
              <div className={styles.content}>
                <p className="eyebrow">{t(`hero.${panel.key}.eyebrow`)}</p>
                <h2 id={`panneau-${panel.key}`} className={cn("type-h1", styles.title)}>
                  {t(`hero.${panel.key}.title`)}
                </h2>
                <p className={cn("type-lead text-fg-muted", styles.lead)}>{t(`hero.${panel.key}.lead`)}</p>

                <div className={styles.actions}>
                  <Link
                    href={panel.href}
                    className={cn(buttonVariants({ variant: dark ? "principalSombre" : "principal" }), styles.button)}
                  >
                    {t(`hero.${panel.key}.cta`)}
                    <ArrowRight aria-hidden="true" className="arrow-slide" />
                  </Link>
                  {dark ? (
                    <Link href={devisHref()} className={quoteClass}>
                      {t("common.quote")}
                    </Link>
                  ) : (
                    <a href={mailtoHref(t("common.quoteSubjectEntreprises"))} className={quoteClass}>
                      {t("common.quote")}
                    </a>
                  )}
                </div>

                <ul className={styles.checks}>
                  {checks.map((check) => (
                    <li key={check}>
                      <Check aria-hidden="true" className="mt-[3px] size-4 shrink-0" strokeWidth={2.5} />
                      {check}
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
