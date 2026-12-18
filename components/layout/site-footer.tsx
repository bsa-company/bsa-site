import { getLocale, getTranslations } from "next-intl/server";
import { getPathname, Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { Logo } from "@/components/layout/logo";
import { LinkedInIcon, WhatsAppIcon } from "@/components/ui/brand-icons";
import { ESPACE_CLIENT_URL, GUIDES_PUBLISHED } from "@/lib/goodies/config";
import { ENTREPRISES_MENU } from "@/lib/goodies/menu";
import { RAYONS, rayonHref } from "@/lib/rayons";
import { phoneDisplay, site, whatsappHref } from "@/lib/site";

async function buildYear() {
  "use cache";
  return new Date().getFullYear();
}

const headingClass = "flex min-h-11 items-center text-[0.75rem] font-semibold uppercase leading-4 tracking-[0.12em] text-gris-400 md:block md:min-h-0";
const linkClass = "inline-flex min-h-11 min-w-11 items-center text-[0.9375rem] text-gris-400 transition-colors duration-200 hover:text-white md:min-h-0";
const roundClass =
  "flex size-11 items-center justify-center rounded-full border border-white/40 text-white transition-colors duration-200 hover:border-white";

export async function SiteFooter() {
  const t = await getTranslations();
  const locale = (await getLocale()) as Locale;
  const year = await buildYear();
  const whatsapp = whatsappHref(t("common.whatsappMessage"));
  const home = getPathname({ locale, href: "/" });

  const explore = [
    { label: t("header.how"), href: `${home}#etapes` },
    { label: t("header.group"), href: `${home}#groupe` },
    { label: t("header.faq"), href: `${home}#faq` },
    { label: t("header.contact"), href: `${home}#contact` },
  ];

  return (
    <footer data-theme="sombre">
      <div className="container-bsa pb-8 pt-16 md:pt-20">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <Link href="/" aria-label={t("common.homeLink")} className="inline-block">
              <Logo tone="blanc" alt="" className="h-12" />
            </Link>
            <p className="mt-6 max-w-sm text-[1.25rem] leading-7 text-white">{t("footer.tagline")}</p>
            <ul className="mt-7 flex gap-2.5">
              <li>
                <a
                  href={site.linkedin}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("common.linkedinLabel")}
                  className={roundClass}
                >
                  <LinkedInIcon className="size-[1.125rem]" />
                </a>
              </li>
              <li>
                <a
                  href={whatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={t("common.whatsappLabel")}
                  className={roundClass}
                >
                  <WhatsAppIcon className="size-[1.125rem]" />
                </a>
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4 lg:col-span-8">
            <nav aria-label={t("footer.explore")}>
              <h2 className={headingClass}>{t("footer.explore")}</h2>
              <ul className="mt-1 grid gap-1 md:mt-4 md:gap-3">
                <li>
                  <Link href="/" className={linkClass}>
                    {t("menu.home")}
                  </Link>
                </li>
                {explore.map((item) => (
                  <li key={item.href}>
                    <a href={item.href} className={linkClass}>
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label={t("common.sourcing")}>
              <h2 className={headingClass}>
                <Link href="/sourcing" className="inline-flex min-h-11 items-center hover:text-white md:min-h-0">
                  {t("common.sourcing")}
                </Link>
              </h2>
              <ul className="mt-1 grid gap-1 md:mt-4 md:gap-3">
                {RAYONS.map((rayon) => (
                  <li key={rayon.key}>
                    <Link href={rayonHref(rayon, locale)} className={linkClass}>
                      {t(`rayons.${rayon.key}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label={t("common.entreprises")}>
              <h2 className={headingClass}>
                <Link href="/entreprises" className="inline-flex min-h-11 items-center hover:text-white md:min-h-0">
                  {t("common.entreprises")}
                </Link>
              </h2>
              <ul className="mt-1 grid gap-1 md:mt-4 md:gap-3">
                {/* Session 12 (C0) : les liens 2 à 12 du menu Entreprises, puis les guides, puis le configurateur. */}
                {ENTREPRISES_MENU.filter((entry) => entry.key !== "all" && entry.key !== "configurator").map((entry) => (
                  <li key={entry.key}>
                    <Link href={entry.href(locale)} className={linkClass}>
                      {t(`header.megaEntreprises.links.${entry.label}`)}
                    </Link>
                  </li>
                ))}
                {Object.values(GUIDES_PUBLISHED).some(Boolean) && (
                  <li>
                    <Link href="/guides" className={linkClass}>
                      {t("footer.guides")}
                    </Link>
                  </li>
                )}
                <li>
                  <Link href="/entreprises/votre-logo" className={linkClass}>
                    {t("common.tryLogo")}
                  </Link>
                </li>
              </ul>
            </nav>

            <div className="col-span-2 md:col-span-1">
              <h2 className={headingClass}>{t("footer.contact")}</h2>
              <address className="mt-1 grid gap-1 not-italic md:mt-4 md:gap-3">
                <a href={site.phone.href} className={linkClass}>
                  {phoneDisplay(locale)}
                </a>
                <a href={`mailto:${site.email}`} className={linkClass}>
                  {site.email}
                </a>
                <span className="text-[0.9375rem] text-gris-400">{t("common.hours")}</span>
                {ESPACE_CLIENT_URL && (
                  <a href={`${ESPACE_CLIENT_URL}/connexion`} className={linkClass}>
                    {t("header.clientArea")}
                  </a>
                )}
              </address>
            </div>
          </div>
        </div>

        <div className="mt-16 flex flex-col gap-4 border-t border-gris-800 pt-6 text-[0.8125rem] text-gris-400 lg:flex-row lg:items-center lg:justify-between">
          <p>
            © {year} {site.name}. {t("footer.rights")}
          </p>
          <p className="hidden lg:block">{t("footer.strip")}</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/mentions-legales" className="inline-flex min-h-11 items-center hover:text-white">
              {t("footer.legal")}
            </Link>
            <Link href="/confidentialite" className="inline-flex min-h-11 items-center hover:text-white">
              {t("footer.privacy")}
            </Link>
            <LocaleSwitch tone="sombre" />
          </div>
        </div>
      </div>
    </footer>
  );
}
