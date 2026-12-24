"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { titre } from "@/components/offres/cadre";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/form-styles";
import type { EtatSynchro, MagasinTrouve } from "@/lib/offres/envoi/magasins";
import { GROUPES, MODES_GROUPE, NOMS_GROUPES, type Groupe, type ModeGroupe } from "@/lib/offres/envoi/regles";
import { heure, jour, milliers, pluriel } from "@/lib/offres/format";
import { cn } from "@/lib/utils";
import { Attente, conteneur } from "./cadre";
import { ecrire, lire } from "./client";
import { chargerMagasins, noterEcriture, useDonnees, useListes } from "./donnees";
import { BandeauEssai } from "./essai";
import { Recharger } from "./recharger";

const sousTitre = "text-[1.375rem] font-bold leading-7";

export function PageMagasins() {
  useListes("magasins");
  const { magasins: resume, pannes } = useDonnees();
  if (!resume && pannes.magasins) return <Recharger />;
  return (
    <>
      <BandeauEssai />
      <main className={cn(conteneur, "pb-16 pt-8 md:pt-12")} aria-busy={!resume}>
        <h1 className={titre}>Magasins</h1>
        <div className="mt-6 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
          <Synchronisation />
          <Groupes />
        </div>
        <Recherche />
      </main>
    </>
  );
}

type Avance = { ok: true; etat: EtatSynchro } | { ok: false; erreur: string; message?: string };

function Synchronisation() {
  const { magasins: resume } = useDonnees();
  const [etat, setEtat] = useState<EtatSynchro | null>(null);
  const [travail, setTravail] = useState(false);
  const [erreur, setErreur] = useState("");
  const monte = useRef(true);
  useEffect(() => {
    monte.current = true;
    return () => void (monte.current = false);
  }, []);

  const connu = etat ?? resume?.synchro ?? null;
  const interrompue = Boolean(connu && connu.phase !== "finie" && !travail);
  /** Une étape après l'autre. Quitter la page suspend la synchronisation ; elle reprend au même endroit. */
  const synchroniser = async () => {
    setTravail(true);
    setErreur("");
    let nouvelle = !interrompue;
    for (let rates = 0; monte.current; ) {
      const reponse = (await ecrire<{ etat: EtatSynchro }>("/api/gestion/magasins", { action: "synchroniser", nouvelle })) as Avance;
      if (reponse.ok) {
        nouvelle = false;
        rates = 0;
        setEtat(reponse.etat);
        if (reponse.etat.phase === "finie") break;
      } else if (reponse.erreur === "brevo" || reponse.erreur === "session" || ++rates >= 4) {
        setErreur(
          reponse.message ??
            (reponse.erreur === "occupe" ? "Une synchronisation est déjà en cours dans une autre fenêtre." : "La synchronisation s'est interrompue. Rien n'est perdu : elle reprendra au même endroit."),
        );
        break;
      } else {
        // Réponse perdue : l'étape a pu aboutir. Le serveur sait où elle en est.
        await new Promise((suite) => window.setTimeout(suite, reponse.erreur === "occupe" ? 5000 : 2000 * rates));
      }
    }
    if (!monte.current) return;
    setTravail(false);
    noterEcriture();
    void chargerMagasins();
  };

  const enCodes = connu?.phase === "codes";
  const enMessageries = connu?.phase === "messageries";
  const [fait, total] = !connu ? [0, 0] : enMessageries ? [connu.domaines, connu.domainesTotal] : enCodes ? [connu.ecrits, connu.aEcrire] : [connu.lus, connu.total];
  const chiffres = resume && ([
    ["Magasins prêts", resume.prets],
    ["Désinscrits ou rejetés", resume.bloques],
    ["Lignes à problème", resume.problemes + (connu?.sansAdresse ?? 0)],
    ...(connu?.phase === "finie" ? ([["Nouveaux à la dernière synchronisation", connu.nouveaux]] as [string, number][]) : []),
  ] as [string, number][]);
  return (
    <section aria-labelledby="titre-synchro">
      <h2 id="titre-synchro" className={sousTitre}>
        Base des magasins
      </h2>
      <p className="mt-2 text-gris-600">Les magasins viennent de votre liste Brevo. Chacun reçoit un code personnel, qui ne change jamais.</p>
      <dl className="mt-4 divide-y divide-gris-200 border-y border-gris-200">
        {chiffres
          ? chiffres.map(([nom, nombre]) => (
              <div key={nom} className="flex justify-between gap-4 py-3">
                <dt>{nom}</dt>
                <dd className="font-semibold tabular-nums">{milliers(nombre)}</dd>
              </div>
            ))
          : [0, 1, 2].map((i) => (
              <div key={i} className="py-3">
                <Attente className="h-5 w-3/5" />
              </div>
            ))}
      </dl>
      {resume && resume.problemes > 0 && (
        <p className="mt-2 type-small text-gris-600">Lignes à problème : adresse absente ou en double, sortie de la liste Brevo, ou code pas encore dans Brevo. Elles ne reçoivent rien.</p>
      )}
      <Button className="mt-6 h-[52px] w-full md:h-[52px] md:w-[280px]" onClick={synchroniser} disabled={travail || !resume}>
        {travail ? "Synchronisation…" : interrompue ? "Reprendre la synchronisation" : "Synchroniser"}
      </Button>
      {(travail || interrompue) && total > 0 && (
        <div className="mt-4">
          <progress max={total} value={fait} aria-label="Avancement" className="h-2 w-full appearance-none overflow-hidden rounded-pill bg-gris-200 [&::-moz-progress-bar]:bg-noir [&::-webkit-progress-bar]:bg-gris-200 [&::-webkit-progress-value]:bg-noir" />
        </div>
      )}
      <p role="status" className="mt-2 min-h-5 type-small text-gris-600">
        {travail && !total && (enMessageries ? "Vérification des messageries…" : "Lecture de Brevo…")}
        {(travail || interrompue) && total > 0 && enMessageries && `Messageries vérifiées : ${milliers(fait)} domaines sur ${milliers(total)}`}
        {(travail || interrompue) && total > 0 && !enMessageries && `${enCodes ? "Codes envoyés à Brevo" : "Lecture de Brevo"} : ${milliers(fait)} magasins sur ${milliers(total)}`}
        {!travail && !interrompue && connu?.fin && `Dernière synchronisation le ${jour(connu.fin)} à ${heure(connu.fin)}, ${pluriel(connu.total, "contact")} dans Brevo.`}
        {!travail && resume && !connu && "Aucune synchronisation pour l'instant."}
      </p>
      {travail && <p className="mt-1 type-small text-gris-600">Gardez cette page ouverte. Si vous la quittez, la synchronisation reprendra au même endroit.</p>}
      {!travail && connu?.phase === "finie" && connu.avis && (
        <p className="mt-2 text-erreur">
          {connu.avis === "panne"
            ? "Trop de messageries n'ont pas pu être vérifiées. L'ancienne liste des adresses Google est gardée. Synchronisez de nouveau plus tard."
            : "La liste des adresses Google est trop longue pour le Google Sheet. Elle n'a pas été enregistrée : l'ancienne est gardée."}
        </p>
      )}
      <p role="alert" className="mt-2 font-semibold text-erreur empty:hidden">
        {erreur}
      </p>
    </section>
  );
}

