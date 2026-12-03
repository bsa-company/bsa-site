import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { buttonVariants } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations();

  return (
    <section data-theme="nuit" className="flex min-h-svh items-end pt-(--header-h)">
      <div className="container-bsa pb-20">
        <p className="stencil font-display text-[clamp(6rem,4rem+14vw,16rem)] leading-none text-tint-ink">404</p>
        <h1 className="mt-6 type-display-m">{t("notFound.title")}</h1>
        <p className="mt-4 max-w-lg type-lead text-fg-muted">{t("notFound.text")}</p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/" className={buttonVariants({ variant: "solid", size: "lg" })}>
            {t("notFound.back")}
          </Link>
          <Link href="/sourcing" className={buttonVariants({ variant: "frame", size: "lg" })}>
            {t("common.sourcing")}
          </Link>
          <Link href="/entreprises" className={buttonVariants({ variant: "frame", size: "lg" })}>
            {t("common.entreprises")}
          </Link>
        </div>
      </div>
    </section>
  );
}
