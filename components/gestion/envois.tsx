"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { lien, titre } from "@/components/offres/cadre";
import { Button } from "@/components/ui/button";
import type { Suite } from "@/lib/offres/envoi/envoi";
import { sansEnseigne } from "@/lib/offres/envoi/regles";
import { euros, jourLong, milliers, pluriel } from "@/lib/offres/format";
import type { Envoi, Lot } from "@/lib/offres/stockage";
import { cn } from "@/lib/utils";
import { Attente, conteneur, Neuf } from "./cadre";
import { ecrire } from "./client";
import { chargerEnvois, noterEcriture, useDonnees, useListes } from "./donnees";
import { BandeauEssai } from "./essai";
import { boutonRouge, Fenetre } from "./fenetre";
import { Lien } from "./lien";
import { Introuvable, Recharger } from "./recharger";

const sousTitre = "text-[1.375rem] font-bold leading-7";
const grandBouton = "h-[52px] w-full md:h-[52px]";

/** Lots programmés dont l'heure est passée : partis, sauf si l'écran a appris le contraire. */
const programmes = (envoi: Envoi) => envoi.lots.filter((l) => l.etape === "Programmé");
const heurePassee = (l: Lot) => Boolean(l.heure) && Date.parse(l.heure) <= Date.now();
const partis = (envoi: Envoi) => programmes(envoi).filter(heurePassee);
const somme = (lots: Lot[], cle: "envoyes" | "arrives" | "rejets" | "plaintes" | "desinscrits" | "clics") => lots.reduce((t, l) => t + (l[cle] ?? 0), 0);
const mailsPartis = (envoi: Envoi) => partis(envoi).reduce((t, l) => t + (l.envoyes ?? l.prevus), 0);
const totalCommandes = (envoi: Envoi) =>
  envoi.commandes.reduce((t, [, n, ht, nc, htc]) => ({ n: t.n + n, ht: t.ht + ht, nc: t.nc + nc, htc: t.htc + htc }), { n: 0, ht: 0, nc: 0, htc: 0 });

const StatutEnvoi = ({ statut }: { statut: Envoi["statut"] }) => (
  <span className={cn("inline-flex items-center gap-2 whitespace-nowrap type-small font-semibold", statut === "Arrêté" && "text-erreur")}>
    <span aria-hidden="true" className={cn("size-2.5 shrink-0 rounded-pill border-2", statut === "En cours" ? "border-noir bg-noir" : statut === "Arrêté" ? "border-erreur bg-erreur" : "border-gris-400")} />
    {statut}
  </span>
);

const Barre = ({ fait, total }: { fait: number; total: number }) => (
  <progress max={Math.max(1, total)} value={fait} aria-label={`${milliers(fait)} mails partis sur ${milliers(total)}`} className="h-2 w-full appearance-none overflow-hidden rounded-pill bg-gris-200 [&::-moz-progress-bar]:bg-noir [&::-webkit-progress-bar]:bg-gris-200 [&::-webkit-progress-value]:bg-noir" />
);

export function SqueletteEnvois() {
  return (
    <main className={cn(conteneur, "pb-16 pt-8 md:pt-12")} aria-busy="true">
      <h1 className={titre}>Envois</h1>
      <p role="status" className="mt-4 min-h-5 type-small text-gris-600">
        Chargement des envois…
      </p>
      <ul aria-hidden="true" className="mt-2 divide-y divide-gris-200 border-y border-gris-200">
        {[0, 1, 2].map((i) => (
          <li key={i} className="grid gap-3 py-5">
            <Attente className="h-5 w-3/5" />
            <Attente className="h-4 w-2/5" />
          </li>
        ))}
      </ul>
    </main>
  );
}

