import { getLocale, getTranslations } from "next-intl/server";
import { getPathname, Link } from "@/i18n/navigation";
import { LocaleSwitch } from "@/components/layout/locale-switch";
import { Logo } from "@/components/layout/logo";
import { LinkedInIcon, WhatsAppIcon } from "@/components/ui/brand-icons";
import { POLES, RAYONS } from "@/lib/rayons";
import { phoneDisplay, site, whatsappHref } from "@/lib/site";

async function buildYear() {
  "use cache";
  return new Date().getFullYear();
}

const headingClass = "text-[0.6875rem] font-semibold uppercase tracking-[0.16em] text-white/50";
const linkClass = "text-[0.9375rem] text-white/70 transition-colors hover:text-white";
const roundClass =
  "flex size-10 items-center justify-center rounded-full text-white/85 ring-1 ring-white/25 transition-colors hover:bg-white/10 hover:text-white";

export async function SiteFooter() {
  const t = await getTranslations();
  const locale = await getLocale();
  const year = await buildYear();
  const whatsapp = whatsappHref();
  const home = getPathname({ locale, href: "/" });

  const explore = [
    { label: t("header.how"), href: `${home}#etapes` },
    { label: t("header.group"), href: `${home}#groupe` },
    { label: t("header.faq"), href: `${home}#faq` },
    { label: t("header.contact"), href: `${home}#contact` },
  ];

  return (
    <footer
      data-theme="sombre"
      className="bg-nuit bg-[radial-gradient(120%_130%_at_22%_0%,rgb(255_255_255/0.055),rgb(255_255_255/0)_58%)]"
    >
      <div className="container-bsa pb-8 pt-14 lg:pt-16">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-8">
          <div className="lg:col-span-4">
            <Link href="/" aria-label={t("common.homeLink")} className="inline-block">
              <Logo tone="blanc" alt="" className="w-28" />
            </Link>
            <p className="mt-6 max-w-sm text-[1.25rem] leading-snug text-white/90">{t("footer.tagline")}</p>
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
                  href={whatsapp ?? `${home}#contact`}
                  {...(whatsapp ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  aria-label={t("common.whatsappLabel")}
                  className={roundClass}
                >
                  <WhatsAppIcon className="size-[1.125rem]" />
                </a>
              </li>
            </ul>
          </div>

          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4 lg:col-span-8">
            <nav aria-label={t("footer.explore")}>
              <h2 className={headingClass}>{t("footer.explore")}</h2>
              <ul className="mt-4 grid gap-2.5">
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
                <Link href="/sourcing" className="hover:text-white">
                  {t("common.sourcing")}
                </Link>
              </h2>
              <ul className="mt-4 grid gap-2.5">
                {RAYONS.slice(0, 6).map((rayon) => (
                  <li key={rayon.key}>
                    <Link href="/sourcing" className={linkClass}>
                      {t(`rayons.${rayon.key}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <nav aria-label={t("common.entreprises")}>
              <h2 className={headingClass}>
                <Link href="/entreprises" className="hover:text-white">
                  {t("common.entreprises")}
                </Link>
              </h2>
              <ul className="mt-4 grid gap-2.5">
                {POLES.map((pole) => (
                  <li key={pole.key}>
                    <Link href="/entreprises" className={linkClass}>
                      {t(`poles.${pole.key}.title`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="col-span-2 sm:col-span-1">
              <h2 className={headingClass}>{t("footer.contact")}</h2>
              <address className="mt-4 grid gap-2.5 not-italic">
                <a href={site.phone.href} className={linkClass}>
                  {phoneDisplay(locale)}
                </a>
                <a href={`mailto:${site.email}`} className={linkClass}>
                  {site.email}
                </a>
                <span className="text-[0.9375rem] text-white/70">{t("common.hours")}</span>
              </address>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-4 border-t border-white/10 pt-6 text-[0.8125rem] text-white/60 lg:flex-row lg:items-center lg:justify-between">
          <p>
            © {year} {site.name}. {t("footer.rights")}
          </p>
          <p className="hidden lg:block">{t("footer.strip")}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <Link href="/mentions-legales" className="hover:text-white">
              {t("footer.legal")}
            </Link>
            {/* TODO-RAPHY : page Confidentialité / RGPD dédiée (session « mentions légales et RGPD »). */}
            <Link href="/mentions-legales" className="hover:text-white">
              {t("footer.privacy")}
            </Link>
            <LocaleSwitch tone="sombre" />
          </div>
        </div>
      </div>
    </footer>
  );
}
