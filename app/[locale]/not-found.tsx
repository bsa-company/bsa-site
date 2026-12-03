import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations();

  return (
    <section data-theme="clair" className="section-y">
      <div className="container-bsa">
        <p className="font-display text-[clamp(5rem,3rem+10vw,11rem)] font-extrabold leading-none tracking-[-0.04em]">404</p>
        <h1 className="title-l mt-4">{t("notFound.title")}</h1>
        <p className="mt-3 max-w-lg text-encre-2">{t("notFound.text")}</p>
        <div className="mt-8 flex flex-wrap gap-2.5">
          <Link href="/" className={buttonVariants({ variant: "noir" })}>
            {t("notFound.back")}
          </Link>
          <Link href="/sourcing" className={buttonVariants({ variant: "contour" })}>
            {t("common.sourcing")}
          </Link>
          <Link href="/entreprises" className={buttonVariants({ variant: "contour" })}>
            {t("common.entreprises")}
          </Link>
        </div>
      </div>
    </section>
  );
}
