import { Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { SectionHead } from "@/components/ui/section-head";
import { phoneDisplay, site } from "@/lib/site";

type Item = { q: string; a: string };

/** FAQ centrée, en accordéons natifs (details/summary) : accessibles sans JavaScript. */
export async function FaqSection() {
  const t = await getTranslations("faq");
  const locale = await getLocale();
  const items = t.raw("items") as Item[];
  const fill = (text: string) => text.replace("{phone}", phoneDisplay(locale)).replace("{email}", site.email);

  return (
    <section id="faq" data-theme="clair" aria-labelledby="faq-titre" className="section-y scroll-mt-(--sticky-h)">
      <div className="container-bsa">
        <SectionHead id="faq-titre" eyebrow={t("eyebrow")} title={t("title")} align="center" />
        <div className="mx-auto mt-8 max-w-[47.75rem] border-t border-line">
          {items.map((item) => (
            <details key={item.q} className="group border-b border-line">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-5 px-1 py-5 font-display text-[1.0625rem] font-semibold tracking-[-0.01em] md:text-[1.1875rem] [&::-webkit-details-marker]:hidden">
                {item.q}
                <Plus
                  aria-hidden="true"
                  className="size-5 shrink-0 transition-transform duration-300 ease-(--ease-carte) group-open:rotate-45"
                  strokeWidth={2.2}
                />
              </summary>
              <p className="max-w-[60ch] px-1 pb-6 text-encre-2">{fill(item.a)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
