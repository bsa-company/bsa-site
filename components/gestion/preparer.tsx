"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { controlClass, labelClass } from "@/components/ui/form-styles";
import { lien, titre } from "@/components/offres/cadre";
import { PDF_OFFRE, pluriel } from "@/lib/offres/format";
import { introductionProposee, mailOffre, objetPropose } from "@/lib/offres/mails/offre";
import { LIMITES } from "@/lib/offres/schema-gestion";
import type { OffreGestion } from "@/lib/offres/types";
import { cn } from "@/lib/utils";
import { Attente, conteneur, Neuf } from "./cadre";
import { ecrire } from "./client";
import { cleDOffre, noterTextes, offreConnue, preparerOffre, toutEnregistre, useDonnees, useListes } from "./donnees";
import { Lien } from "./lien";
import { Recharger } from "./recharger";

const LARGEURS = { telephone: 375, ordinateur: 660 };
const grandBouton = "h-[52px] w-full md:h-[52px]";
const petitBouton = "h-11 w-full px-4 md:h-11 md:w-auto";

/**
 * À partir de 1 024 px : réglages à gauche (400 px, fixes au défilement), aperçu à droite. En dessous, une colonne : champs,
 * aperçu, puis envoi (`contents` + `order`).
 */
const page = "mx-auto grid max-w-[720px] gap-8 lg:max-w-none lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-12";
const reglages = "contents lg:sticky lg:top-[81px] lg:block lg:self-start";
/** Aperçu : tout l'écran sous l'en-tête (57 px), moins les marges de 24 px. */
const cadreApercu = "order-2 flex min-w-0 flex-col lg:order-none lg:h-[max(560px,calc(100dvh-105px))]";
const marges = "pb-16 pt-6 md:pt-10 lg:py-6";

export function PageEnvoi() {
  return (
    <Neuf>
      <Envoi />
    </Neuf>
  );
}

function Envoi() {
  useListes(null);
  const routeur = useRouter();
  const donnees = useDonnees();
  const [erreur, setErreur] = useState<string | null>(null);
  const [prepare, setPrepare] = useState(false);
  useEffect(() => {
    let parti = false;
    void (async () => {
      await toutEnregistre();
      const recue = await preparerOffre();
      if (parti) return;
      if (recue === "vide") routeur.replace("/gestion");
      else setErreur(recue);
      setPrepare(true);
    })();
    return () => void (parti = true);
  }, [routeur]);
  // Même sélection que la dernière fois : elle s'affiche sans attendre. Sinon, seulement l'offre qui vient d'être préparée.
  const offre = prepare ? donnees.offre : offreConnue(donnees);
  if (erreur && erreur !== "vide" && !offre) return <Recharger />;
  return offre ? <Preparer key={cleDOffre(offre)} offre={offre} /> : <SqueletteEnvoi />;
}

const Retour = () => (
  <Lien href="/gestion" className={cn("inline-flex min-h-11 items-center type-small font-semibold", lien)}>
    Changer la sélection
  </Lien>
);

export function SqueletteEnvoi() {
  return (
    <main className={cn(conteneur, marges)} aria-busy="true">
      <div className={page}>
        <div className={reglages}>
          <div className="order-1">
            <Retour />
            <h1 className={cn(titre, "mt-1")}>Préparer l&apos;envoi</h1>
            <p role="status" className="mt-2 text-gris-600 max-[440px]:min-h-[52px]">
              Préparation de l&apos;offre…
            </p>
            <div aria-hidden="true">
              <p className={cn(labelClass, "mt-6")}>Objet</p>
              <Attente className="block h-12 w-full rounded-field" />
              <p className={cn(labelClass, "mt-4")}>Introduction</p>
              <Attente className="block h-[122px] w-full rounded-field" />
              <div className="h-6" />
            </div>
          </div>
        </div>
        <div aria-hidden="true" className={cn(cadreApercu, "max-lg:h-[640px]")}>
          <div className="flex h-12 gap-6 border-b border-gris-200" />
          <div className="mt-4 min-h-0 flex-1 rounded-field bg-gris-100" />
        </div>
      </div>
    </main>
  );
}

