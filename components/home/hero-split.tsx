import { ArrowRight, Building2, Check, Truck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";
import { Media } from "@/components/visuals/media";
import { getMedia } from "@/lib/media";
import { devisHref } from "@/lib/rayons";
import { mailtoHref } from "@/lib/site";
import { cn } from "@/lib/utils";
import styles from "./hero-split.module.css";

/** Photos des panneaux (docs/images-a-generer.md : `accueil-sourcing`, `accueil-entreprises`). */
export const ACCUEIL_SOURCING_IMAGE = "/images/accueil/sourcing.webp";
export const ACCUEIL_ENTREPRISES_IMAGE = "/images/accueil/entreprises.webp";

/**
 * Premier écran de l'accueil (partie B1, photos de la session 2 bis) : deux panneaux de 50 %.
 * - Sourcing : photo du camion BSA, texte blanc dans le ciel, voile noir 55 % (haut) → 0 % (milieu),
 *   bouton principal blanc + secondaire contour blanc.
 * - Entreprises : photo des produits NOVA, texte noir sur le mur clair, voile blanc 40 % → 0 % derrière
 *   le texte (contraste AA), bouton principal noir + secondaire contour noir.
 * - Fonds unis (noir / gris 100) dessous, en secours.
 * Survol (desktop) : la photo du panneau survolé zoome à 1,04 (600 ms), l'autre panneau reçoit un voile
 * noir supplémentaire de 15 % (300 ms). Les panneaux gardent toujours 50 % de largeur.
 */
export async function HeroSplit() {
  const t = await getTranslations();
  const [sourcing, entreprises] = await Promise.all([
    getMedia(ACCUEIL_SOURCING_IMAGE),
    getMedia(ACCUEIL_ENTREPRISES_IMAGE),
  ]);

  const panels = [
    {
      key: "sourcing" as const,
      href: "/sourcing" as const,
      theme: "sombre" as const,
      source: sourcing,
      icon: Truck,
      alt: t("images.accueilSourcing"),
    },
    {
      key: "entreprises" as const,
      href: "/entreprises" as const,
      theme: "gris" as const,
      source: entreprises,
      icon: Building2,
      alt: t("images.accueilEntreprises"),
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
          const dark = panel.theme === "sombre";
          const quoteClass = cn(buttonVariants({ variant: dark ? "secondaireSombre" : "secondaire" }), styles.button);
          return (
            <article
              key={panel.key}
              data-theme={panel.theme}
              data-panel={panel.key}
              data-photo={panel.source ? "" : undefined}
              className={cn(styles.panel, !panel.source && "grain")}
              aria-labelledby={`panneau-${panel.key}`}
            >
              {panel.source && (
                <div className={styles.media}>
                  <Media
                    slot={`accueil-${panel.key}`}
                    source={panel.source}
                    icon={panel.icon}
                    tone={dark ? "sombre" : "clair"}
                    alt={panel.alt}
                    sizes="(min-width: 64rem) 50vw, 100vw"
                    preload={panel.key === "sourcing"}
                    eager
                    veil={dark ? "haut" : "blanc-haut"}
                    className={dark ? "bg-noir" : "bg-gris-100"}
                    imageClassName={styles.photo}
                  />
                  <span aria-hidden="true" className={styles.dim} />
                </div>
              )}

              <div className={styles.content}>
                <div className={styles.head}>
                  <p className="eyebrow">{t(`hero.${panel.key}.eyebrow`)}</p>
                  <h2 id={`panneau-${panel.key}`} className={cn("type-h1", styles.title)}>
                    {t(`hero.${panel.key}.title`)}
                  </h2>
                </div>

                <div className={styles.body}>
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
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
