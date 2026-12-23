import type { ReactElement, ReactNode } from "react";
import NextLink from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Accordion } from "@/components/ui/accordion";
import { SectionHead } from "@/components/ui/section-head";
import { MAP_NETWORK } from "@/components/visuals/network-map-data";
import { conditionMet } from "@/lib/goodies/conditions";
import { jsonLd } from "@/lib/seo";
import { isProductionSite, isTodo, phoneDisplay, site } from "@/lib/site";

/** Lien d'une réponse (cahier des pages, A5) : porte sur des mots déjà présents dans le texte. */
export type FaqLink = { texte: string; href: string; si?: string };
/** Question : `si` = condition d'affichage (lib/goodies/conditions.ts), `liens` = mots de la réponse rendus en liens. */
export type FaqItem = { id?: string; q: string; a: string; si?: string; liens?: FaqLink[] };

const linkClass = "font-semibold text-noir underline underline-offset-4";

/** Réponse affichée : les mots de chaque lien (première occurrence) deviennent un lien, le reste reste du texte. */
export function answerWithLinks(text: string, links: FaqLink[] = []): ReactNode {
  let parts: (string | ReactElement)[] = [text];
  links
    .filter((link) => conditionMet(link.si))
    .forEach((link, linkIndex) => {
      let done = false;
      parts = parts.flatMap((part): (string | ReactElement)[] => {
        if (done || typeof part !== "string") return [part];
        const at = part.indexOf(link.texte);
        if (at < 0) return [part];
        done = true;
        const anchor =
          link.href.startsWith("/") ? (
            <NextLink key={`l${linkIndex}`} href={link.href} className={linkClass}>
              {link.texte}
            </NextLink>
          ) : (
            <a key={`l${linkIndex}`} href={link.href} className={linkClass}>
              {link.texte}
            </a>
          );
        return [part.slice(0, at), anchor, part.slice(at + link.texte.length)];
      });
    });
  return <>{parts}</>;
}

/**
 * FAQ en accordéon (toutes fermées au chargement, réponses dans le HTML). `namespace` : sur-titre et titre ;
 * `itemsKey` : tableau des questions (par défaut `{namespace}.items`). Un seul tableau par langue produit l'affichage
 * et le JSON-LD FAQPage (`structuredData`) : le `text` est la réponse affichée, mot pour mot, sans balise.
 * Les réponses « TODO-RAPHY » sont masquées en production et toujours exclues du JSON-LD.
 */
export async function FaqSection({
  namespace = "faq",
  itemsKey,
  structuredData = false,
  theme = "clair",
  eyebrow,
  title,
  flushTop = false,
}: {
  /** Après une autre section claire : pas de marge haute (espacement non doublé). */
  flushTop?: boolean;
  namespace?: string;
  itemsKey?: string;
  structuredData?: boolean;
  theme?: "clair" | "gris";
  /** Sur-titre et titre donnés directement (sinon `{namespace}.eyebrow` et `{namespace}.title`). */
  eyebrow?: string;
  title?: string;
}) {
  const t = await getTranslations();
  const locale = await getLocale();
  const fill = (text: string) =>
    text
      .replace("{phone}", phoneDisplay(locale))
      .replace("{email}", site.email)
      .replace("{countries}", String(MAP_NETWORK.length));
  // Clés dynamiques (namespaces de FAQ) : les messages sont lus tels quels.
  const raw = t.raw((itemsKey ?? `${namespace}.items`) as "faq.items") as FaqItem[];
  const all = raw.filter((item) => conditionMet(item.si)).map((item) => ({ ...item, a: fill(item.a) }));
  const validated = all.filter((item) => !isTodo(item.a));
  const items = isProductionSite ? validated : all;
  if (items.length === 0) return null;

  return (
    <section id="faq" data-theme={theme} aria-labelledby="faq-titre" className={flushTop ? "pb-(--section-y)" : "section-y"}>
      <div className="container-bsa">
        <SectionHead
          id="faq-titre"
          eyebrow={eyebrow ?? t(`${namespace}.eyebrow` as "faq.eyebrow")}
          title={title ?? t(`${namespace}.title` as "faq.title")}
          align="center"
        />
        <div data-reveal className="mx-auto mt-(--head-gap) max-w-[48rem]">
          <Accordion items={items.map((item) => ({ q: item.q, a: answerWithLinks(item.a, item.liens) }))} />
        </div>
      </div>
      {structuredData && validated.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={jsonLd({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            inLanguage: locale,
            mainEntity: validated.map((item) => ({
              "@type": "Question",
              name: item.q,
              acceptedAnswer: { "@type": "Answer", text: item.a },
            })),
          })}
        />
      )}
    </section>
  );
}
