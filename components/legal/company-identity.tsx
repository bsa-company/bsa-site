import { getLocale, getTranslations } from "next-intl/server";
import { company, phoneDisplay, site } from "@/lib/site";
import { formatNumber } from "@/lib/utils";

const linkClass = "inline-flex min-h-11 items-center font-semibold text-noir underline underline-offset-4";

/**
 * Identité légale de BSA (raison sociale, forme, capital, siège, SIREN / RCS, TVA, téléphone, e-mail), une ligne par
 * information. Partagée par les mentions légales (« Éditeur du site ») et la politique de confidentialité
 * (« Responsable du traitement »). Données dans `lib/site.ts` (`company`), libellés dans `legal.identity`.
 */
export async function CompanyIdentity({ className }: { className?: string }) {
  const t = await getTranslations("legal");
  const locale = await getLocale();
  const phone = phoneDisplay(locale);

  return (
    <ul className={className}>
      <li>
        {t("identity.name", {
          legalName: company.legalName,
          tradeName: company.tradeName,
          legalForm: company.legalForm,
          capital: formatNumber(company.capital, locale),
        })}
      </li>
      <li>{t("identity.office", { street: company.street, postalCode: company.postalCode, city: company.city })}</li>
      <li>{t("identity.registry", { siren: company.siren, rcs: company.rcs })}</li>
      <li>{t("identity.vat", { vat: company.vat })}</li>
      <li>
        {t.rich("identity.phone", {
          phone,
          tel: (chunks) => (
            <a href={site.phone.href} className={`${linkClass} whitespace-nowrap`}>
              {chunks}
            </a>
          ),
        })}
      </li>
      <li>
        {t.rich("identity.email", {
          email: site.email,
          mail: (chunks) => (
            <a href={`mailto:${site.email}`} className={linkClass}>
              {chunks}
            </a>
          ),
        })}
      </li>
    </ul>
  );
}
