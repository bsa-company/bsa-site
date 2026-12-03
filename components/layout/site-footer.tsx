import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { Logo } from "@/components/layout/logo";
import { LinkedInIcon, WhatsAppIcon } from "@/components/ui/brand-icons";
import { phoneDisplay, site, whatsappHref } from "@/lib/site";

async function buildYear() {
  "use cache";
  return new Date().getFullYear();
}

export async function SiteFooter() {
  const t = await getTranslations();
  const locale = await getLocale();
  const year = await buildYear();
  const whatsapp = whatsappHref();

  const sourcingLinks = t.raw("footer.sourcingLinks") as string[];
  const entreprisesLinks = t.raw("footer.entreprisesLinks") as string[];

  return (
    <footer data-theme="nuit" className="relative overflow-hidden">
      <div className="rule-gradient" />
      <div className="container-bsa pb-10 pt-16 lg:pt-24">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Marque */}
          <div className="lg:col-span-4">
            <Link href="/" aria-label={t("common.homeLink")} className="inline-block">
              <Logo variant="cadre" tone="blanc" alt="" className="w-36 lg:w-44" />
            </Link>
            <p className="mt-6 max-w-xs type-small text-fg-muted">{t("footer.tagline")}</p>
          </div>

          {/* Liens */}
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4 lg:col-span-8">
            <nav aria-label={t("common.sourcing")}>
              <h2 className="font-sans type-small font-semibold text-fg">
                <Link href="/sourcing" className="link-trace">
                  {t("common.sourcing")}
                </Link>
              </h2>
              <ul className="mt-4 grid gap-2.5 type-small text-fg-muted">
                {sourcingLinks.map((label) => (
                  <li key={label}>
                    <Link href="/sourcing" className="transition-colors hover:text-fg">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label={t("common.entreprises")}>
              <h2 className="font-sans type-small font-semibold text-fg">
                <Link href="/entreprises" className="link-trace">
                  {t("common.entreprises")}
                </Link>
              </h2>
              <ul className="mt-4 grid gap-2.5 type-small text-fg-muted">
                {entreprisesLinks.map((label) => (
                  <li key={label}>
                    <Link href="/entreprises" className="transition-colors hover:text-fg">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="col-span-2 sm:col-span-1">
              <h2 className="font-sans type-small font-semibold text-fg">{t("footer.contact")}</h2>
              <address className="mt-4 grid gap-2.5 type-small not-italic text-fg-muted">
                <a href={site.phone.href} className="w-fit transition-colors hover:text-fg">
                  {phoneDisplay(locale)}
                </a>
                <a href={`mailto:${site.email}`} className="w-fit transition-colors hover:text-fg">
                  {site.email}
                </a>
                <span>{t("common.hours")}</span>
              </address>
            </div>

            <div>
              <h2 className="font-sans type-small font-semibold text-fg">{t("footer.follow")}</h2>
              <ul className="mt-4 grid gap-2.5 type-small text-fg-muted">
                <li>
                  <a
                    href={site.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 transition-colors hover:text-fg"
                  >
                    <LinkedInIcon className="size-4" />
                    {t("common.linkedin")}
                  </a>
                </li>
                {whatsapp && (
                  <li>
                    <a
                      href={whatsapp}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 transition-colors hover:text-fg"
                    >
                      <WhatsAppIcon className="size-4" />
                      {t("common.whatsapp")}
                    </a>
                  </li>
                )}
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-4 border-t border-line pt-6 type-micro text-fg-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {site.name}. {t("footer.rights")}
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link href="/mentions-legales" className="transition-colors hover:text-fg">
              {t("footer.legal")}
            </Link>
            {/* TODO-RAPHY : page Confidentialité / RGPD dédiée (session « mentions légales et RGPD »). */}
            <Link href="/mentions-legales" className="transition-colors hover:text-fg">
              {t("footer.privacy")}
            </Link>
            <LocaleSwitch />
          </div>
        </div>
      </div>
    </footer>
  );
}
