import { ArrowRight, ChevronRight, Tag } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { BrandLogo } from "@/components/brands/brand-logo";
import { MddSteps } from "@/components/sourcing/mdd-section";
import { OneShotBlock } from "@/components/sourcing/oneshot-block";
import { ToyBrands } from "@/components/sourcing/toy-brands";
import { buttonVariants } from "@/components/ui/button";
import { Media } from "@/components/visuals/media";
import brandStyles from "@/components/brands/brands.module.css";
import { brandsForRayon } from "@/lib/brands";
import { getMedia } from "@/lib/media";
import { RAYONS, devisHref, rayonHref, type Rayon } from "@/lib/rayons";
import { absoluteUrl, jsonLd } from "@/lib/seo";
import { cn } from "@/lib/utils";

/** Page rayon (partie E). */
export async function RayonPage({ rayon }: { rayon: Rayon }) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("rayonPage");
  const tp = await getTranslations(`rayonPages.${rayon.key}`);
  const tr = await getTranslations("rayons");
  const tb = await getTranslations("brands");
  const ti = await getTranslations("images.rayons");
  const products = tp.raw("products") as string[];
  const brands = brandsForRayon(rayon.key);
  const others = RAYONS.filter((other) => other.key !== rayon.key);
  // Une seule image carrée par rayon (docs/images-a-generer.md) : carte de la grille et premier écran.
  const source = await getMedia(rayon.image);
  // Textes propres aux pages MDD, One Shot et Jouets (`rayonPages.*.texts`, sessions 14 et 15), sinon les textes communs des rayons.
  const text = (key: "products" | "brands" | "mddTitle" | "mddText" | "ctaTitle" | "others") =>
    tp.has(`texts.${key}` as "title") ? tp(`texts.${key}` as "title") : t(key);
  const isMdd = rayon.key === "mdd";
  const isOneShot = rayon.key === "oneshot";

  const crumbs = [
    { name: t("home"), url: absoluteUrl(locale, "/") },
    { name: t("sourcing"), url: absoluteUrl(locale, "/sourcing") },
    { name: tr(rayon.key), url: absoluteUrl(locale, (l) => rayonHref(rayon, l)) },
  ];

  return (
    <>
      {/* ---------- Premier écran : fond noir ; photo carrée du rayon à droite (desktop, 50 %, arrondi 16 px),
          au-dessus du texte en mobile (1:1) ; sans photo, emplacement sombre avec l'icône du rayon ---------- */}
      <section id="premier-ecran" data-theme="sombre" aria-labelledby="rayon-titre" className="relative overflow-hidden">
        <div className="container-bsa relative pb-12 pt-6 md:pb-16">
          <nav aria-label={t("breadcrumb")}>
            <ol className="flex flex-wrap items-center gap-1 pr-16 text-[0.8125rem] leading-5 text-gris-400 md:pr-0">
              <li>
                <Link href="/" className="inline-flex min-h-11 min-w-11 items-center hover:text-white hover:underline">
                  {t("home")}
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="size-3.5" />
              </li>
              <li>
                <Link href="/sourcing" className="inline-flex min-h-11 min-w-11 items-center hover:text-white hover:underline">
                  {t("sourcing")}
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="size-3.5" />
              </li>
              <li aria-current="page" className="text-white">
                {tr(rayon.key)}
              </li>
            </ol>
          </nav>

          <div className="mt-4 grid items-center gap-8 md:mt-6 lg:grid-cols-2 lg:gap-16">
            <div className="relative aspect-square overflow-hidden rounded-card lg:order-2">
              <Media
                slot={`rayon-${rayon.key}`}
                source={source}
                icon={rayon.icon}
                tone="sombre"
                alt={ti(rayon.key)}
                sizes="(min-width: 80rem) 616px, (min-width: 64rem) 46vw, calc(100vw - 40px)"
                preload
                iconClassName="size-16 md:size-32"
              />
            </div>
            <div className="max-w-[640px] lg:order-1">
              <p className="eyebrow">{t("sourcing")}</p>
              <h1 id="rayon-titre" className="type-h1 mt-5">
                {tp("title")}
              </h1>
              <p className="mt-5 type-lead text-gris-400">{tp("lead")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Types de produits et marques du rayon ---------- */}
      <section data-theme="clair" aria-labelledby="produits-titre" className="section-y">
        <div className="container-bsa">
          <div data-reveal>
            <h2 id="produits-titre" className="type-h2">
              {text("products")}
            </h2>
            <ul className="mt-(--head-gap) flex flex-wrap gap-2">
              {products.map((product) => (
                <li key={product} className="pill pill-static">
                  {product}
                </li>
              ))}
            </ul>
          </div>

          {rayon.key === "jouets" && <ToyBrands title={text("brands")} />}

          {brands.length > 0 && (
            <div data-reveal className="mt-16 border-t border-gris-200 pt-16">
              <h2 className="type-h2">{text("brands")}</h2>
              <ul className={cn(brandStyles.static, "mt-(--head-gap)")}>
                {brands.map((brand) => (
                  <li key={brand.key} className={brandStyles.item}>
                    <BrandLogo brand={brand} alt={tb("alt", { name: brand.name })} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* ---------- MDD dans ce rayon (MDD : les étapes ; One Shot : l'inscription par e-mail) ---------- */}
      <section
        data-theme={isOneShot ? "clair" : "gris"}
        aria-labelledby={isOneShot ? "oneshot-titre" : "mdd-rayon-titre"}
        className={isOneShot ? "pb-(--section-y)" : "section-y"}
      >
        <div className="container-bsa">
          {isOneShot ? (
            <OneShotBlock />
          ) : isMdd ? (
            <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
              <div data-reveal>
                <h2 id="mdd-rayon-titre" className="type-h2">
                  {text("mddTitle")}
                </h2>
                <p className="mt-5 type-lead text-gris-600">{text("mddText")}</p>
                <Link href={devisHref("mdd", "mdd")} className={cn(buttonVariants({ variant: "principal" }), "mt-8")}>
                  {t("mddCta")}
                  <ArrowRight aria-hidden="true" className="arrow-slide" />
                </Link>
              </div>
              <MddSteps />
            </div>
          ) : (
            <div data-reveal className="flex flex-col gap-8 rounded-card border border-gris-200 bg-white p-6 md:flex-row md:items-center md:p-10">
              <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-card bg-gris-100">
                <Tag className="size-6" strokeWidth={1.75} />
              </span>
              <div className="flex-1">
                <h2 id="mdd-rayon-titre" className="type-h3">
                  {text("mddTitle")}
                </h2>
                <p className="mt-2 text-gris-600">{text("mddText")}</p>
              </div>
              <Link href={devisHref(rayon.key, "mdd")} className={cn(buttonVariants({ variant: "secondaire" }), "w-full md:w-auto")}>
                {t("mddCta")}
                <ArrowRight aria-hidden="true" className="arrow-slide" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* ---------- Appel à l'action devis ---------- */}
      <section data-theme="clair" aria-labelledby="devis-rayon-titre" className={isOneShot ? "pb-(--section-y)" : "section-y"}>
        <div className="container-bsa">
          <div data-theme="sombre" data-reveal className="grain relative flex flex-col gap-8 overflow-hidden rounded-card p-8 md:flex-row md:items-end md:justify-between md:p-16">
            <div>
              <h2 id="devis-rayon-titre" className="type-h2 max-w-[18ch]">
                {text("ctaTitle")}
              </h2>
              <p className="mt-4 type-lead text-gris-400">{t("ctaText")}</p>
            </div>
            <Link href={devisHref(rayon.key)} className={cn(buttonVariants({ variant: "principalSombre" }), "w-full md:w-auto")}>
              {t("ctaButton")}
              <ArrowRight aria-hidden="true" className="arrow-slide" />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- Les autres rayons ---------- */}
      <section data-theme="clair" aria-labelledby="autres-titre" className="pb-(--section-y)">
        <div className="container-bsa">
          <h2 id="autres-titre" className="type-h2">
            {text("others")}
          </h2>
          <ul data-reveal className="mt-(--head-gap) grid grid-cols-2 gap-3 lg:grid-cols-5">
            {others.map((other) => (
              <li key={other.key}>
                <Link
                  href={rayonHref(other, locale)}
                  className="card-lift flex h-full min-h-20 items-center gap-3 rounded-card border border-gris-200 bg-white p-4"
                >
                  <span aria-hidden="true" className="grain relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-field bg-gris-100">
                    <other.icon className="size-5 text-noir" strokeWidth={1.5} />
                  </span>
                  <span className="text-[0.9375rem] font-semibold leading-5">{tr(other.key)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: crumbs.map((crumb, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: crumb.name,
            item: crumb.url,
          })),
        })}
      />
    </>
  );
}