function Groupes() {
  const { magasins: resume } = useDonnees();
  const [etat, setEtat] = useState<"" | "encours" | "fait" | "echec">("");
  const choisir = async (groupe: Groupe, mode: ModeGroupe) => {
    if (!resume) return;
    const avant = resume;
    const reglage = { ...resume.reglage, [groupe]: mode };
    noterEcriture({ magasins: { ...resume, reglage } });
    setEtat("encours");
    const { ok } = await ecrire("/api/gestion/magasins", { action: "groupes", reglage });
    noterEcriture(ok ? { destinataires: null } : { magasins: avant });
    setEtat(ok ? "fait" : "echec");
  };
  return (
    <section aria-labelledby="titre-groupes">
      <h2 id="titre-groupes" className={sousTitre}>
        Groupes sensibles
      </h2>
      <p className="mt-2 text-gris-600">
        En pause&nbsp;: aucun mail. Petite dose&nbsp;: 16&nbsp;% des mails du jour, 80 au plus, tous groupes confondus. Un magasin présent dans deux groupes suit le plus strict.
      </p>
      <ul className="mt-4 divide-y divide-gris-200 border-y border-gris-200">
        {NOMS_GROUPES.map((groupe) => (
          <li key={groupe} className="py-3">
            <fieldset disabled={!resume || etat === "encours"} className="flex flex-col gap-2 min-[560px]:flex-row min-[560px]:items-center min-[560px]:justify-between min-[560px]:gap-4">
              <legend className="sr-only">{GROUPES[groupe]}</legend>
              <p aria-hidden="true" className="min-w-0">
                <span className="font-semibold">{GROUPES[groupe]}</span>
                <span className="block type-small text-gris-600">{resume ? pluriel(resume.groupes[groupe], "magasin") : <Attente className="h-4 w-24" />}</span>
              </p>
              <div className="flex shrink-0 gap-2">
                {MODES_GROUPE.map((mode) => (
                  <label key={mode} className="cursor-pointer">
                    <input type="radio" name={`groupe-${groupe}`} checked={resume?.reglage[groupe] === mode} onChange={() => choisir(groupe, mode)} className="peer sr-only" />
                    <span className="flex h-11 items-center whitespace-nowrap rounded-pill border border-gris-400 px-3.5 text-[0.875rem] font-semibold peer-checked:border-noir peer-checked:bg-noir peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-noir">
                      {mode}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          </li>
        ))}
      </ul>
      <p role="status" className={cn("mt-2 min-h-5 type-small", etat === "echec" ? "text-erreur" : "text-gris-600")}>
        {etat === "encours" && "Enregistrement…"}
        {etat === "fait" && "Enregistré"}
        {etat === "echec" && "Le réglage n'a pas été enregistré. Vérifiez la connexion et réessayez."}
      </p>
    </section>
  );
}

type Trouves = { trouves: MagasinTrouve[]; nombre: number };
function Recherche() {
  const [texte, setTexte] = useState("");
  const [resultat, setResultat] = useState<(Trouves & { pour: string }) | "echec" | null>(null);
  const cherche = texte.trim();
  useEffect(() => {
    if (cherche.length < 2) return;
    let depasse = false;
    const minuteur = window.setTimeout(async () => {
      const reponse = await lire<Trouves>(`/api/gestion/magasins?q=${encodeURIComponent(cherche)}`);
      if (!depasse) setResultat(reponse.ok ? { ...reponse, pour: cherche } : "echec");
    }, 200);
    return () => {
      depasse = true;
      window.clearTimeout(minuteur);
    };
  }, [cherche]);
  const actif = cherche.length >= 2;
  const lu = actif && resultat !== "echec" ? resultat : null;
  return (
    <section aria-labelledby="titre-recherche" className="mt-12">
      <h2 id="titre-recherche" className={sousTitre}>
        Chercher un magasin
      </h2>
      <label className="relative mt-4 block md:w-96">
        <span className="sr-only">Enseigne, nom, ville, code postal ou adresse mail</span>
        <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-gris-600" />
        <input
          type="search"
          value={texte}
          maxLength={100}
          onChange={(e) => setTexte(e.target.value)}
          placeholder="Enseigne, nom ou adresse mail"
          autoComplete="off"
          className={cn(controlClass, "h-12 pl-11 placeholder:text-gris-600")}
        />
      </label>
      <p role="status" className="mt-3 min-h-5 type-small text-gris-600">
        {actif && resultat === "echec" && "La recherche n'a pas abouti. Réessayez."}
        {actif && !resultat && "Recherche…"}
        {lu && (lu.nombre === 0 ? "Aucun magasin ne correspond." : `${pluriel(lu.nombre, "magasin")}${lu.nombre > lu.trouves.length ? `, les ${lu.trouves.length} premiers` : ""}`)}
      </p>
      {lu && lu.trouves.length > 0 && (
        <ul className="mt-2 divide-y divide-gris-200 border-y border-gris-200">
          {lu.trouves.map((m) => (
            <li key={m.email} className="grid gap-x-6 gap-y-1 py-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_220px]">
              <p className="min-w-0 break-words">
                <span className="font-semibold">{m.magasin || m.societe || "Sans nom"}</span>
                <span className="block type-small text-gris-600">{[m.enseigne, [m.codePostal, m.ville].filter(Boolean).join(" ")].filter(Boolean).join(", ")}</span>
              </p>
              <p className="min-w-0 break-all type-small text-gris-600">{m.email}</p>
              <p className="type-small">
                <span className="font-semibold">{m.recevable ? "Peut recevoir" : m.etat || "Pas encore prêt"}</span>
                {m.groupes.length > 0 && <span className="block text-gris-600">{m.groupes.map((g) => GROUPES[g]).join(", ")}</span>}
                {m.dernierEnvoi > 0 && <span className="block text-gris-600">Dernier mail le {jour(new Date(m.dernierEnvoi).toISOString())}</span>}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
