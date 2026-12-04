import type { ReactNode } from "react";
import { Check, Phone } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { DevisForm } from "@/components/sourcing/devis-form";
import { ScopedIntl } from "@/components/ui/scoped-intl";
import { formsServerMode } from "@/lib/formulaires/serveur";
import { phoneDisplay, site } from "@/lib/site";

/**
 * Devis rapide, sans compte (partie D8), ancre `#devis`.
 * Desktop : à gauche le titre et 3 garanties cochées ; à droite une carte blanche bordée (32 px) avec le formulaire.
 * Sourcing par défaut ; Entreprises (session 3) : `namespace="entreprisesPage.devis"` et le formulaire en `form`.
 */
export async function DevisSection({
  namespace = "sourcingPage.devis",
  form,
}: {
  namespace?: "sourcingPage.devis" | "entreprisesPage.devis";
  /** Formulaire (reçoit le numéro affiché) ; par défaut, le formulaire Sourcing. */
  form?: (phone: string) => ReactNode;
} = {}) {
  const t = await getTranslations(namespace);
  const locale = await getLocale();
  const guarantees = t.raw("guarantees") as string[];
  const phone = phoneDisplay(locale);

  return (
    <section id="devis" data-theme="gris" aria-labelledby="devis-titre" className="section-y">
      <div className="container-bsa grid gap-10 lg:grid-cols-12 lg:gap-16">
        <div data-reveal className="lg:col-span-5">
          <p className="eyebrow">{t("eyebrow")}</p>
          <h2 id="devis-titre" className="type-h2 mt-4">
            {t("title")}
          </h2>
          <p className="mt-5 type-lead text-gris-600">{t("lead")}</p>
          <ul className="mt-8 grid gap-3">
            {guarantees.map((guarantee) => (
              <li key={guarantee} className="flex items-start gap-3 font-semibold">
                <span aria-hidden="true" className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-noir text-white">
                  <Check className="size-3.5" strokeWidth={3} />
                </span>
                {guarantee}
              </li>
            ))}
          </ul>
          <p className="mt-8 flex items-start gap-2 type-small text-gris-600">
            <Phone aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              {t.rich("contact", {
                phone,
                link: (chunks) => (
                  <a href={site.phone.href} className="-my-[13px] inline-block py-[13px] font-semibold text-noir underline underline-offset-4">
                    {chunks}
                  </a>
                ),
              })}
            </span>
          </p>
        </div>

        <div className="rounded-card border border-gris-200 bg-white p-5 md:p-8 lg:col-span-7">
          {form ? (
            form(phone)
          ) : (
            <ScopedIntl namespaces={["devis", "rayons", "formulaires"]}>
              <DevisForm phone={phone} serverMode={formsServerMode()} />
            </ScopedIntl>
          )}
        </div>
      </div>
    </section>
  );
}
