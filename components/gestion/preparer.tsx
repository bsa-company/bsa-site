"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { controlClass, labelClass } from "@/components/ui/form-styles";
import { lien, titre } from "@/components/offres/cadre";
import { jourLong, PDF_OFFRE, pluriel } from "@/lib/offres/format";
import type { Choix } from "@/lib/offres/envoi/regles";
import { introductionProposee, mailOffre, objetPropose } from "@/lib/offres/mails/offre";
import { LIMITES } from "@/lib/offres/schema-gestion";
import type { OffreGestion } from "@/lib/offres/types";
import { cn } from "@/lib/utils";
import { Attente, conteneur, Neuf } from "./cadre";
import { ecrire } from "./client";
import { Destinataires, resultat, CHOIX_DE_DEPART } from "./destinataires";
import { chargerDestinataires, chargerEnvois, cleDOffre, noterEcriture, noterTextes, offreConnue, preparerOffre, toutEnregistre, useDonnees, useListes } from "./donnees";
import { BandeauEssai } from "./essai";
import { Fenetre } from "./fenetre";
import { Lien } from "./lien";
import { Recharger } from "./recharger";

const LARGEURS = { telephone: 375, ordinateur: 660 };
const grandBouton = "h-[52px] w-full md:h-[52px]";
const petitBouton = "h-11 w-full px-4 md:h-11 md:w-auto";

/**
 * À partir de 1 024 px : réglages à gauche (400 px), aperçu à droite, fixe au défilement. En dessous, une colonne : champs,
 * aperçu, puis envoi (`contents` + `order`).
 */
const page = "mx-auto grid max-w-[720px] gap-8 lg:max-w-none lg:grid-cols-[400px_minmax(0,1fr)] lg:gap-12";
const reglages = "contents lg:block";
/** Aperçu : tout l'écran sous l'en-tête (57 px), moins les marges de 24 px. */
const cadreApercu = "order-2 flex min-w-0 flex-col lg:sticky lg:top-[81px] lg:order-none lg:self-start lg:h-[max(560px,calc(100dvh-105px))]";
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
  return (
    <>
      <BandeauEssai />
      {offre ? <Preparer key={cleDOffre(offre)} offre={offre} /> : <SqueletteEnvoi />}
    </>
  );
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
  const { destinataires, pannes } = useDonnees();
  const [choix, setChoix] = useState<Choix>(choixGarde);
  const choisir = (nouveau: Choix) => setChoix((choixGarde = nouveau));
  useEffect(() => {
    void chargerDestinataires();
  }, []);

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
      // Un autre texte est une autre version : elle n'a pas été testée.
      if (destinataires) noterEcriture({ destinataires: { ...destinataires, teste: null } });
      setTest("repos");
      noterTextes(gardes.objet, gardes.introduction);
    }
    setEtatTextes(reponse.ok ? "enregistre" : "echec");
    return reponse.ok;
  };
  const envoyerTest = async () => {
    if (test === "envoi") return;
    setTest("envoi");
    const recu = (await enregistrer()) && (await ecrire<{ empreinte: string }>("/api/gestion/offre", { action: "test", idOffre: offre.id }));
    const ok = Boolean(recu && recu.ok);
    if (recu && recu.ok) {
      noterEcriture();
      await chargerDestinataires();
    }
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
          <section aria-label="Envoi" className="order-3 min-w-0 lg:mt-3">
            <Destinataires donnees={destinataires} panne={pannes.destinataires} choix={choix} onChoix={choisir} />
            <Button onClick={envoyerTest} disabled={test === "envoi"} variant="secondaire" className={cn(grandBouton, "mt-8")}>
              {test === "envoi" ? "Envoi du test…" : "Recevoir un mail de test"}
            </Button>
            <p role="status" className={cn("min-h-6 pt-2 type-small", test === "echec" ? "text-erreur" : "text-gris-600")}>
              {test === "envoye" && "Le mail de test est parti vers l'adresse de test."}
              {test === "echec" && "Le mail de test n'est pas parti. Réessayez."}
              {(test === "repos" || test === "envoi") && "Il part uniquement vers l'adresse de test, jamais vers un magasin."}
            </p>
            <Envoyer offre={offre} textes={textes} choix={choix} enregistrer={enregistrer} />
          </section>
        </div>
        <Apercus offre={offre} textes={textes} />
      </div>
    </main>
  );
}

