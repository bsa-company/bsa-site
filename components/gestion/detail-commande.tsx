"use client";

import { useParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { lien, titre } from "@/components/offres/cadre";
import { calculerTotaux, montantLigne, prixCarton } from "@/lib/offres/calcul";
import { euros, heure, jour, lienTel, livraisonFranco, nomDuBon, numerosDe, paiementChoisi, pluriel, pourcentage, siretLisible } from "@/lib/offres/format";
import { estATraiter, type CommandeComplete, type EtatMail, type ResumeCommande, type StatutCommande } from "@/lib/offres/types";
import { cn } from "@/lib/utils";
import { Attente, conteneur, Neuf } from "./cadre";
import { ecrire, useActualisation } from "./client";
import { chargerCommande, noterCommande, useDonnees, useListes } from "./donnees";
import { Fenetre } from "./fenetre";
import { Lien } from "./lien";
import { Introuvable, Recharger } from "./recharger";
import { Statut } from "./statut";

const grandBouton = "h-[52px] w-full md:h-[52px]";
const sousTitre = "text-[1.375rem] font-bold leading-7";
/** L'envoi en arrière-plan est coupé au bout d'une minute. Encore vide après ce délai : on propose de le renvoyer. */
const DELAI_MAIL_MS = 2 * 60_000;

/** Page d'une commande : détail déjà connu, sinon ce qu'en dit la liste, en attendant le reste. */
export function PageCommande() {
  const { numero } = useParams<{ numero: string }>();
  return (
    <Neuf key={numero}>
      <Chargee numero={numero} />
    </Neuf>
  );
}
function Chargee({ numero }: { numero: string }) {
  useListes(null);
  const { details, commandes } = useDonnees();
  const [erreur, setErreur] = useState<string | null>(null);
  useEffect(() => {
    void chargerCommande(numero).then(setErreur);
  }, [numero]);
  const commande = details[numero];
  if (commande) return <DetailCommande commande={commande} />;
  if (erreur === "commande_inconnue") return <Introuvable>Cette commande est introuvable.</Introuvable>;
  if (erreur) return <Recharger />;
  return <SqueletteCommande numero={numero} resume={commandes?.find((c) => c.numero === numero)} />;
}

const Retour = () => (
  <Lien href="/gestion/commandes" className={cn("inline-flex min-h-11 items-center type-small font-semibold", lien)}>
    Toutes les commandes
  </Lien>
);
const deuxColonnes = "mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-16";

export function SqueletteCommande({ numero, resume }: { numero?: string; resume?: ResumeCommande }) {
  return (
    <main className={cn(conteneur, "pb-16 pt-6 md:pt-10")} aria-busy="true">
      <Retour />
      <h1 className={cn(titre, "mt-1")}>{numero ?? <Attente className="h-8 w-64" />}</h1>
      <p role="status" className="sr-only">
        Chargement de la commande
      </p>
      <p className="mt-2 text-gris-600">
        {resume ? `${resume.type === "Bon à signer" ? "Bon à signer" : "Commande en ligne"}, le ${jour(resume.date)} à ${heure(resume.date)}` : <Attente className="h-5 w-72" />}
      </p>
      <p className="mt-2">{resume ? <Statut statut={resume.statut} /> : <Attente className="h-4 w-32" />}</p>
      <div className={deuxColonnes}>
        <div className="min-w-0">
          <h2 className={sousTitre}>{resume ? pluriel(resume.cartons, "carton") : <Attente className="h-6 w-32" />}</h2>
          <div aria-hidden="true" className="mt-3 divide-y divide-gris-200 border-y border-gris-200">
            {[0, 1, 2].map((i) => (
              <div key={i} className="grid h-[69px] content-center gap-2">
                <Attente className="h-5 w-3/5" />
                <Attente className="h-4 w-2/5" />
              </div>
            ))}
          </div>
        </div>
        <div aria-hidden="true" className="grid content-start gap-3 max-lg:order-first">
          <Attente className="h-[52px] w-full rounded-field" />
          <Attente className="h-[52px] w-full rounded-field" />
          <Attente className="h-[122px] w-full rounded-field" />
          <div className="flex h-11 items-center">
            <Attente className="h-5 w-40" />
          </div>
        </div>
      </div>
    </main>
  );
}

function DetailCommande({ commande }: { commande: CommandeComplete }) {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  const [fenetre, setFenetre] = useState<"Confirmée" | "Annulée" | null>(null);
  const [action, setAction] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const enCours = useRef(false);
  const { numero, statut, coordonnees: c, lignes } = commande;
  const url = `/api/gestion/commandes/${numero}`;
  const totaux = calculerTotaux(lignes);

  const heureJuste = () => setMaintenant(Date.now());
  const relire = async () => {
    await chargerCommande(numero);
    heureJuste();
  };
  useActualisation(() => {
    if (!enCours.current && !fenetre) void relire();
  });

  const attendu = statut !== "Annulée";
  const oublie = (cible: "magasin" | "bsa", etat: EtatMail) => {
    const reference = Date.parse((cible === "magasin" && commande.confirmeeLe) || commande.date || "");
    return etat === "" && attendu && !(maintenant - reference < DELAI_MAIL_MS);
  };
  // Un mail part en arrière-plan : son état réel est redemandé jusqu'à ce qu'il soit connu.
  const enVoyage = attendu && ([["magasin", commande.mailMagasin], ["bsa", commande.mailBsa]] as const).some(([cible, etat]) => etat === "" && !oublie(cible, etat));
  useEffect(() => {
    if (!enVoyage) return;
    let minuteur = 0;
    const dans = (ms: number) => {
      minuteur = window.setTimeout(async () => {
        if (!enCours.current) await chargerCommande(numero);
        setMaintenant(Date.now());
        dans(Math.min(ms * 1.4, 10_000));
      }, ms);
    };
    dans(1500);
    return () => window.clearTimeout(minuteur);
  }, [enVoyage, numero]);

  const agir = async (nom: string, corps: object, echec: string) => {
    if (enCours.current) return;
    enCours.current = true;
    setFenetre(null);
    setAction(nom);
    setMessage("");
    const reponse = await ecrire<{ commande: CommandeComplete | null }>(url, corps);
    if (reponse.ok) {
      if (reponse.commande) noterCommande(reponse.commande);
      else await relire();
      heureJuste();
    } else if (reponse.erreur === "statut_change") {
      setMessage(`Cette commande vient d'être modifiée par quelqu'un d'autre${reponse.statut ? ` : elle est maintenant « ${reponse.statut} »` : ""}. Rien n'a été changé.`);
      await relire();
    } else {
      setMessage(echec);
      // Réponse perdue : l'action a pu aboutir, on montre l'état réel.
      await relire();
    }
    enCours.current = false;
    setAction(null);
  };
  const passer = (vers: StatutCommande) =>
    agir(vers, { action: "statut", de: statut, vers }, "L'action n'a pas pu être vérifiée. Regardez le statut ci-dessus avant de réessayer.");

  const livraison = [c.adresse, `${c.codePostal} ${c.ville}`];
  const facturation = c.facturationAdresse ? [c.facturationAdresse, `${c.facturationCodePostal} ${c.facturationVille}`] : livraison;
  const mail = (cible: "magasin" | "bsa", intitule: string, etat: EtatMail) => {
    const perdu = oublie(cible, etat);
    return (
      <div className="flex min-h-[52px] items-center justify-between gap-4">
        <p>
          {intitule}&nbsp;: <strong className={cn("font-semibold", etat === "Échec" && "text-erreur")}>{etat || (enVoyage && !perdu ? "en cours d'envoi" : "Non envoyé")}</strong>
        </p>
        {attendu && (etat === "Échec" || perdu) && (
          <Button
            variant="secondaire"
            size="compact"
            disabled={action !== null}
            aria-label={`Renvoyer : ${intitule}`}
            onClick={() => agir(`mail-${cible}`, { action: "renvoyer", cible }, "Le mail n'est pas parti. Réessayez dans un instant.")}
          >
            {action === `mail-${cible}` ? "Envoi…" : "Renvoyer"}
          </Button>
        )}
      </div>
    );
  };

  return (
    <main className={cn(conteneur, "pb-16 pt-6 md:pt-10")}>
      <Retour />
      <h1 className={cn(titre, "mt-1")}>{numero}</h1>
      <p className="mt-2 text-gris-600">
        {commande.type === "Bon à signer" ? "Bon à signer" : "Commande en ligne"}, le {jour(commande.date)} à {heure(commande.date)}
      </p>
      <p aria-live="polite" className="mt-2">
        <Statut statut={statut} />
        {commande.confirmeeLe && statut !== "Annulée" && <span className="type-small text-gris-600"> le {jour(commande.confirmeeLe)}</span>}
      </p>

      <div className={deuxColonnes}>
        <div className="min-w-0">
          <section aria-labelledby="titre-lignes">
            <h2 id="titre-lignes" className={sousTitre}>
              {pluriel(totaux.cartons, "carton")}
            </h2>
            <ul className="mt-3 divide-y divide-gris-200 border-y border-gris-200">
              {lignes.map((ligne) => (
                <li key={ligne.id} className="flex items-baseline justify-between gap-4 py-3">
                  <div className="min-w-0">
                    <p className="font-semibold break-words">{ligne.nom}</p>
                    <p className="type-small text-gris-600">
                      {pluriel(ligne.cartons, "carton")} de {pluriel(ligne.piecesParCarton, "pièce")} à {euros(prixCarton(ligne))}&nbsp;HT · TVA{" "}
                      {pourcentage(ligne.tva)}
                    </p>
                    <p className="type-small text-gris-600">{livraisonFranco(ligne)}</p>
                  </div>
                  <p className="shrink-0 whitespace-nowrap tabular-nums">{euros(montantLigne(ligne))}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-3 grid gap-1">
              <Rangee intitule="Total HT">{euros(totaux.ht)}</Rangee>
              {totaux.tva.map((part) => (
                <Rangee key={part.taux} intitule={`TVA ${pourcentage(part.taux)}`} gris>
                  {euros(part.montant)}
                </Rangee>
              ))}
              <Rangee intitule="Total TTC" fort>
                {euros(totaux.ttc)}
              </Rangee>
            </dl>
            {totaux.paiements.length === 1 ? (
              <p className="mt-5 text-[1.125rem] font-semibold">{paiementChoisi(totaux.paiements[0].mode)}</p>
            ) : (
              // Commande d'avant le paiement au choix : un mode par produit.
              <>
                <h3 className="mt-5 font-sans font-semibold">Paiement</h3>
                <dl className="mt-1 grid gap-1">
                  {totaux.paiements.map((part) => (
                    <Rangee key={part.mode} intitule={part.mode}>
                      {euros(part.ttc)}&nbsp;TTC
                    </Rangee>
                  ))}
                </dl>
              </>
            )}
          </section>

          <section aria-labelledby="titre-magasin" className="mt-10">
            <h2 id="titre-magasin" className={sousTitre}>
              Le magasin
            </h2>
            <dl className="mt-3 grid gap-x-8 gap-y-4 sm:grid-cols-2">
              <Info intitule="Magasin">{c.magasin}</Info>
              <Info intitule="Société">{c.societe}</Info>
              <Info intitule="Contact">{c.contact}</Info>
              <Info intitule="SIRET">{siretLisible(c.siret)}</Info>
              {numerosDe(c).map(({ intitule, numero }) => (
                <Info key={intitule} intitule={intitule}>
                  <a href={lienTel(numero)} className={cn("inline-flex min-h-11 items-center", lien)}>
                    {numero}
                  </a>
                </Info>
              ))}
              <Info intitule="E-mail">
                <a href={`mailto:${encodeURIComponent(c.email).replace("%40", "@")}`} className={cn("inline-flex min-h-11 items-center [overflow-wrap:anywhere]", lien)}>
                  {c.email}
                </a>
              </Info>
              <Info intitule="Livraison">{livraison.join("\n")}</Info>
              <Info intitule="Facturation">{facturation.join("\n")}</Info>
              <Info intitule="Observations" large>
                {c.observations || "Aucune"}
              </Info>
            </dl>
          </section>
          {commande.demo && <p className="mt-10 rounded-field bg-gris-100 p-4 type-small">Commande de démonstration : ses mails partent vers l&apos;adresse de test.</p>}
        </div>

        <aside aria-label="Actions" className="grid content-start gap-3 max-lg:order-first">
          <p role="alert" className="rounded-field border border-noir p-4 font-semibold empty:absolute empty:border-0 empty:p-0">
            {message}
          </p>
          {estATraiter(statut) && (
            <Button className={grandBouton} disabled={action !== null} onClick={() => setFenetre("Confirmée")}>
              {action === "Confirmée" ? "Confirmation…" : "Confirmer la commande"}
            </Button>
          )}
          {statut === "Confirmée" && (
            <Button className={grandBouton} disabled={action !== null} onClick={() => passer("Livrée")}>
              {action === "Livrée" ? "Enregistrement…" : "Marquer comme livrée"}
            </Button>
          )}
          <a href={`/api/offres/bon/${numero}`} download={nomDuBon(numero)} className={cn(buttonVariants({ variant: "secondaire" }), grandBouton)}>
            Télécharger le bon de commande
          </a>
          <section aria-label="Mails" aria-live="polite" className="rounded-field border border-gris-200 px-4 py-2">
            {mail("magasin", "Mail au magasin", commande.mailMagasin)}
            {mail("bsa", "Mail à BSA", commande.mailBsa)}
          </section>
          {(estATraiter(statut) || statut === "Confirmée") && (
            <button type="button" disabled={action !== null} onClick={() => setFenetre("Annulée")} className={cn("min-h-11 justify-self-start font-semibold", lien)}>
              {action === "Annulée" ? "Annulation…" : "Annuler la commande"}
            </button>
          )}
        </aside>
      </div>

      {fenetre === "Confirmée" && (
        <Fenetre titre="Confirmer cette commande ?" confirmer="Confirmer la commande" annuler="Retour" onConfirmer={() => passer("Confirmée")} onFermer={() => setFenetre(null)}>
          Le magasin sera prévenu par mail.
        </Fenetre>
      )}
      {fenetre === "Annulée" && (
        <Fenetre titre="Annuler cette commande ?" confirmer="Annuler la commande" annuler="Retour" onConfirmer={() => passer("Annulée")} onFermer={() => setFenetre(null)}>
          Aucun mail ne part automatiquement : prévenez vous-même le magasin. L&apos;annulation est définitive.
        </Fenetre>
      )}
    </main>
  );
}

function Rangee({ intitule, gris, fort, children }: { intitule: string; gris?: boolean; fort?: boolean; children: ReactNode }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4", gris && "text-gris-600", fort && "mt-1 text-[1.25rem] font-semibold leading-7")}>
      <dt>{intitule}</dt>
      <dd className="whitespace-nowrap tabular-nums">{children}</dd>
    </div>
  );
}
function Info({ intitule, large, children }: { intitule: string; large?: boolean; children: ReactNode }) {
  return (
    <div className={cn("min-w-0", large && "sm:col-span-2")}>
      <dt className="type-small text-gris-600">{intitule}</dt>
      <dd className="whitespace-pre-line [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}
