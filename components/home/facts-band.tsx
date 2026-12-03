import { getTranslations } from "next-intl/server";
import { Marquee } from "@/components/motion/marquee";

/**
 * Bandeau défilant sous le premier écran (emplacement du bandeau des marques des sites de distribution).
 * TODO-RAPHY : quand les logos officiels des marques distribuées seront fournis, ce bandeau affichera ces logos.
 * En attendant : les arguments validés de BSA, en grands caractères.
 */
export async function FactsBand() {
  const t = await getTranslations("facts");
  const items = t.raw("items") as string[];

  return (
    <section data-theme="clair" aria-label={t("label")} className="border-b border-line py-8">
      <p className="text-center text-[0.75rem] font-semibold uppercase tracking-[0.14em] text-encre-2">{t("label")}</p>
      <Marquee
        label={t("label")}
        items={items}
        separator={<span className="block size-1.5 rounded-full bg-encre" />}
        className="mt-5 font-display text-[1.625rem] font-extrabold tracking-[-0.02em] md:text-[2rem]"
      />
    </section>
  );
}
