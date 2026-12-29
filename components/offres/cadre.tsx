import type { ReactNode } from "react";
import { Logo } from "@/components/layout/logo";
import { company, site } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Éléments communs de /offres, sans état : en-tête, pied de page, messages, emplacements de chargement. */

/** Contenu de 1 200 px au plus, marges 16 / 24 px (plus l'encoche d'un téléphone à l'horizontale). */
export const conteneur =
  "mx-auto w-full max-w-[1248px] pl-[max(16px,env(safe-area-inset-left))] pr-[max(16px,env(safe-area-inset-right))] md:pl-[max(24px,env(safe-area-inset-left))] md:pr-[max(24px,env(safe-area-inset-right))]";
/** Colonne centrée des écrans courts : « Merci », messages, offre terminée. */
export const colonne = "mx-auto max-w-[640px]";
/** Seule couleur ajoutée à la palette du site, réservée aux prix. */
export const couleurPrix = "text-[#c8161d]";
export const titre = "font-display text-[1.875rem] font-bold leading-[1.1] tracking-[-0.02em] outline-none md:text-[2.5rem]";
export const lien = "underline decoration-1 underline-offset-4";
const lienTactile = cn("inline-flex min-h-11 items-center", lien);

/** Contact des magasins, affiché sur la page (texte fourni par BSA). */
export const EMAIL_OFFRES = "raphael@bsa-company.com";

export function EnTete({ magasin }: { magasin?: string }) {
  return (
    <header className="border-b border-gris-200 bg-white">
      <div className={cn(conteneur, "flex h-14 items-center justify-between gap-6 md:h-16")}>
        <Logo className="h-8 shrink-0" priority />
        {magasin && <p className="min-w-0 truncate type-small">{magasin}</p>}
      </div>
    </header>
  );
}

export function PiedDePage() {
  return (
    // `div` et non `footer` : globals.css réserve la place de la bulle WhatsApp sous tout `footer` en mobile.
    <div role="contentinfo" className="mt-auto border-t border-gris-200">
      <div className={cn(conteneur, "py-6 type-small text-gris-600")}>
        <p>
          BSA Company, {company.legalForm}, SIREN {company.siren.replaceAll(" ", "\u00a0")}. {company.street}, {company.postalCode}{" "}
          {company.city}.
        </p>
        <p className="mt-1 flex flex-wrap gap-x-6">
          {/* Nouvel onglet : le magasin ne perd pas sa saisie. */}
          <a href="/mentions-legales" target="_blank" rel="noopener noreferrer" className={lienTactile}>
            Mentions légales
          </a>
          <a href="/confidentialite" target="_blank" rel="noopener noreferrer" className={lienTactile}>
            Confidentialité
          </a>
        </p>
      </div>
    </div>
  );
}

export function LienTelephone() {
  return (
    <a href={site.phone.href} className={cn("whitespace-nowrap", lien)}>
      {site.phone.display.replaceAll(" ", "\u00a0")}
    </a>
  );
}

export function LienEmail() {
  return (
    <a href={`mailto:${EMAIL_OFFRES}`} className={lien}>
      {EMAIL_OFFRES}
    </a>
  );
}

/** Page sans offre : lien non reconnu, offre terminée, service indisponible. */
export function Message({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <main className={cn(conteneur, "py-16 md:py-24")}>
      <div className={colonne}>
        <h1 className={cn(titre, "max-w-[20ch]")}>{children}</h1>
        <p className="mt-6 flex flex-col items-start text-gris-600">
          <span>Une question ? Raphael Ayache vous répond :</span>
          <a href={site.phone.href} className={lienTactile}>
            {site.phone.display.replaceAll(" ", "\u00a0")}
          </a>
          <a href={`mailto:${EMAIL_OFFRES}`} className={lienTactile}>
            {EMAIL_OFFRES}
          </a>
        </p>
        {action && <div className="mt-6">{action}</div>}
      </div>
    </main>
  );
}

export const PageReservee = () => <Message>Cette page est réservée aux magasins qui ont reçu notre offre.</Message>;
export const OffreTerminee = () => <Message>Cette offre est terminée.</Message>;

/** `livraison` : absent pendant le chargement, où les délais ne sont pas encore connus. */
export function TitreOffres({ children, livraison }: { children?: ReactNode; livraison?: string }) {
  return (
    <>
      {children ?? <h1 className={titre}>Les offres de la semaine</h1>}
      <p className="mt-2 text-gris-600">{livraison ?? "Livraison franco."} Paiement au choix.</p>
    </>
  );
}

export const grille = "mt-8 grid gap-x-6 gap-y-8 min-[640px]:grid-cols-2 lg:grid-cols-3";

/** Emplacements gris aux dimensions des cartes. */
export function Chargement() {
  const barre = "rounded-field bg-gris-100";
  return (
    <>
      <EnTete />
      <main className={cn(conteneur, "pb-12 pt-8 md:pt-12")} aria-busy="true">
        <TitreOffres />
        <p role="status" className="sr-only">
          Chargement des offres
        </p>
        <div aria-hidden="true" className={grille}>
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i}>
              <div className="aspect-[4/3] rounded-card bg-gris-100" />
              <div className={cn(barre, "mt-4 h-6 w-3/4")} />
              <div className={cn(barre, "mt-2 h-8 w-1/2")} />
              <div className={cn(barre, "mt-2 h-10 w-full")} />
              <div className={cn(barre, "mt-14 h-12 w-full")} />
              <div className="h-7" />
            </div>
          ))}
        </div>
      </main>
    </>
  );
}