function Preparer({ offre }: { offre: OffreGestion }) {
  const proposes = { objet: objetPropose(offre.produits), introduction: introductionProposee(offre.produits) };
  const [textes, setTextes] = useState({ objet: offre.objet || proposes.objet, introduction: offre.introduction || proposes.introduction });
  const enregistres = useRef(textes);
  const [etatTextes, setEtatTextes] = useState<"" | "enregistre" | "echec">("");
  const [test, setTest] = useState<"repos" | "envoi" | "envoye" | "echec">("repos");

  /** Un texte laissé tel que proposé n'est pas gardé : il suivra la sélection. */
  const enregistrer = async (): Promise<boolean> => {
    const { objet, introduction } = enregistres.current;
    if (textes.objet === objet && textes.introduction === introduction) return true;
    const gardes = {
      objet: textes.objet.trim() === proposes.objet ? "" : textes.objet.trim(),
      introduction: textes.introduction.trim() === proposes.introduction ? "" : textes.introduction.trim(),
    };
    const reponse = await ecrire("/api/gestion/offre", { action: "textes", idOffre: offre.id, ...gardes });
    if (reponse.ok) {
      enregistres.current = textes;
      noterTextes(gardes.objet, gardes.introduction);
    }
    setEtatTextes(reponse.ok ? "enregistre" : "echec");
    return reponse.ok;
  };
  const envoyerTest = async () => {
    if (test === "envoi") return;
    setTest("envoi");
    const ok = (await enregistrer()) && (await ecrire("/api/gestion/offre", { action: "test", idOffre: offre.id })).ok;
    setTest(ok ? "envoye" : "echec");
  };

  return (
    <main className={cn(conteneur, marges)}>
      <div className={page}>
        <div className={reglages}>
          <div className="order-1">
            <Retour />
            <h1 className={cn(titre, "mt-1")}>Préparer l&apos;envoi</h1>
            <p className="mt-2 text-gris-600">
              {pluriel(offre.produits.length, "produit")} dans l&apos;offre. Rien ne part avant votre accord.
            </p>
            <label htmlFor="objet" className={cn(labelClass, "mt-6")}>
              Objet
            </label>
            <input
              id="objet"
              value={textes.objet}
              maxLength={LIMITES.objet}
              onChange={(e) => setTextes({ ...textes, objet: e.target.value })}
              onBlur={enregistrer}
              className={cn(controlClass, "h-12")}
            />
            <label htmlFor="introduction" className={cn(labelClass, "mt-4")}>
              Introduction
            </label>
            <textarea
              id="introduction"
              rows={4}
              value={textes.introduction}
              maxLength={LIMITES.introduction}
              onChange={(e) => setTextes({ ...textes, introduction: e.target.value })}
              onBlur={enregistrer}
              className={cn(controlClass, "block py-3")}
            />
            <p role="status" className={cn("min-h-6 pt-1 type-small", etatTextes === "echec" ? "text-erreur" : "text-gris-600")}>
              {etatTextes === "enregistre" && "Enregistré"}
              {etatTextes === "echec" && "Le texte n'a pas été enregistré. Vérifiez la connexion, puis modifiez-le à nouveau."}
            </p>
          </div>
          <section aria-label="Envoi" className="order-3 lg:mt-3">
            <Button onClick={envoyerTest} disabled={test === "envoi"} className={grandBouton}>
              {test === "envoi" ? "Envoi du test…" : "Recevoir un mail de test"}
            </Button>
            <p role="status" className={cn("min-h-6 pt-2 type-small", test === "echec" ? "text-erreur" : "text-gris-600")}>
              {test === "envoye" && "Le mail de test est parti vers l'adresse de test."}
              {test === "echec" && "Le mail de test n'est pas parti. Réessayez."}
              {(test === "repos" || test === "envoi") && "Il part uniquement vers l'adresse de test, jamais vers un magasin."}
            </p>
            <Button disabled aria-describedby="aide-envoi" className={cn(grandBouton, "mt-4")}>
              Envoyer aux magasins
            </Button>
            <p id="aide-envoi" className="pt-2 type-small text-gris-600">
              Disponible après le branchement de Brevo
            </p>
          </section>
        </div>
        <Apercus offre={offre} textes={textes} />
      </div>
    </main>
  );
}

