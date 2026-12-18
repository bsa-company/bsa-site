import type { ReactNode } from "react";
import { FormulaireDemande, type FormulaireDemandeProps } from "@/components/goodies/formulaire-demande";
import { ScopedIntl } from "@/components/ui/scoped-intl";

/**
 * Section d'un formulaire unique sur sa page (sur mesure, achats, espace client, catalogue à vos couleurs) : même mise
 * en page que le devis de /entreprises (texte à gauche, carte blanche bordée à droite) ; sans titre, la carte seule.
 */
export function SectionFormulaire({
  id,
  eyebrow,
  title,
  lead,
  extra,
  form,
}: {
  id: string;
  eyebrow?: string;
  title?: string;
  lead?: string;
  extra?: ReactNode;
  form: FormulaireDemandeProps;
}) {
  const card = (
    <div className="rounded-card border border-gris-200 bg-white p-5 md:p-8">
      <ScopedIntl namespaces={["demande", "formulaires", "devis"]}>
        <FormulaireDemande {...form} />
      </ScopedIntl>
    </div>
  );
  if (!title) {
    return (
      <section id={id} data-theme="gris" aria-labelledby="page-titre" className="section-y">
        <div className="container-bsa max-w-[56rem]">{card}</div>
      </section>
    );
  }
  return (
    <section id={id} data-theme="gris" aria-labelledby={`${id}-titre`} className="section-y">
      <div className="container-bsa grid gap-10 lg:grid-cols-12 lg:gap-16">
        <div data-reveal className="lg:col-span-5">
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h2 id={`${id}-titre`} className="type-h2 mt-4">
            {title}
          </h2>
          {lead && <p className="mt-5 type-lead text-gris-600">{lead}</p>}
          {extra}
        </div>
        <div className="lg:col-span-7">{card}</div>
      </div>
    </section>
  );
}