export function ListeEnvois() {
  useListes("envois");
  const { envois, pannes } = useDonnees();
  if (!envois) return pannes.envois ? <Recharger /> : (
    <>
      <BandeauEssai />
      <SqueletteEnvois />
    </>
  );
  const visibles = envois.filter((e) => e.statut !== "En préparation");
  return (
    <>
      <BandeauEssai />
      <main className={cn(conteneur, "pb-16 pt-8 md:pt-12")}>
        <h1 className={titre}>Envois</h1>
        <p role="status" className="mt-4 min-h-5 type-small text-gris-600">
          {pannes.envois ? "La liste n'a pas pu être actualisée. Nouvel essai dans une minute." : pluriel(visibles.length, "envoi")}
        </p>
        {visibles.length === 0 ? (
          <p className="mt-6 text-[1.125rem] font-semibold">Aucun envoi pour l&apos;instant.</p>
        ) : (
          <ul className="mt-2 divide-y divide-gris-200 border-y border-gris-200">
            {visibles.map((envoi) => {
              const { n, ht } = totalCommandes(envoi);
              return (
                <li key={envoi.idOffre}>
                  <Lien
                    href={`/gestion/envois/${envoi.idOffre}`}
                    className="grid gap-x-8 gap-y-3 py-5 hover:bg-gris-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-noir lg:grid-cols-[minmax(0,1fr)_260px_220px] lg:items-center"
                  >
                    <span className="min-w-0">
                      <span className="block font-semibold break-words">{envoi.objet}</span>
                      <span className="mt-1 flex flex-wrap gap-x-4 type-small text-gris-600">
                        <StatutEnvoi statut={envoi.statut} />
                        {envoi.mode === "Essai" ? "Essai, adresse de test" : `${partis(envoi).length ? "Depuis le" : "Premier départ prévu le"} ${jourLong(envoi.lots[0]?.jour ?? envoi.premierJour)}`}
                      </span>
                    </span>
                    <span className="grid gap-1.5">
                      <Barre fait={mailsPartis(envoi)} total={envoi.total} />
                      <span className="type-small text-gris-600 tabular-nums">
                        {milliers(mailsPartis(envoi))} sur {pluriel(envoi.total, "magasin")}
                      </span>
                    </span>
                    <span className="lg:text-right">
                      <span className="font-semibold tabular-nums">{pluriel(n, "commande")}</span>
                      <span className="block type-small text-gris-600 tabular-nums">{euros(ht)} HT</span>
                    </span>
                  </Lien>
                  {envoi.statut === "En cours" && (
                    <Lien href={`/gestion/envois/${envoi.idOffre}?arreter=1`} className={cn("mb-5 inline-flex min-h-11 items-center rounded-field border px-5 text-[0.9375rem] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-noir", boutonRouge)}>
                      Arrêter l&apos;envoi
                    </Lien>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </>
  );
}

export function PageEnvoiSuivi() {
  const { id } = useParams<{ id: string }>();
  return (
    <Neuf key={id}>
      <Charge id={id} />
    </Neuf>
  );
}
function Charge({ id }: { id: string }) {
  useListes("envois");
  const { envois, pannes } = useDonnees();
  const envoi = envois?.find((e) => e.idOffre === id);
  if (envoi) return <Suivi envoi={envoi} />;
  if (envois) return <Introuvable>Cet envoi est introuvable.</Introuvable>;
  return pannes.envois ? <Recharger /> : (
    <>
      <BandeauEssai />
      <SqueletteEnvois />
    </>
  );
}

const SUITES: Record<Suite, string> = {
  suspendu: "L'envoi est arrêté. Le lot programmé est suspendu : aucun de ses magasins n'a reçu le mail.",
  parti: "L'envoi est arrêté. Le dernier lot était déjà parti : ses magasins ont reçu le mail. Les lots suivants ne partiront pas.",
  partiel: "L'envoi est arrêté. Le lot était en train de partir : une partie de ses magasins a reçu le mail. Les autres ne le recevront pas.",
  inconnu: "Les lots suivants ne partiront pas, mais Brevo n'a pas confirmé la suspension du lot programmé. Cliquez à nouveau sur « Arrêter l'envoi », ou suspendez la campagne dans Brevo.",
  rien: "L'envoi est arrêté. Aucun lot n'était programmé.",
};
const ERREURS: Record<string, string> = {
  verrou: "L'envoi réel est verrouillé : la reprise n'est pas possible.",
  statut_change: "L'état de l'envoi a changé entre-temps. La page est à jour.",
  brevo: "Brevo ne répond pas : l'état du dernier lot n'est pas connu. Réessayez plus tard.",
  envoi_en_cours: "Arrêtez d'abord l'envoi, ou attendez qu'il soit terminé.",
};

function Suivi({ envoi }: { envoi: Envoi }) {
  const { idOffre, lots, statut } = envoi;
  const demande = useSearchParams().has("arreter");
  const [fenetre, setFenetre] = useState<"arreter" | "reprendre" | "fermer" | null>(statut === "En cours" && demande ? "arreter" : null);
  const [travail, setTravail] = useState(false);
  const [message, setMessage] = useState("");
  const [incertain, setIncertain] = useState(false);
  const prochain = programmes(envoi).find((l) => !heurePassee(l));
  const dernier = lots.at(-1);
  const enPreparation = dernier && dernier.etape !== "Programmé" ? dernier : null;

  const agir = async (corps: object, url = "/api/gestion/envois"): Promise<void> => {
    const arret = fenetre === "arreter";
    setFenetre(null);
    setTravail(true);
    setMessage("");
    const reponse = await ecrire<{ suite?: Suite; prochain?: string }>(url, corps);
    noterEcriture();
    await chargerEnvois();
    setTravail(false);
    if (!reponse.ok) {
      setIncertain(arret);
      return setMessage(ERREURS[reponse.erreur] ?? (arret ? "L'arrêt n'est pas confirmé. Réessayez tout de suite, ou suspendez la campagne dans Brevo." : "L'action n'a pas abouti. Réessayez."));
    }
    setIncertain(reponse.suite === "inconnu");
    if (reponse.suite) setMessage(SUITES[reponse.suite]);
    else if (reponse.prochain) setMessage(envoi.mode === "Essai" ? "L'essai a repris." : `L'envoi a repris. Prochain départ prévu : ${jourLong(reponse.prochain)} à 10 h.`);
    else setMessage("L'offre est fermée. Les magasins ne peuvent plus commander.");
  };

  const { n, ht, nc, htc } = totalCommandes(envoi);
  const connus = programmes(envoi).filter((l) => l.envoyes !== null);
  /** Rien reçu de Brevo : on le dit, plutôt que d'afficher zéro. */
  const mesure = (cle: Parameters<typeof somme>[1]) => (!connus.length && partis(envoi).length ? "En attente" : milliers(somme(connus, cle)));
  const chiffres: [string, ReactNode, string?][] = [
    ["Mails envoyés", milliers(mailsPartis(envoi)), `sur ${pluriel(envoi.total, "magasin")}`],
    ["Arrivés", mesure("arrives")],
    ["Rejets définitifs", mesure("rejets")],
    ["Désinscriptions", mesure("desinscrits")],
    ["Clics", mesure("clics"), "Indicatif : des robots cliquent aussi."],
    ["Commandes", milliers(n), `dont ${milliers(nc)} ${nc > 1 ? "confirmées" : "confirmée"}`],
    ["Montant HT", euros(ht), `dont ${euros(htc)} confirmés`],
  ];
  const enseignes = new Map<string, { mails: number; commandes: number; ht: number }>();
  const pour = (nom: string) => enseignes.get(nom || sansEnseigne) ?? enseignes.set(nom || sansEnseigne, { mails: 0, commandes: 0, ht: 0 }).get(nom || sansEnseigne)!;
  for (const lot of partis(envoi)) for (const [nom, nombre] of Object.entries(lot.enseignes)) pour(nom).mails += nombre;
  for (const [nom, nombre, montant] of envoi.commandes) Object.assign(pour(nom), { commandes: nombre, ht: montant });
  const lignes = [...enseignes].sort(([, a], [, b]) => b.commandes - a.commandes || b.mails - a.mails);

  return (
    <>
      <BandeauEssai />
      <main className={cn(conteneur, "pb-28 pt-6 md:pt-10")}>
        <Lien href="/gestion/envois" className={cn("inline-flex min-h-11 items-center type-small font-semibold", lien)}>
          Tous les envois
        </Lien>
        <div className="mt-1 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-16">
          <div className="min-w-0">
            <h1 className="font-display text-[1.625rem] font-bold leading-8 tracking-[-0.02em] break-words outline-none md:text-[2rem] md:leading-10">{envoi.objet}</h1>
            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-gris-600">
              <StatutEnvoi statut={statut} />
              <span className="type-small">{envoi.mode === "Essai" ? "Essai vers l'adresse de test" : `${milliers(envoi.parJour)} mails par jour au plus`}</span>
              <span className="type-small">Offre {envoi.offre.toLowerCase()}</span>
            </p>
            {envoi.raison && <p className={cn("mt-3", statut === "Arrêté" && "font-semibold text-erreur")}>{envoi.raison}</p>}
            {statut === "En cours" && (
              <p className="mt-3">
                {prochain
                  ? envoi.mode === "Essai"
                    ? "Le mail d'essai est programmé. Il part dans quelques minutes."
                    : `Lot ${prochain.lot} programmé : ${pluriel(prochain.prevus, "magasin")}, ${jourLong(prochain.jour)} à 10\u00a0h.`
                  : enPreparation
                    ? `Lot ${enPreparation.lot} en préparation.`
                    : envoi.mode === "Essai"
                      ? "Le mail d'essai part dans les minutes qui suivent."
                      : lots.length
                        ? "Le lot suivant se prépare le prochain matin ouvré, après contrôle des résultats."
                        : `Premier départ prévu : ${jourLong(envoi.premierJour)} à 10\u00a0h.`}
              </p>
            )}
            <div className="mt-4">
              <Barre fait={mailsPartis(envoi)} total={envoi.total} />
            </div>
            <p role="status" className={cn("mt-3 min-h-6 font-semibold", incertain && "text-erreur")}>
              {travail ? "Un instant…" : message}
            </p>
          </div>
          <div className="grid content-start gap-3">
            {(statut === "En cours" || incertain) && (
              // Sur téléphone, le bouton reste au bas de l'écran pendant tout l'envoi.
              <div className="max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-20 max-lg:border-t max-lg:border-gris-200 max-lg:bg-white max-lg:px-4 max-lg:py-3 md:max-lg:px-6">
              <Button className={cn(grandBouton, boutonRouge)} disabled={travail} onClick={() => setFenetre("arreter")}>
                Arrêter l&apos;envoi
              </Button>
              </div>
            )}
            {statut === "Arrêté" && !incertain && (
              <Button className={grandBouton} disabled={travail} onClick={() => setFenetre("reprendre")}>
                Reprendre l&apos;envoi
              </Button>
            )}
            {statut !== "En cours" && envoi.offre === "Ouverte" && (
              <Button variant="secondaire" className={grandBouton} disabled={travail} onClick={() => setFenetre("fermer")}>
                Fermer l&apos;offre
              </Button>
            )}
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-x-6 border-t border-gris-200 md:grid-cols-4">
          {chiffres.map(([nom, valeur, note]) => (
            <div key={nom} className="border-b border-gris-200 py-4">
              <dt className="type-small text-gris-600">{nom}</dt>
              <dd className="mt-1 text-[1.25rem] font-bold leading-7 tabular-nums md:text-[1.5rem]">{valeur}</dd>
              {note && <dd className="text-[0.8125rem] leading-5 text-gris-600">{note}</dd>}
            </div>
          ))}
        </dl>

        {lots.length > 0 && (
          <section className="mt-10" aria-labelledby="titre-lots">
            <h2 id="titre-lots" className={sousTitre}>
              Par lot
            </h2>
            <Tableau
              entetes={["Lot", "Magasins", "Arrivés", "Rejets", "Désinscrits", "Clics"]}
              lignes={lots.map((l) => ({
                cle: String(l.lot),
                nom: `${l.lot}. ${jourLong(l.jour)}`,
                note: l.etape !== "Programmé" ? l.detail || (statut === "En cours" ? "En préparation" : "Pas parti") : l.envoyes === null ? (heurePassee(l) ? "Résultats en attente" : "Programmé") : undefined,
                valeurs: [milliers(l.prevus), ...[l.arrives, l.rejets, l.desinscrits, l.clics].map((v) => (v === null ? "" : milliers(v)))],
              }))}
            />
          </section>
        )}
        {lignes.length > 0 && (
          <section className="mt-10" aria-labelledby="titre-enseignes">
            <h2 id="titre-enseignes" className={sousTitre}>
              Par enseigne
            </h2>
            <Tableau
              entetes={["Enseigne", "Mails", "Commandes", "Montant HT"]}
              lignes={lignes.slice(0, 200).map(([nom, e]) => ({ cle: nom, nom, valeurs: [milliers(e.mails), milliers(e.commandes), euros(e.ht)] }))}
            />
            {lignes.length > 200 && <p className="mt-2 type-small text-gris-600">Les 200 premières enseignes sur {milliers(lignes.length)}.</p>}
          </section>
        )}
      </main>

      {fenetre === "arreter" && (
        <Fenetre titre="Arrêter l'envoi ?" confirmer="Arrêter l'envoi" annuler="Continuer l'envoi" danger onConfirmer={() => agir({ action: "arreter", idOffre })} onFermer={() => setFenetre(null)}>
          <p>
            {mailsPartis(envoi) > 0 ? `${pluriel(mailsPartis(envoi), "mail")} ${mailsPartis(envoi) > 1 ? "sont déjà partis" : "est déjà parti"} et ne peuvent pas être rappelés. ` : ""}
            Le lot programmé sera suspendu et les suivants ne partiront pas.
          </p>
          <p className="mt-2">Les magasins qui ont reçu le mail pourront toujours commander.</p>
        </Fenetre>
      )}
      {fenetre === "reprendre" && (
        <Fenetre titre="Reprendre l'envoi ?" confirmer="Reprendre l'envoi" annuler="Annuler" onConfirmer={() => agir({ action: "reprendre", idOffre })} onFermer={() => setFenetre(null)}>
          {envoi.raison && <p>Raison de l&apos;arrêt : {envoi.raison}</p>}
          <p className="mt-2">Les magasins restants recevront le mail. Aucun magasin ne le reçoit deux fois.</p>
        </Fenetre>
      )}
      {fenetre === "fermer" && (
        <Fenetre titre="Fermer l'offre ?" confirmer="Fermer l'offre" annuler="Annuler" onConfirmer={() => agir({ action: "statut", idOffre, de: "Ouverte", vers: "Fermée" }, "/api/gestion/offre")} onFermer={() => setFenetre(null)}>
          <p>Les magasins qui ouvrent leur lien verront « Cette offre est terminée » et ne pourront plus commander.</p>
        </Fenetre>
      )}
    </>
  );
}

type Ligne = { cle: string; nom: string; note?: string; valeurs: string[] };
/** Tableau dès 768 px ; sur téléphone, chaque ligne devient un bloc avec ses intitulés. */
function Tableau({ entetes, lignes }: { entetes: string[]; lignes: Ligne[] }) {
  return (
    <table className="mt-3 w-full border-y border-gris-200 text-left max-md:block">
      <thead className="max-md:sr-only">
        <tr>
          {entetes.map((e, i) => (
            <th key={e} scope="col" className={cn("py-3 type-small font-semibold text-gris-600", i > 0 && "pl-4 text-right")}>
              {e}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="max-md:block">
        {lignes.map((l) => (
          <tr key={l.cle} className="border-t border-gris-200 max-md:block max-md:py-3">
            <th scope="row" className="py-3 font-semibold break-words max-md:block max-md:py-0">
              {l.nom}
              {l.note && <span className="block type-small font-normal text-gris-600">{l.note}</span>}
            </th>
            {l.valeurs.map((v, i) => (
              <td key={entetes[i + 1]} className={cn("tabular-nums md:py-3 md:pl-4 md:text-right", v ? "max-md:flex max-md:justify-between max-md:pt-1" : "max-md:hidden")}>
                <span aria-hidden="true" className="type-small text-gris-600 md:hidden">
                  {entetes[i + 1]}
                </span>
                <span className="whitespace-nowrap">{v}</span>
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