const ONGLETS = { mail: "Mail", pdf: "PDF", page: "Page de commande" };
type Onglet = keyof typeof ONGLETS;

/** Les trois choses que reçoit un magasin, une par onglet. */
function Apercus({ offre, textes }: { offre: OffreGestion; textes: { objet: string; introduction: string } }) {
  const [onglet, setOnglet] = useState<Onglet>("mail");
  /** Un document n'est chargé qu'à la première ouverture de son onglet, puis gardé. */
  const [vus, setVus] = useState<Onglet[]>(["mail"]);
  const [largeur, setLargeur] = useState<keyof typeof LARGEURS>("telephone");
  const choisir = (nom: Onglet) => {
    setOnglet(nom);
    setVus((deja) => (deja.includes(nom) ? deja : [...deja, nom]));
  };
  const auClavier = (evenement: KeyboardEvent) => {
    const noms = Object.keys(ONGLETS) as Onglet[];
    const pas = { ArrowRight: 1, ArrowLeft: -1 }[evenement.key];
    const suivant = evenement.key === "Home" ? noms[0] : evenement.key === "End" ? noms.at(-1)! : pas && noms[(noms.indexOf(onglet) + pas + noms.length) % noms.length];
    if (!suivant) return;
    evenement.preventDefault();
    choisir(suivant);
    document.getElementById(`onglet-${suivant}`)?.focus();
  };
  const panneau = (nom: Onglet, outils: ReactNode, contenu: ReactNode) => (
    <div
      role="tabpanel"
      id={`panneau-${nom}`}
      aria-labelledby={`onglet-${nom}`}
      hidden={onglet !== nom}
      className={cn("min-h-0 flex-1 flex-col gap-3 pt-3", onglet === nom && "flex")}
    >
      <div className="flex min-h-11 flex-wrap items-center justify-between gap-3">{outils}</div>
      {vus.includes(nom) && contenu}
    </div>
  );
  const pdf = `/api/offres/pdf/${offre.id}/${PDF_OFFRE}`;
  const cadre = "h-[640px] w-full rounded-field border border-gris-300 bg-gris-100 max-md:hidden lg:h-auto lg:min-h-0 lg:flex-1";
  const boutonSecondaire = cn(buttonVariants({ variant: "secondaire" }), petitBouton);
  return (
    <section aria-label="Aperçu" className={cadreApercu}>
      <div role="tablist" aria-label="Aperçu" onKeyDown={auClavier} className="flex shrink-0 gap-6 border-b border-gris-200">
        {(Object.keys(ONGLETS) as Onglet[]).map((nom) => (
          <button
            key={nom}
            type="button"
            role="tab"
            id={`onglet-${nom}`}
            aria-selected={onglet === nom}
            aria-controls={`panneau-${nom}`}
            tabIndex={onglet === nom ? 0 : -1}
            onClick={() => choisir(nom)}
            className={cn(
              "-mb-px h-12 min-w-11 border-y-[3px] border-transparent font-semibold",
              onglet === nom ? "border-b-noir" : "text-gris-600 hover:text-noir",
            )}
          >
            {ONGLETS[nom]}
          </button>
        ))}
      </div>
      {panneau(
        "mail",
        <fieldset>
          <legend className="sr-only">Aperçu du mail</legend>
          <div className="flex gap-2">
            {(Object.keys(LARGEURS) as (keyof typeof LARGEURS)[]).map((choix) => (
              <label key={choix} className="cursor-pointer">
                <input type="radio" name="largeur" checked={largeur === choix} onChange={() => setLargeur(choix)} className="peer sr-only" />
                <span className="flex h-11 items-center rounded-pill border border-gris-400 px-5 text-[0.9375rem] font-semibold peer-checked:border-noir peer-checked:bg-noir peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-noir">
                  {choix === "telephone" ? "Téléphone" : "Ordinateur"}
                </span>
              </label>
            ))}
          </div>
        </fieldset>,
        <ApercuMail offre={offre} textes={textes} largeur={LARGEURS[largeur]} visible={onglet === "mail"} />,
      )}
      {panneau(
        "pdf",
        <>
          <p className="type-small text-gris-600">La pièce jointe, {pluriel(offre.produits.length, "page")}</p>
          <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
            <a href={pdf} target="_blank" rel="noopener" className={boutonSecondaire}>
              Voir en grand
            </a>
            <a href={`${pdf}?telecharger`} download={PDF_OFFRE} target="_blank" rel="noopener" className={boutonSecondaire}>
              Télécharger
            </a>
          </div>
        </>,
        // Sur téléphone, un PDF ne se lit pas dans une page : il s'ouvre dans un onglet.
        <iframe src={`${pdf}#toolbar=0`} title="Aperçu du PDF" className={cadre} />,
      )}
      {panneau(
        "page",
        <>
          <p className="type-small text-gris-600">Aperçu en lecture seule : aucune commande possible.</p>
          <a href="/gestion/apercu" target="_blank" rel="noopener" className={boutonSecondaire}>
            Ouvrir
          </a>
        </>,
        <iframe src="/gestion/apercu" title="Aperçu de la page de commande" className={cadre} />,
      )}
    </section>
  );
}

