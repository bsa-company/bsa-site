import { ArrowRight, Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { PhotoSlot } from "@/components/visuals/photo-slot";
import { HERO_TONES } from "@/lib/rayons";
import { mailtoHref } from "@/lib/site";
import { cn } from "@/lib/utils";
import styles from "./hero-split.module.css";

type Stat = { value: string; label: string };

/** Premier écran de l'accueil : deux panneaux photo, Sourcing et Entreprises. */
export async function HeroSplit() {
  const t = await getTranslations();

  const panels = [
    {
      key: "sourcing" as const,
      href: "/sourcing" as const,
      slot: "accueil-hero-sourcing",
      tone: HERO_TONES.sourcing,
      subject: t("common.quoteSubjectSourcing"),
    },
    {
      key: "entreprises" as const,
      href: "/entreprises" as const,
      slot: "accueil-hero-entreprises",
      tone: HERO_TONES.entreprises,
      subject: t("common.quoteSubjectEntreprises"),
    },
  ];

  return (
    <section aria-labelledby="hero-titre">
      <h1 id="hero-titre" className="sr-only">
        {t("hero.title")}
      </h1>
      <div className={styles.panels}>
        {panels.map((panel) => {
          const checks = t.raw(`hero.${panel.key}.checks`) as string[];
          const stats = t.raw(`hero.${panel.key}.stats`) as Stat[];
          return (
            <article key={panel.key} className={styles.panel} aria-labelledby={`panneau-${panel.key}`}>
              <PhotoSlot slot={panel.slot} tone={panel.tone} className={styles.photo} priority />
              <div aria-hidden="true" className={styles.veil} />

              <div className={styles.content}>
                <p className="eyebrow text-white">{t(`hero.${panel.key}.eyebrow`)}</p>
                <h2 id={`panneau-${panel.key}`} className={styles.title}>
                  {t(`hero.${panel.key}.title`)}
                </h2>
                <p className={styles.lead}>{t(`hero.${panel.key}.lead`)}</p>

                <div className={styles.actions}>
                  <Link href={panel.href} className={cn(buttonVariants({ variant: "blanc" }), styles.stretch)}>
                    {t(`hero.${panel.key}.cta`)}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                  <a
                    href={mailtoHref(panel.subject)}
                    className={cn(buttonVariants({ variant: "contourBlanc" }), styles.raised)}
                  >
                    {t("common.quote")}
                  </a>
                </div>

                <div className={cn(styles.bottom, styles.raised)}>
                  <ul className={cn(styles.glass, styles.checks)}>
                    {checks.map((check) => (
                      <li key={check}>
                        <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2.6} />
                        {check}
                      </li>
                    ))}
                  </ul>
                  <dl className={cn(styles.glass, styles.stats)}>
                    {stats.map((stat) => (
                      <div key={stat.label} className="flex flex-col-reverse">
                        <dt className={styles.statLabel}>{stat.label}</dt>
                        <dd className={styles.statValue}>{stat.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
