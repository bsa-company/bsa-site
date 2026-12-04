import { ArrowRight, ChevronRight, Truck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { PoleCards } from "@/components/entreprises/pole-cards";
import { buttonVariants } from "@/components/ui/button";
import { Media } from "@/components/visuals/media";
import { getMedia } from "@/lib/media";
import { devisEntreprisesHref, poleHref, type Pole } from "@/lib/rayons";
import { absoluteUrl, jsonLd } from "@/lib/seo";
import { isProductionSite, isTodo } from "@/lib/site";
import { cn } from "@/lib/utils";

type Family = { name: string; items: string[] };

const pillList = (items: string[]) => (
  <ul className="flex flex-wrap gap-2">
    {items.map((item) => (
      <li key={item} className="pill pill-static">
        {item}
      </li>
    ))}
  </ul>
);

/**
 * Page d'un pôle de l'univers Entreprises (session 3), même gabarit que les pages rayons : fil d'Ariane,
 * premier écran noir avec la photo carrée du pôle (à droite en desktop, au-dessus en mobile), H1 et texte court ;
 * puis le contenu du pôle, l'appel au devis (pôle pré-coché) et les 2 autres pôles.
 */
export async function PolePage({ pole }: { pole: Pole }) {
  const locale = (await getLocale()) as Locale;
  const t = await getTranslations("polePages");
  const tp = await getTranslations(`polePages.${pole.key}`);
  const tpo = await getTranslations("poles");
  const ti = await getTranslations("images.poles");
  const source = await getMedia(pole.image);

  const crumbs = [
    { name: t("home"), url: absoluteUrl(locale, "/") },
    { name: t("entreprises"), url: absoluteUrl(locale, "/entreprises") },
    { name: tpo(`${pole.key}.nav`), url: absoluteUrl(locale, (l) => poleHref(pole, l)) },
  ];

  return (
    <>
      {/* ---------- Premier écran ---------- */}
      <section id="premier-ecran" data-theme="sombre" aria-labelledby="pole-titre" className="relative overflow-hidden">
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
                <Link href="/entreprises" className="inline-flex min-h-11 min-w-11 items-center hover:text-white hover:underline">
                  {t("entreprises")}
                </Link>
              </li>
              <li aria-hidden="true">
                <ChevronRight className="size-3.5" />
              </li>
              <li aria-current="page" className="text-white">
                {tpo(`${pole.key}.nav`)}
              </li>
            </ol>
          </nav>

          <div className="mt-4 grid items-center gap-8 md:mt-6 lg:grid-cols-2 lg:gap-16">
            <div className="relative aspect-square overflow-hidden rounded-card lg:order-2">
              <Media
                slot={`entreprises-${pole.key}`}
                source={source}
                icon={pole.icon}
                tone="sombre"
                alt={ti(pole.key)}
                sizes="(min-width: 80rem) 616px, (min-width: 64rem) 46vw, calc(100vw - 40px)"
                preload
                iconClassName="size-16 md:size-32"
              />
            </div>
            <div className="max-w-[640px] lg:order-1">
              <p className="eyebrow">{t("entreprises")}</p>
              <h1 id="pole-titre" className="type-h1 mt-5">
                {tp("title")}
              </h1>
              <p className="mt-5 type-lead text-gris-400">{tp("lead")}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Contenu du pôle ---------- */}
      <section data-theme="clair" aria-labelledby="familles-titre" className="section-y">
        <div className="container-bsa">
          <h2 id="familles-titre" className="type-h2" data-reveal>
            {t("families")}
          </h2>

          {pole.key === "logo" && (
            <>
              <div data-reveal className="mt-(--head-gap) grid gap-x-8 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
                {(tp.raw("families") as Family[]).map((family) => (
                  <div key={family.name}>
                    <h3 className="type-h3">{family.name}</h3>
                    <div className="mt-4">{pillList(family.items)}</div>
                  </div>
                ))}
              </div>

              <div
                data-theme="sombre"
                data-reveal
                className="grain relative mt-16 flex flex-col gap-8 overflow-hidden rounded-card p-8 md:flex-row md:items-end md:justify-between md:p-12"
              >
                <div>
                  <p className="eyebrow">{tp("tryEyebrow")}</p>
                  <h3 className="type-h2 mt-4">{tp("tryTitle")}</h3>
                  <p className="mt-4 type-lead text-gris-400">{tp("tryText")}</p>
                </div>
                <Link
                  href="/entreprises/votre-logo"
                  className={cn(buttonVariants({ variant: "principalSombre" }), "w-full md:w-auto")}
                >
                  {tp("tryCta")}
                  <ArrowRight aria-hidden="true" className="arrow-slide" />
                </Link>
              </div>
            </>
          )}

          {pole.key === "supplies" && (
            <>
              <div data-reveal className="mt-(--head-gap)">
                {pillList(tp.raw("items") as string[])}
              </div>
              <div
                data-reveal
                className="mt-16 flex flex-col gap-6 rounded-card border border-gris-200 bg-white p-6 md:flex-row md:items-start md:p-10"
              >
                <span aria-hidden="true" className="grain relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-card bg-gris-100">
                  <Truck className="size-6" strokeWidth={1.75} />
                </span>
                <div>
                  <p className="eyebrow">{tp("principleEyebrow")}</p>
                  <h3 className="type-h3 mt-3">{tp("principleTitle")}</h3>
                  <p className="mt-2 text-gris-600">{tp("principleText")}</p>
                  {!(isProductionSite && isTodo(tp("frequency"))) && (
                    <p className="mt-3 type-small font-semibold">{tp("frequency")}</p>
                  )}
                </div>
              </div>
            </>
          )}

          {pole.key === "tech" && (
            <>
              <div data-reveal className="mt-(--head-gap)">
                {pillList(tp.raw("items") as string[])}
              </div>
              <div
                data-reveal
                className="mt-16 flex flex-col gap-6 rounded-card border border-gris-200 bg-white p-6 md:flex-row md:items-start md:p-10"
              >
                <span aria-hidden="true" className="grain relative flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-card bg-gris-100">
                  <pole.icon className="size-6" strokeWidth={1.75} />
                </span>
                <div>
                  <p className="eyebrow">{tp("resellerEyebrow")}</p>
                  <h3 className="type-h3 mt-3">{tp("resellerTitle")}</h3>
                  <p className="mt-2 text-gris-600">{tp("resellerText")}</p>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ---------- Appel au devis (pôle pré-coché) ---------- */}
      <section data-theme="clair" aria-labelledby="devis-pole-titre" className="pb-(--section-y)">
        <div className="container-bsa">
          <div
            data-theme="sombre"
            data-reveal
            className="grain relative flex flex-col gap-8 overflow-hidden rounded-card p-8 md:flex-row md:items-end md:justify-between md:p-16"
          >
            <div>
              <h2 id="devis-pole-titre" className="type-h2 max-w-[18ch]">
                {t("ctaTitle")}
              </h2>
              <p className="mt-4 type-lead text-gris-400">{t("ctaText")}</p>
            </div>
            <Link
              href={devisEntreprisesHref(pole.key)}
              className={cn(buttonVariants({ variant: "principalSombre" }), "w-full md:w-auto")}
            >
              {t("ctaButton")}
              <ArrowRight aria-hidden="true" className="arrow-slide" />
            </Link>
          </div>
        </div>
      </section>

      {/* ---------- Les 2 autres pôles ---------- */}
      <section data-theme="clair" aria-labelledby="autres-poles-titre" className="pb-(--section-y)">
        <div className="container-bsa">
          <h2 id="autres-poles-titre" className="type-h2">
            {t("others")}
          </h2>
          <PoleCards exclude={pole.key} className="mt-(--head-gap)" />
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
