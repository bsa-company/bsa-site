"use client";

import { Check, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { controlClass, labelClass } from "@/components/ui/form-styles";
import { lien } from "@/components/offres/cadre";
import { bilan, DELAIS, ecart, joursDEnvoi, normaliser, PAR_JOUR, type Bilan, type Case, type Choix, type ReglageGroupes } from "@/lib/offres/envoi/regles";
import { milliers, periode, pluriel } from "@/lib/offres/format";
import { cn } from "@/lib/utils";
import { Attente } from "./cadre";
import { Lien } from "./lien";

export const CHOIX_DE_DEPART: Choix = { enseignes: [], delai: 7, exclureDecembre: true, maximum: null, parJour: PAR_JOUR.defaut };
type Donnees = { cases: Case[]; reglage: ReglageGroupes; debut: string };
const VISIBLES = 60;

const aujourdhuiAParis = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());

/** Résultat du choix : même calcul que le serveur, qui le refait avant tout envoi. */
export function resultat({ cases, reglage, debut }: Donnees, choix: Choix): Bilan & { periode: string } {
  const b = bilan(cases, choix, reglage, aujourdhuiAParis());
  const jours = joursDEnvoi(debut, b.jours);
  return { ...b, periode: jours.length ? periode(jours[0], jours.at(-1)!) : "" };
}

