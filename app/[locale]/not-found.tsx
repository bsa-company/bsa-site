import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations();

  return (
    <section id="premier-ecran" data-theme="clair" className="section-y">
      <div className="container-bsa">
        <p className="font-display text-[clamp(5rem,3rem+10vw,11rem)] font-extrabold leading-none tracking-[-0.04em]">404</p>
        <h1 className="type-h2 mt-4">{t("notFound.title")}</h1>
        <p className="mt-3 text-gris-600">{t("notFound.text")}</p>
        <div className="mt-8 flex flex-col gap-3 md:flex-row md:flex-wrap">
          <Link href="/" className={buttonVariants({ variant: "principal" })}>
            {t("notFound.back")}
          </Link>
          <Link href="/sourcing" className={buttonVariants({ variant: "secondaire" })}>
            {t("common.sourcing")}
          </Link>
          <Link href="/entreprises" className={buttonVariants({ variant: "secondaire" })}>
            {t("common.entreprises")}
          </Link>
        </div>
      </div>
    </section>
  );
}