/** Le vrai mail, dans un cadre isolé sans script, centré et réduit pour tenir dans la place disponible. */
function ApercuMail({
  offre,
  textes,
  largeur,
  visible,
}: {
  offre: OffreGestion;
  textes: { objet: string; introduction: string };
  largeur: number;
  visible: boolean;
}) {
  const [montres, setMontres] = useState(textes);
  useEffect(() => {
    const minuteur = window.setTimeout(() => setMontres(textes), 400);
    return () => window.clearTimeout(minuteur);
  }, [textes]);
  const { objet, html } = useMemo(
    () =>
      mailOffre({
        ...offre,
        ...montres,
        lien: "/gestion/apercu",
        photo: (produit) => (produit.photo ? `/api/offres/photo/${produit.photo}?l=1200` : null),
        logo: "/brand/bsa-company-mail.png",
      }),
    [offre, montres],
  );
  const boite = useRef<HTMLDivElement>(null);
  const cadre = useRef<HTMLIFrameElement>(null);
  const [place, setPlace] = useState(largeur);
  const [hauteur, setHauteur] = useState(700);
  useEffect(() => {
    const observateur = new ResizeObserver(([entree]) => entree.contentRect.width && setPlace(entree.contentRect.width));
    if (boite.current) observateur.observe(boite.current);
    return () => observateur.disconnect();
  }, []);
  const mesurer = () => {
    const contenu = cadre.current?.contentDocument?.body?.firstElementChild?.getBoundingClientRect().height;
    if (contenu) setHauteur(Math.ceil(contenu));
  };
  useEffect(() => {
    // Après un changement de largeur ou d'onglet, ou une photo chargée plus tard.
    const minuteurs = [0, 50, 600, 2000].map((delai) => window.setTimeout(mesurer, delai));
    return () => minuteurs.forEach((minuteur) => window.clearTimeout(minuteur));
  }, [largeur, html, visible]);
  const echelle = Math.min(1, place / largeur);
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-field border border-gris-300 bg-gris-100">
      <p className="max-w-none shrink-0 border-b border-gris-300 bg-white px-4 py-3 type-small break-words">
        <span className="text-gris-600">Objet&nbsp;: </span>
        <strong className="font-semibold">{objet}</strong>
      </p>
      {/* Place de la barre de défilement réservée des deux côtés, sans fond blanc : le mail reste centré. */}
      <div
        tabIndex={0}
        role="region"
        aria-label="Contenu du mail"
        className="min-h-0 flex-1 outline-offset-[-2px] [scrollbar-color:var(--color-gris-400)_transparent] lg:overflow-y-auto lg:overflow-x-hidden lg:p-6 lg:[scrollbar-gutter:stable_both-edges]"
      >
        <div ref={boite}>
          <div className="mx-auto overflow-hidden" style={{ width: largeur * echelle, height: hauteur * echelle }}>
            <iframe
              ref={cadre}
              title="Aperçu du mail"
              srcDoc={html}
              scrolling="no"
              onLoad={mesurer}
              sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
              style={{ width: largeur, height: hauteur, transform: `scale(${echelle})`, transformOrigin: "0 0" }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
