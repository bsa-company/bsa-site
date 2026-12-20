import type { ComponentProps, ReactNode } from "react";
import { ArrowRight, ChevronRight, FileText, MessageSquareText, PackageCheck, Phone, Stamp, Truck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { WhatsAppIcon } from "@/components/ui/brand-icons";
import { buttonVariants } from "@/components/ui/button";
import { SectionHead } from "@/components/ui/section-head";
import { Media } from "@/components/visuals/media";
import type { Catalogue, CatalogueObject } from "@/lib/goodies/catalogue";
import { familyName, formatPrice, formatQuantity, objectName } from "@/lib/goodies/format";
import { getMedia } from "@/lib/media";
import { devisEntreprisesHref } from "@/lib/rayons";
import { absoluteUrl, jsonLd, type LocalizedHref } from "@/lib/seo";
import { phoneDisplay, site, whatsappHref } from "@/lib/site";
import { cn } from "@/lib/utils";

/**
 * Composants communs de la partie goodies (cahier des pages, partie A). Aucun nouveau style : classes, couleurs et
 * espacements des composants existants (premiers écrans des pages pôles et du configurateur, cartes photo des pôles,
 * « Comment ça marche », bloc d'appel final).
 */

/* ------------------------------------------------------------------------------------------------------------------ */
/* A10. Fil d'Ariane (+ JSON-LD BreadcrumbList, mêmes libellés)                                                       */
/* ------------------------------------------------------------------------------------------------------------------ */

export type Crumb = { name: string; href: LocalizedHref };

export async function Breadcrumb({ crumbs, tone = "clair" }: { crumbs: Crumb[]; tone?: "clair" | "sombre" }) {
  const t = await getTranslations("goodiesCommun.crumbs");
  const locale = (await getLocale()) as Locale;
  const dark = tone === "sombre";
  const linkClass = cn(
    "inline-flex min-h-11 min-w-11 items-center hover:underline",
    dark ? "hover:text-white" : "hover:text-noir",
  );
  return (
    <>
      <nav aria-label={t("aria")} className={dark ? undefined : "pt-4 md:pt-6"}>
        <ol className={cn("flex flex-wrap items-center gap-1 text-[0.8125rem] leading-5", dark ? "pr-16 text-gris-400 md:pr-0" : "text-gris-600")}>
          {crumbs.map((crumb, index) => {
            const last = index === crumbs.length - 1;
            return (
              <li key={`${crumb.name}-${index}`} className="contents">
                {index > 0 && (
                  <span aria-hidden="true">
                    <ChevronRight className="size-3.5" />
                  </span>
                )}
                {last ? (
                  <span aria-current="page" className={dark ? "text-white" : "text-noir"}>
                    {crumb.name}
                  </span>
                ) : (
                  <Link href={crumb.href} className={linkClass}>
                    {crumb.name}
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: crumbs.map((crumb, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: crumb.name,
            item: absoluteUrl(locale, crumb.href),
          })),
        })}
      />
    </>
  );
}

/** Premiers maillons : Accueil › Entreprises (› …). */
export async function entreprisesCrumbs(...rest: Crumb[]): Promise<Crumb[]> {
  const t = await getTranslations("goodiesCommun.crumbs");
  return [{ name: t("home"), href: "/" }, { name: t("entreprises"), href: "/entreprises" }, ...rest];
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* Gabarits de haut de page                                                                                           */
/* ------------------------------------------------------------------------------------------------------------------ */

/** Boutons d'un haut de page : pleine largeur et empilés en mobile (A6), côte à côte dès 768 px. */
export function HeroActions({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mt-8 flex flex-col gap-3 md:flex-row md:flex-wrap", className)}>{children}</div>;
}

/** Lien next-intl (chemin interne, avec paramètres, requête ou ancre). */
export type Href = ComponentProps<typeof Link>["href"];
type HeroLink = { label: string; href: Href | `#${string}`; arrow?: boolean };

function heroButton(link: HeroLink, variant: "principal" | "secondaire" | "principalSombre" | "secondaireSombre") {
  const className = cn(buttonVariants({ variant }), "w-full md:w-auto");
  const content = (
    <>
      {link.label}
      {link.arrow && <ArrowRight aria-hidden="true" className="arrow-slide" />}
    </>
  );
  return typeof link.href === "string" && link.href.startsWith("#") ? (
    <a key={link.label} href={link.href} className={className}>
      {content}
    </a>
  ) : (
    <Link key={link.label} href={link.href as Href} className={className}>
      {content}
    </Link>
  );
}

/**
 * « Gabarit simple » (haut de page du configurateur) : fil d'Ariane, sur-titre, H1, phrase, sans photo.
 * `primary` / `secondary` : boutons sous la phrase.
 */
export async function SimpleHero({
  crumbs,
  eyebrow,
  title,
  lead,
  children,
  primary,
  secondary,
  titleId = "page-titre",
}: {
  crumbs: Crumb[];
  eyebrow: string;
  title: string;
  lead?: ReactNode;
  children?: ReactNode;
  primary?: HeroLink;
  secondary?: HeroLink;
  titleId?: string;
}) {
  return (
    <section id="premier-ecran" data-theme="clair" aria-labelledby={titleId}>
      <div className="container-bsa">
        <Breadcrumb crumbs={crumbs} />
        <header className="mb-6 mt-2 max-w-3xl md:mb-10 md:mt-4">
          <p className="eyebrow">{eyebrow}</p>
          <h1 id={titleId} className="type-h2 mt-4">
            {title}
          </h1>
          {lead && <p className="mt-4 type-lead text-gris-600">{lead}</p>}
          {children}
          {(primary || secondary) && (
            <HeroActions>
              {primary && heroButton({ arrow: true, ...primary }, "principal")}
              {secondary && heroButton(secondary, "secondaire")}
            </HeroActions>
          )}
        </header>
      </div>
    </section>
  );
}

/**
 * « Gabarit photo » (haut de page de l'ancienne page Personnalisation) : fond noir, photo carrée `pole-logo.webp`
 * à droite (desktop) ou au-dessus (mobile) avec son texte alternatif, fil d'Ariane, sur-titre, H1, phrase, boutons.
 */
export async function PhotoHero({
  crumbs,
  eyebrow,
  title,
  lead,
  primary,
  secondary,
}: {
  crumbs: Crumb[];
  eyebrow: string;
  title: string;
  lead: string;
  primary?: HeroLink;
  secondary?: HeroLink;
}) {
  const ti = await getTranslations("images.poles");
  const source = await getMedia("/images/entreprises/pole-logo.webp");
  return (
    <section id="premier-ecran" data-theme="sombre" aria-labelledby="page-titre" className="relative overflow-hidden">
      <div className="container-bsa relative pb-12 pt-6 md:pb-16">
        <Breadcrumb crumbs={crumbs} tone="sombre" />
        <div className="mt-4 grid items-center gap-8 md:mt-6 lg:grid-cols-2 lg:gap-16">
          <div className="relative aspect-square overflow-hidden rounded-card lg:order-2">
            <Media
              slot="entreprises-logo"
              source={source}
              icon={Stamp}
              tone="sombre"
              alt={ti("logo")}
              sizes="(min-width: 80rem) 616px, (min-width: 64rem) 46vw, calc(100vw - 40px)"
              preload
              iconClassName="size-16 md:size-32"
            />
          </div>
          <div className="max-w-[640px] lg:order-1">
            <p className="eyebrow">{eyebrow}</p>
            <h1 id="page-titre" className="type-h1 mt-5">
              {title}
            </h1>
            <p className="mt-5 type-lead text-gris-400">{lead}</p>
            {(primary || secondary) && (
              <HeroActions>
                {primary && heroButton({ arrow: true, ...primary }, "principalSombre")}
                {secondary && heroButton(secondary, "secondaireSombre")}
              </HeroActions>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* A2. Carte objet                                                                                                    */
/* ------------------------------------------------------------------------------------------------------------------ */

/** Ligne de prix d'une carte : « À partir de … HT l'unité, pour … pièces » ou « Prix sur devis ». */
export async function priceLine(object: Pick<CatalogueObject, "priceFrom">, locale: string): Promise<string> {
  const t = await getTranslations("goodiesCommun.carte");
  return object.priceFrom
    ? t("priceFrom", {
        price: formatPrice(object.priceFrom.unitPriceCents, locale),
        minQty: formatQuantity(object.priceFrom.minQty, locale),
      })
    : t("priceOnRequest");
}

function CardShell({ href, children }: { href: Href; children: ReactNode }) {
  return (
    <Link href={href} className="card-photo flex h-full flex-col">
      {children}
    </Link>
  );
}

/**
 * Carte d'un objet du catalogue : photo `<img srcset>` (pas d'optimiseur Vercel), titre, ligne de prix ; toute la
 * carte est un seul lien vers la fiche. Pas de carte sans photo.
 */
export async function ObjectCard({
  object,
  heading = "h3",
  eager = false,
}: {
  object: CatalogueObject;
  heading?: "h2" | "h3" | "h4";
  eager?: boolean;
}) {
  const locale = await getLocale();
  if (!object.photo) return null;
  const Heading = heading;
  const photo = object.photo;
  return (
    <CardShell href={{ pathname: "/entreprises/catalogue/[famille]/[objet]", params: { famille: object.family, objet: object.slug } }}>
      <div className="relative aspect-square overflow-hidden rounded-card bg-gris-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={photo.w480}
          srcSet={`${photo.w160} 160w, ${photo.w480} 480w, ${photo.w900} 900w`}
          sizes="(min-width: 1024px) 33vw, (min-width: 768px) 50vw, 100vw"
          width={photo.width}
          height={photo.height}
          loading={eager ? "eager" : "lazy"}
          // Priorité basse : sans elle, React ajoute un <link rel="preload"> pour chaque image en chargement immédiat,
          // et ces indices arrivent aussi sur les pages qui préchargent celle-ci (avertissement « preloaded but not used »).
          fetchPriority={eager ? "low" : undefined}
          alt=""
          className="card-zoom absolute inset-0 size-full object-contain"
        />
      </div>
      <Heading className="type-h3 mt-4">{objectName(object, locale)}</Heading>
      <span className="mt-1 block type-small text-gris-600">{await priceLine(object, locale)}</span>
    </CardShell>
  );
}

/** Objets de secours (photos du configurateur) quand le catalogue est absent. */
export const FALLBACK_OBJECTS = ["mug", "gourde", "tshirt", "sweat", "doudoune", "totebag", "housse", "tapis"] as const;
export type FallbackId = (typeof FALLBACK_OBJECTS)[number];

/** Carte de secours : photo du configurateur, nom du configurateur, « Essayer avec mon logo » → configurateur. */
export async function FallbackCard({ id, heading = "h3", eager = false }: { id: FallbackId; heading?: "h2" | "h3" | "h4"; eager?: boolean }) {
  const t = await getTranslations();
  const Heading = heading;
  return (
    <CardShell href={{ pathname: "/entreprises/votre-logo", query: { objet: id } }}>
      <div className="relative aspect-square overflow-hidden rounded-card bg-gris-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/images/configurateur/${id}.webp`}
          width={1254}
          height={1254}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "low" : undefined}
          alt=""
          className="card-zoom absolute inset-0 size-full object-contain"
        />
      </div>
      <Heading className="type-h3 mt-4">{t(`configurateur.products.${id}.name` as "configurateur.products.mug.name")}</Heading>
      <span className="mt-1 block type-small text-gris-600">{t("goodiesCommun.carte.tryLogo")}</span>
    </CardShell>
  );
}

/** Grille des cartes (même grille que les « Trois pôles »). */
export function CardGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <ul data-reveal className={cn("grid gap-x-4 gap-y-10 md:grid-cols-2 lg:grid-cols-3", className)}>{children}</ul>;
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* A3. Prix, quantités et délais                                                                                      */
/* ------------------------------------------------------------------------------------------------------------------ */

const linkUnderline = "inline-flex min-h-11 items-center font-semibold text-noir underline underline-offset-4";

export async function PriceBlock({
  catalogue,
  family,
  sansTableau = false,
  hideCatalogueLink = false,
  flushTop = false,
}: {
  catalogue: Catalogue | null;
  family?: string;
  sansTableau?: boolean;
  hideCatalogueLink?: boolean;
  /** Après une autre section claire : pas de marge haute (sinon l'espacement entre les deux sections est doublé). */
  flushTop?: boolean;
}) {
  const t = await getTranslations("goodiesCommun.prix");
  const locale = await getLocale();
  const published = catalogue ? catalogue.objects.filter((object) => object.photo) : [];
  const withData = published.some((object) => object.moq !== null || object.leadTimeDays !== null);
  const showTable = !sansTableau && catalogue !== null && withData;
  const families = showTable
    ? catalogue!.families.filter((entry) => entry.count > 0 && (!family || entry.slug === family))
    : [];
  const rows = families.map((entry) => {
    const objects = published.filter((object) => object.family === entry.slug);
    const moqs = objects.map((object) => object.moq).filter((value): value is number => value !== null);
    const leads = objects.map((object) => object.leadTimeDays).filter((value): value is number => value !== null);
    const min = Math.min(...leads);
    const max = Math.max(...leads);
    return {
      slug: entry.slug,
      name: familyName(entry, locale),
      moq: moqs.length ? t("moqFrom", { n: formatQuantity(Math.min(...moqs), locale) }) : t("onRequest"),
      lead: leads.length ? (min === max ? t("leadOne", { n: min }) : t("leadRange", { min, max })) : t("onRequest"),
    };
  });

  return (
    <section id="prix" data-theme="clair" aria-labelledby="prix-titre" className={flushTop ? "pb-(--section-y)" : "section-y"}>
      <div className="container-bsa">
        <SectionHead id="prix-titre" eyebrow={t("eyebrow")} title={t("title")} />
        <div data-reveal className="mt-(--head-gap) max-w-3xl">
          <p className="type-lead text-gris-600">{t("p1")}</p>
          {rows.length > 0 ? (
            <div className="mt-6 overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <caption className="pb-3 text-left type-small font-semibold">{t("caption")}</caption>
                <thead>
                  <tr className="border-b border-gris-200 type-small text-gris-600">
                    <th scope="col" className="py-3 pr-4 font-semibold">{t("colFamily")}</th>
                    <th scope="col" className="py-3 pr-4 font-semibold">{t("colMoq")}</th>
                    <th scope="col" className="py-3 font-semibold">{t("colLead")}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.slug} className="border-b border-gris-200">
                      <th scope="row" className="py-3 pr-4 font-semibold">{row.name}</th>
                      <td className="py-3 pr-4 text-gris-600">{row.moq}</td>
                      <td className="py-3 text-gris-600">{row.lead}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-3 type-small text-gris-600">{t("note")}</p>
            </div>
          ) : (
            <p className="mt-4 text-gris-600">{t("p2")}</p>
          )}
          <p className="mt-4 text-gris-600">{t("p3")}</p>
          <div className="mt-8 flex flex-col gap-3 md:flex-row md:items-center md:gap-6">
            <Link href={devisEntreprisesHref("logo")} className={cn(buttonVariants({ variant: "principal" }), "w-full md:w-auto")}>
              {t("quote")}
              <ArrowRight aria-hidden="true" className="arrow-slide" />
            </Link>
            {!hideCatalogueLink && (
              <Link href="/entreprises/catalogue" className={linkUnderline}>
                {t("catalogue")}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* A4. Comment se passe une commande (6 étapes)                                                                       */
/* ------------------------------------------------------------------------------------------------------------------ */

const ORDER_ICONS = [MessageSquareText, Stamp, FileText, PackageCheck, FileText, Truck];

export async function OrderSteps({ theme = "clair", flushTop = false }: { theme?: "clair" | "gris"; flushTop?: boolean }) {
  const t = await getTranslations("goodiesCommun.commande");
  const steps = t.raw("items") as { title: string; text: string; chip: string }[];
  return (
    <section id="commande" data-theme={theme} aria-labelledby="commande-titre" className={flushTop ? "pb-(--section-y)" : "section-y"}>
      <div className="container-bsa">
        <SectionHead id="commande-titre" eyebrow={t("eyebrow")} title={t("title")} lead={t("lead")} />
        <ol data-reveal className="mt-(--head-gap) grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {steps.map((step, index) => {
            const Icon = ORDER_ICONS[index];
            return (
              <li key={step.title} className="flex flex-col rounded-card border border-gris-200 bg-white p-6">
                <div className="flex items-center justify-between">
                  <span
                    aria-hidden="true"
                    className="flex size-10 items-center justify-center rounded-field bg-noir font-display text-[1.0625rem] font-bold text-white"
                  >
                    {index + 1}
                  </span>
                  <Icon aria-hidden="true" className="size-7 text-gris-400" strokeWidth={1.5} />
                </div>
                <h3 className="type-h3 mt-6">
                  <span className="sr-only">{index + 1}. </span>
                  {step.title}
                </h3>
                <p className="mt-2 flex-1 type-small text-gris-600">{step.text}</p>
                <p className="mt-6 inline-flex w-fit items-center gap-2 rounded-pill bg-gris-100 px-3 py-1.5 text-[0.8125rem] font-semibold">
                  <span aria-hidden="true" className="size-1.5 rounded-full bg-noir" />
                  {step.chip}
                </p>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* A7. Appel à l'action de fin de page (carte sombre, photo cta-camion)                                              */
/* ------------------------------------------------------------------------------------------------------------------ */

export async function GoodiesCta() {
  const t = await getTranslations();
  const tc = await getTranslations("goodiesCommun.cta");
  const locale = await getLocale();
  const source = await getMedia("/images/commun/camion-gros-plan.webp");
  const linkClass = "-my-[13px] inline-block py-[13px] underline-offset-4 hover:text-white hover:underline";
  return (
    <section id="contact" data-theme="clair" aria-labelledby="contact-titre" className="pb-(--section-y)">
      <div className="container-bsa">
        <div
          data-theme="sombre"
          data-reveal
          className="relative isolate flex flex-col items-center overflow-hidden rounded-card px-5 py-16 text-center md:px-16 md:py-20"
        >
          <Media
            slot="cta-camion"
            source={source}
            icon={Truck}
            tone="sombre"
            alt={t("images.camion")}
            sizes="(min-width: 80rem) 1280px, calc(100vw - 40px)"
            veil="plein"
            className={cn("-z-10 bg-noir", !source && "[&>span]:hidden")}
            imageClassName="object-[30%_50%]"
          />
          <p className="eyebrow">{tc("eyebrow")}</p>
          <h2 id="contact-titre" className="type-h2 mt-4 max-w-[20ch]">
            {tc("title")}
          </h2>
          <p className="mx-auto mt-4 type-lead text-gris-400">{tc("lead")}</p>
          <div className="mt-8 flex w-full flex-col justify-center gap-3 md:w-auto md:flex-row md:flex-wrap">
            <Link href={devisEntreprisesHref("logo")} className={buttonVariants({ variant: "principalSombre" })}>
              {tc("quote")}
            </Link>
            <Link href="/entreprises/catalogue-a-vos-couleurs" className={buttonVariants({ variant: "secondaireSombre" })}>
              {tc("catalogue")}
            </Link>
            <a href={site.phone.href} className={buttonVariants({ variant: "secondaireSombre" })}>
              <Phone aria-hidden="true" />
              {tc("call", { phone: phoneDisplay(locale) })}
            </a>
          </div>
          <p className="mx-auto mt-6 type-small text-gris-400">
            <a href={`mailto:${site.email}`} className={linkClass}>
              {site.email}
            </a>
            <span aria-hidden="true"> · </span>
            <a href={site.linkedin} target="_blank" rel="noopener noreferrer" aria-label={t("common.linkedinLabel")} className={linkClass}>
              {t("common.linkedin")}
            </a>
            <span aria-hidden="true"> · </span>
            <a
              href={whatsappHref(t("common.whatsappMessage"))}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t("common.whatsappLabel")}
              className={linkClass}
            >
              <WhatsAppIcon className="mr-1 inline size-3.5 align-[-2px]" />
              {t("common.whatsapp")}
            </a>
            <span aria-hidden="true"> · </span>
            {t("common.hours")}
          </p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------------------------------------------------------ */
/* A9. Ligne « Objet absent »                                                                                         */
/* ------------------------------------------------------------------------------------------------------------------ */

export async function AbsentLine({ variant = "long", size = "lead" }: { variant?: "long" | "short"; size?: "lead" | "small" }) {
  const t = await getTranslations("goodiesCommun.absent");
  return (
    <p className={cn(size === "lead" ? "type-lead" : "type-small", "text-gris-600")}>
      {t(variant)}{" "}
      <Link href="/entreprises/sur-mesure" className="font-semibold text-noir underline underline-offset-4">
        {t("link")}
      </Link>
    </p>
  );
}

/** Section standard à fond clair : titre H2 (et sur-titre facultatif), contenu. */
export function GoodiesSection({
  id,
  eyebrow,
  title,
  children,
  theme = "clair",
  flushTop = false,
  className,
}: {
  id: string;
  eyebrow?: string;
  title: ReactNode;
  children: ReactNode;
  theme?: "clair" | "gris";
  flushTop?: boolean;
  className?: string;
}) {
  return (
    <section id={id} data-theme={theme} aria-labelledby={`${id}-titre`} className={cn(flushTop ? "pb-(--section-y)" : "section-y", className)}>
      <div className="container-bsa">
        <SectionHead id={`${id}-titre`} eyebrow={eyebrow} title={title} />
        <div className="mt-(--head-gap)">{children}</div>
      </div>
    </section>
  );
}

export { linkUnderline };