/** Choix des destinataires, gardé tant que l'onglet reste ouvert. */
let choixGarde: Choix = CHOIX_DE_DEPART;

const ERREURS_ENVOI: Record<string, string> = {
  offre_changee: "L'offre a changé depuis votre aperçu. Rechargez la page, puis demandez un nouveau mail de test.",
  sans_test: "Cette version de l'offre n'a pas été testée. Demandez d'abord un mail de test.",
  verrou: "L'envoi réel est verrouillé. Aucun mail n'est parti.",
  demo: "L'offre contient un produit de démonstration. Aucun mail n'est parti.",
  envoi_en_cours: "Un autre envoi est en cours. Attendez sa fin, ou arrêtez-le dans « Envois ».",
  occupe: "Un envoi est déjà en préparation. Regardez l'onglet « Envois ».",
  statut_change: "Cette offre a déjà été envoyée. Regardez l'onglet « Envois ».",
  aucun_magasin: "Aucun magasin ne correspond à ce choix.",
};

/** Bouton final et fenêtre de confirmation. Tout est revérifié par le serveur. */
function Envoyer({
  offre,
  textes,
  choix,
  enregistrer,
}: {
  offre: OffreGestion;
  textes: { objet: string; introduction: string };
  choix: Choix;
  enregistrer: () => Promise<boolean>;
}) {
  const routeur = useRouter();
  const { destinataires } = useDonnees();
  const [ouverte, setOuverte] = useState(false);
  const [verifie, setVerifie] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState("");
  const essai = destinataires?.essai ?? true;
  const vu = destinataires && resultat(destinataires, choix);
  const total = essai ? 1 : (vu?.total ?? 0);
  const teste = destinataires?.teste ?? null;
  const ouvrir = async () => {
    setErreur("");
    setVerifie(false);
    if (await enregistrer()) setOuverte(true);
  };
  const confirmer = async () => {
    if (!teste || envoi) return;
    setEnvoi(true);
    const reponse = await ecrire<{ idOffre: string }>("/api/gestion/envois", {
      action: "valider", idOffre: offre.id, empreinte: teste, mode: essai ? "Essai" : "Réel", choix, attendu: total, verifie: true,
    });
    if (reponse.ok) {
      noterEcriture({ offre: null, destinataires: null });
      await chargerEnvois();
      routeur.push(`/gestion/envois/${offre.id}` as "/gestion");
      return;
    }
    const { message, total: nouveau } = reponse as { message?: string; total?: number };
    setErreur(
      message ??
        (reponse.erreur === "total_change" ? `Le nombre de magasins a changé : ${nouveau} maintenant. Vérifiez, puis recommencez.` : null) ??
        ERREURS_ENVOI[reponse.erreur] ??
        "La réponse s'est perdue. Regardez l'onglet « Envois » avant de recommencer.",
    );
    noterEcriture();
    await chargerDestinataires();
    setEnvoi(false);
    setOuverte(false);
  };
  return (
    <>
      <Button disabled={!destinataires || total === 0} aria-describedby="aide-envoi" onClick={ouvrir} className={cn(grandBouton, "mt-4")}>
        {essai ? "Envoyer un essai par Brevo" : "Envoyer aux magasins"}
      </Button>
      <p id="aide-envoi" className="pt-2 type-small text-gris-600">
        {essai ? "Le vrai circuit d'envoi, vers la seule adresse de test." : "Vous confirmerez dans une fenêtre avant tout envoi."}
      </p>
      <p role="alert" className="pt-2 font-semibold text-erreur empty:hidden">
        {erreur}
      </p>
      {ouverte && vu && (
        <Fenetre
          large
          titre={essai ? "Envoyer un essai ?" : `Envoyer à ${pluriel(total, "magasin")} ?`}
          confirmer={envoi ? "Un instant…" : essai ? "Envoyer l'essai" : "Envoyer aux magasins"}
          annuler="Annuler"
          desactive={!verifie || !teste || envoi}
          onConfirmer={confirmer}
          onFermer={() => !envoi && setOuverte(false)}
        >
          <div className="grid gap-5 text-noir min-[480px]:grid-cols-[minmax(0,1fr)_170px]">
            <dl className="grid content-start gap-3">
              {[
                ["Objet", textes.objet],
                ["Produits", String(offre.produits.length)],
                ["Destinataires", essai ? "L'adresse de test, et elle seule" : pluriel(total, "magasin")],
                ["Durée", essai ? "Un seul mail" : `${pluriel(vu.jours, "jour")}, ${vu.periode}`],
                ["Premier départ", essai ? "Dans les minutes qui suivent" : `${jourLong(destinataires!.debut)} à 10\u00a0h`],
              ].map(([nom, valeur]) => (
                <div key={nom}>
                  <dt className="type-small text-gris-600">{nom}</dt>
                  <dd className="font-semibold break-words">{valeur}</dd>
                </div>
              ))}
            </dl>
            <Miniature offre={offre} textes={textes} />
          </div>
          <label className="mt-5 flex min-h-11 cursor-pointer items-center gap-3 text-noir">
            <input type="checkbox" checked={verifie} onChange={(e) => setVerifie(e.target.checked)} className="size-6 shrink-0 accent-noir" />
            <span>J&apos;ai vérifié les prix et reçu le mail de test</span>
          </label>
          {!teste && <p className="mt-2 font-semibold text-erreur">Aucun mail de test n&apos;a été envoyé pour cette version de l&apos;offre. Fermez cette fenêtre et demandez-en un.</p>}
        </Fenetre>
      )}
    </>
  );
}

