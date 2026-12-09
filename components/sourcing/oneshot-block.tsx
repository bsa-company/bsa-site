import { Zap } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { OneShotForm } from "@/components/sourcing/oneshot-form";
import { ScopedIntl } from "@/components/ui/scoped-intl";
import { Media } from "@/components/visuals/media";
import { formsServerMode } from "@/lib/formulaires/serveur";
import { getMedia } from "@/lib/media";
import { RAYONS } from "@/lib/rayons";
import { phoneDisplay } from "@/lib/site";

/** Photo du rayon One Shot (la palette), docs/images-a-generer.md → `rayon-oneshot`. */
const ONESHOT_IMAGE = RAYONS.find((rayon) => rayon.key === "oneshot")!.image;

/**
 * Opportunités One Shot (partie D5) : bloc noir arrondi (16 px), padding 64 px (32 px en mobile).
 * Session 4 : vrai formulaire d'inscription (e-mail, nom, société, enseigne, consentement), à la place du mailto.
 * Session 5 : photo de la palette (rayon One Shot) — à droite à partir de 1024 px (45 % de la largeur, hauteur du
 * bloc, arrondi 12 px, zoom à 1,04 au survol) ; au-dessus du formulaire en 16:9 en dessous de 1024 px.
 * Le formulaire occupe la colonne de gauche : ses champs passent sur 2 colonnes dès qu'elle fait 512 px (`@container`).
 */
export async function OneShotBlock({ as: Heading = "h2" }: { as?: "h2" | "h3" }) {
  const t = await getTranslations("sourcingPage.oneshot");
  const ti = await getTranslations("images.rayons");
  const locale = await getLocale();
  const source = await getMedia(ONESHOT_IMAGE);

  return (
    <div
      data-theme="sombre"
      data-reveal
      className="grain relative grid overflow-hidden rounded-card p-8 md:p-16 lg:grid-cols-[minmax(0,1fr)_45%] lg:gap-x-12"
    >
      <div className="lg:col-start-1 lg:row-start-1">
        <p className="eyebrow">{t("eyebrow")}</p>
        <Heading id="oneshot-titre" className="type-h2 mt-4 max-w-[18ch]">
          {t("title")}
        </Heading>
        <p className="mt-4 type-lead text-gris-400">{t("text")}</p>
      </div>
      <div className="oneshot-photo relative mt-8 aspect-video overflow-hidden rounded-[12px] lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mt-0 lg:aspect-auto">
        <Media
          slot="rayon-oneshot"
          source={source}
          icon={Zap}
          tone="sombre"
          alt={ti("oneshot")}
          sizes="(min-width: 80rem) 520px, (min-width: 64rem) 40vw, (min-width: 48rem) calc(100vw - 192px), calc(100vw - 104px)"
          zoom
          imageClassName="object-[95%_55%]"
        />
      </div>
      <div className="lg:col-start-1 lg:row-start-2">
        <ScopedIntl namespaces={["oneShotForm", "formulaires", "devis"]}>
          <OneShotForm phone={phoneDisplay(locale)} serverMode={formsServerMode()} />
        </ScopedIntl>
      </div>
    </div>
  );
}