export function Destinataires({
  donnees,
  panne,
  choix,
  onChoix,
}: {
  donnees: Donnees | null;
  panne: boolean;
  choix: Choix;
  onChoix: (choix: Choix) => void;
}) {
  const [recherche, setRecherche] = useState("");
  const [toutes, setToutes] = useState(false);
  const [saisieParJour, setSaisieParJour] = useState(String(choix.parJour));
  const [saisieMaximum, setSaisieMaximum] = useState(choix.maximum ? String(choix.maximum) : "");
  const changer = (changements: Partial<Choix>) => onChoix({ ...choix, ...changements });

  // Disponibles : ce que l'enseigne apporterait avec les réglages du moment.
  const enseignes = useMemo(() => {
    const nombres = new Map<string, number>();
    const aujourdhui = aujourdhuiAParis();
    for (const une of donnees?.cases ?? []) {
      nombres.set(une.enseigne, (nombres.get(une.enseigne) ?? 0) + (ecart(une, choix, donnees!.reglage, aujourdhui) ? 0 : une.nombre));
    }
    return [...nombres].map(([nom, nombre]) => ({ nom, nombre, cle: normaliser(nom) })).sort((a, b) => b.nombre - a.nombre || a.nom.localeCompare(b.nom, "fr"));
  }, [donnees, choix]);
  const mots = normaliser(recherche).split(" ").filter(Boolean);
  const trouvees = enseignes.filter(({ cle }) => mots.every((mot) => cle.includes(mot)));
  const montrees = toutes ? trouvees : trouvees.slice(0, VISIBLES);
  const cochees = new Set(choix.enseignes);
  const toutCoche = trouvees.length > 0 && trouvees.every(({ nom }) => cochees.has(nom));
  const cocher = (noms: string[], oui: boolean) => {
    const suite = new Set(cochees);
    for (const nom of noms) if (oui) suite.add(nom);
    else suite.delete(nom);
    changer({ enseignes: [...suite] });
  };
  const vu = donnees && resultat(donnees, choix);
  const nombre = (texte: string) => (/^\d{1,6}$/.test(texte.replace(/\s/g, "")) ? Number(texte.replace(/\s/g, "")) : null);
  const parJourFaux = nombre(saisieParJour) === null || nombre(saisieParJour)! < PAR_JOUR.min || nombre(saisieParJour)! > PAR_JOUR.max;

  return (
    <section aria-labelledby="titre-destinataires">
      <h2 id="titre-destinataires" className="text-[1.375rem] font-bold leading-7">
        Destinataires
      </h2>
      {!donnees && panne && <p className="mt-2 text-erreur">La liste des magasins n&apos;a pas pu être lue. Rechargez la page.</p>}
      {donnees && donnees.cases.length === 0 && (
        <p className="mt-2">
          Aucun magasin prêt.{" "}
          <Lien href="/gestion/magasins" className={cn("font-semibold", lien)}>
            Synchroniser les magasins
          </Lien>
        </p>
      )}

      <fieldset className="mt-4" disabled={!donnees}>
        <legend className={labelClass}>Enseignes</legend>
        <label className="relative block">
          <span className="sr-only">Chercher une enseigne</span>
          <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-3.5 size-5 text-gris-600" />
          <input type="search" value={recherche} onChange={(e) => setRecherche(e.target.value)} placeholder="Chercher une enseigne" autoComplete="off" className={cn(controlClass, "h-12 pl-11 placeholder:text-gris-600")} />
        </label>
        <div className="flex min-h-11 items-center justify-between gap-4 type-small">
          <span className="text-gris-600">{donnees ? `${pluriel(cochees.size, "enseigne")} ${cochees.size > 1 ? "cochées" : "cochée"}` : ""}</span>
          <button type="button" disabled={!trouvees.length} onClick={() => cocher(trouvees.map(({ nom }) => nom), !toutCoche)} className={cn("min-h-11 font-semibold disabled:opacity-50", lien)}>
            {toutCoche ? "Tout décocher" : "Tout cocher"}
          </button>
        </div>
        <ul aria-label="Enseignes" tabIndex={0} className="h-[268px] overflow-y-auto rounded-field border border-gris-300 focus-visible:outline-2 focus-visible:outline-noir">
          {!donnees &&
            [0, 1, 2, 3, 4].map((i) => (
              <li key={i} aria-hidden="true" className="flex h-11 items-center px-4">
                <Attente className="h-4 w-3/5" />
              </li>
            ))}
          {montrees.map(({ nom, nombre: disponibles }) => (
            <li key={nom}>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-1.5 hover:bg-gris-100">
                <input type="checkbox" checked={cochees.has(nom)} onChange={(e) => cocher([nom], e.target.checked)} className="peer sr-only" />
                <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-[6px] border-2 border-noir bg-white text-white peer-checked:bg-noir peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-noir">
                  <Check className="size-4" strokeWidth={3} />
                </span>
                <span className="min-w-0 flex-1 break-words leading-5">{nom}</span>
                <span className="type-small text-gris-600 tabular-nums">{milliers(disponibles)}</span>
              </label>
            </li>
          ))}
          {donnees && trouvees.length === 0 && <li className="p-4 text-gris-600">Aucune enseigne ne correspond.</li>}
          {trouvees.length > montrees.length && (
            <li className="px-4">
              <button type="button" onClick={() => setToutes(true)} className={cn("min-h-11 type-small font-semibold", lien)}>
                Voir les {milliers(trouvees.length - montrees.length)} autres
              </button>
            </li>
          )}
        </ul>
      </fieldset>

      <label htmlFor="delai" className={cn(labelClass, "mt-5")}>
        Exclure ceux qui ont déjà reçu un mail de l&apos;outil
      </label>
      <select id="delai" value={choix.delai} onChange={(e) => changer({ delai: Number(e.target.value) as Choix["delai"] })} className={cn(controlClass, "h-12")}>
        {DELAIS.map((d) => (
          <option key={d} value={d}>
            {d ? `depuis moins de ${d} jours` : "Ne pas exclure"}
          </option>
        ))}
      </select>
      <label className="mt-4 flex min-h-11 cursor-pointer items-center gap-3">
        <input type="checkbox" checked={choix.exclureDecembre} onChange={(e) => changer({ exclureDecembre: e.target.checked })} className="peer sr-only" />
        <span aria-hidden="true" className="grid size-6 shrink-0 place-items-center rounded-[6px] border-2 border-noir bg-white text-white peer-checked:bg-noir peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-noir">
          <Check className="size-4" strokeWidth={3} />
        </span>
        <span>Exclure les magasins déjà prévus ou contactés en décembre</span>
      </label>
      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="par-jour" className={labelClass}>
            Mails par jour
          </label>
          <input
            id="par-jour"
            inputMode="numeric"
            value={saisieParJour}
            aria-invalid={parJourFaux}
            aria-describedby="aide-par-jour"
            onChange={(e) => {
              setSaisieParJour(e.target.value);
              const lu = nombre(e.target.value);
              if (lu !== null && lu >= PAR_JOUR.min && lu <= PAR_JOUR.max) changer({ parJour: lu });
            }}
            onBlur={() => setSaisieParJour(String(choix.parJour))}
            className={cn(controlClass, "h-12")}
          />
          <p id="aide-par-jour" className={cn("mt-1 text-[0.8125rem] leading-5", parJourFaux ? "text-erreur" : "text-gris-600")}>
            De {PAR_JOUR.min} à {milliers(PAR_JOUR.max)}
          </p>
        </div>
        <div>
          <label htmlFor="maximum" className={labelClass}>
            Maximum
          </label>
          <input
            id="maximum"
            inputMode="numeric"
            value={saisieMaximum}
            placeholder="Aucun"
            onChange={(e) => {
              setSaisieMaximum(e.target.value);
              changer({ maximum: nombre(e.target.value) || null });
            }}
            onBlur={() => setSaisieMaximum(choix.maximum ? String(choix.maximum) : "")}
            className={cn(controlClass, "h-12 placeholder:text-gris-600")}
          />
          <p className="mt-1 text-[0.8125rem] leading-5 text-gris-600">Facultatif</p>
        </div>
      </div>

      <div aria-live="polite" className="mt-5 min-h-[72px] rounded-field bg-gris-100 p-4">
        {!vu ? (
          <Attente className="h-5 w-4/5 bg-gris-200" />
        ) : vu.total ? (
          <p className="font-semibold">
            {pluriel(vu.total, "magasin")}, {vu.jours} {vu.jours > 1 ? "jours" : "jour"} d&apos;envoi, {vu.periode}
          </p>
        ) : (
          <p className="font-semibold">{cochees.size ? "Aucun magasin à contacter avec ces réglages." : "Cochez au moins une enseigne."}</p>
        )}
        {vu && vu.ecartes.pause + vu.ecartes.decembre + vu.ecartes.delai > 0 && (
          <ul className="mt-2 type-small text-gris-600">
            {vu.ecartes.pause > 0 && (
              <li>
                {pluriel(vu.ecartes.pause, "magasin")} {vu.ecartes.pause > 1 ? "écartés" : "écarté"} : groupe sensible en pause.{" "}
                <Lien href="/gestion/magasins" className={lien}>
                  Régler
                </Lien>
              </li>
            )}
            {vu.ecartes.decembre > 0 && <li>{pluriel(vu.ecartes.decembre, "magasin")} : décembre.</li>}
            {vu.ecartes.delai > 0 && <li>{pluriel(vu.ecartes.delai, "magasin")} : mail reçu récemment.</li>}
          </ul>
        )}
      </div>
      <p className="mt-2 type-small text-gris-600">Les désinscrits, les adresses rejetées et les plaintes sont toujours exclus.</p>
    </section>
  );
}