const FICHE = (id: string) => `/api/gestion/fiche-technique/${id}`;

function Miniature({ offre, textes }: { offre: OffreGestion; textes: { objet: string; introduction: string } }) {
  const { html } = mailOffre({
    ...offre, ...textes, lien: "/gestion/apercu", logo: "/brand/bsa-company-mail.png",
    photo: ({ photo }) => (photo ? `/api/gestion/photo/${photo}` : null), fiche: FICHE,
  });
  return (
    <div aria-hidden="true" className="h-[230px] w-[170px] overflow-hidden rounded-[8px] border border-gris-300 bg-gris-100 max-[479px]:hidden">
      <iframe title="Miniature du mail" tabIndex={-1} inert srcDoc={html} sandbox="allow-same-origin" scrolling="no" className="pointer-events-none h-[511px] w-[378px] origin-top-left scale-[0.45]" />
    </div>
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
          <p className="type-small text-gris-600">La pièce jointe&nbsp;: bon de commande et fiches produits</p>
          <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
            <a href={pdf} target="_blank" rel="noopener" className={boutonSecondaire}>
              Voir en grand
            </a>
            <a href={`${pdf}?telecharger`} download={PDF_OFFRE} target="_blank" rel="noopener" className={boutonSecondaire}>
              Télécharger
            </a>
          </div>
        </>,
        <>
          <FichesRetirees offre={offre} />
          {/* Sur téléphone, un PDF ne se lit pas dans une page : il s'ouvre dans un onglet. */}
          <iframe src={`${pdf}#toolbar=0`} title="Aperçu du PDF" className={cadre} />
        </>,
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

/** Produits dont la fiche technique ferait dépasser le poids d'une pièce jointe. */
function FichesRetirees({ offre }: { offre: OffreGestion }) {
  const [retirees, setRetirees] = useState<string[]>([]);
  const concernee = offre.produits.some((produit) => produit.ficheTechnique);
  useEffect(() => {
    if (!concernee) return;
    let parti = false;
    void ecrire<{ retirees: string[] }>("/api/gestion/offre", { action: "fiches", idOffre: offre.id }).then((recu) => {
      if (!parti && recu.ok) setRetirees(recu.retirees);
    });
    return () => void (parti = true);
  }, [concernee, offre.id]);
  return (
    <div role="status" className="grid gap-2 empty:hidden">
      {retirees.map((nom, i) => (
        <p key={i} className="rounded-field border border-noir p-4 type-small font-semibold">
          Fiche technique trop lourde pour la pièce jointe&nbsp;: {nom}. Le lien reste dans le mail.
        </p>
      ))}
    </div>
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
        photo: (produit) => (produit.photo ? `/api/gestion/photo/${produit.photo}` : null),
        fiche: FICHE,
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
