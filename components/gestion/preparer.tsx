"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { controlClass, labelClass } from "@/components/ui/form-styles";
import { conteneur, lien, titre } from "@/components/offres/cadre";
import { PDF_OFFRE, pluriel } from "@/lib/offres/format";
import { introductionProposee, mailOffre, objetPropose } from "@/lib/offres/mails/offre";
import { LIMITES } from "@/lib/offres/schema-gestion";
import type { OffreGestion } from "@/lib/offres/types";
import { cn } from "@/lib/utils";
import { ecrire } from "./client";
import { Lien } from "./lien";

const LARGEURS = { telephone: 375, ordinateur: 660 };
const sousTitre = "text-[1.375rem] font-bold leading-7";
const grandBouton = "h-[52px] w-full sm:w-auto md:h-[52px]";

export function Preparer({ offre }: { offre: OffreGestion }) {
  const proposes = { objet: objetPropose(offre.produits), introduction: introductionProposee(offre.produits) };
  const [textes, setTextes] = useState({ objet: offre.objet || proposes.objet, introduction: offre.introduction || proposes.introduction });
  const enregistres = useRef(textes);
  const [etatTextes, setEtatTextes] = useState<"" | "enregistre" | "echec">("");
  const [test, setTest] = useState<"repos" | "envoi" | "envoye" | "echec">("repos");
  const [largeur, setLargeur] = useState<keyof typeof LARGEURS>("telephone");

  /** Un texte laissé tel que proposé n'est pas gardé : il suivra la sélection. */
  const enregistrer = async (): Promise<boolean> => {
    const { objet, introduction } = enregistres.current;
    if (textes.objet === objet && textes.introduction === introduction) return true;
    const reponse = await ecrire("/api/gestion/offre", {
      action: "textes",
      idOffre: offre.id,
      objet: textes.objet.trim() === proposes.objet ? "" : textes.objet.trim(),
      introduction: textes.introduction.trim() === proposes.introduction ? "" : textes.introduction.trim(),
    });
    if (reponse.ok) enregistres.current = textes;
    setEtatTextes(reponse.ok ? "enregistre" : "echec");
    return reponse.ok;
  };
  const envoyerTest = async () => {
    if (test === "envoi") return;
    setTest("envoi");
    const ok = (await enregistrer()) && (await ecrire("/api/gestion/offre", { action: "test", idOffre: offre.id })).ok;
    setTest(ok ? "envoye" : "echec");
  };

  const pdf = `/api/offres/pdf/${offre.id}/${PDF_OFFRE}`;
  return (
    <main className={cn(conteneur, "pb-16 pt-6 md:pt-10")}>
      <div className="max-w-[760px]">
        <Lien href="/gestion" className={cn("inline-flex min-h-11 items-center type-small font-semibold", lien)}>
          Changer la sélection
        </Lien>
        <h1 className={cn(titre, "mt-1")}>Préparer l&apos;envoi</h1>
        <p className="mt-2 text-gris-600">
          {pluriel(offre.produits.length, "produit")} dans l&apos;offre. Rien ne part avant votre accord.
        </p>

        <section aria-labelledby="titre-mail" className="mt-8 border-t border-noir pt-6">
          <h2 id="titre-mail" className={sousTitre}>
            1. Le mail
          </h2>
          <label htmlFor="objet" className={cn(labelClass, "mt-4")}>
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
          <fieldset className="mt-3">
            <legend className={labelClass}>Aperçu du mail</legend>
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
          </fieldset>
          <ApercuMail offre={offre} textes={textes} largeur={LARGEURS[largeur]} />
        </section>

        <section aria-labelledby="titre-piece" className="mt-10 border-t border-noir pt-6">
          <h2 id="titre-piece" className={sousTitre}>
            2. La pièce jointe
          </h2>
          <p className="mt-2 text-gris-600">
            {PDF_OFFRE}, {pluriel(offre.produits.length, "page")}
          </p>
          {/* Sur téléphone, un PDF ne se lit pas dans une page : il s'ouvre dans un onglet. */}
          <iframe src={`${pdf}#toolbar=0`} title="Aperçu du PDF" loading="lazy" className="mt-4 h-[640px] w-full rounded-field border border-gris-200 bg-gris-100 max-md:hidden" />
          <div className="mt-4 flex flex-col gap-3 sm:flex-row">
            <a href={pdf} target="_blank" rel="noopener" className={cn(buttonVariants({ variant: "secondaire" }), grandBouton)}>
              Voir le PDF
            </a>
            <a href={`${pdf}?telecharger`} download={PDF_OFFRE} target="_blank" rel="noopener" className={cn(buttonVariants({ variant: "secondaire" }), grandBouton)}>
              Télécharger
            </a>
          </div>
        </section>

        <section aria-labelledby="titre-page" className="mt-10 border-t border-noir pt-6">
          <h2 id="titre-page" className={sousTitre}>
            3. La page de commande
          </h2>
          <p className="mt-2 text-gris-600">Aperçu en lecture seule : aucune commande possible.</p>
          <a href="/gestion/apercu" target="_blank" rel="noopener" className={cn(buttonVariants({ variant: "secondaire" }), grandBouton, "mt-4")}>
            Voir la page de commande
          </a>
        </section>

        <section aria-label="Envoi" className="mt-10 border-t border-noir pt-6">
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
    </main>
  );
}

/** Le vrai mail, dans un cadre isolé sans script, réduit pour tenir dans l'écran. */
function ApercuMail({ offre, textes, largeur }: { offre: OffreGestion; textes: { objet: string; introduction: string }; largeur: number }) {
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
    const observateur = new ResizeObserver(([entree]) => setPlace(entree.contentRect.width));
    if (boite.current) observateur.observe(boite.current);
    return () => observateur.disconnect();
  }, []);
  const mesurer = () => {
    const page = cadre.current?.contentDocument?.body.firstElementChild;
    if (page) setHauteur(Math.ceil(page.getBoundingClientRect().height));
  };
  useEffect(() => {
    // Après un changement de largeur, ou d'une photo chargée plus tard.
    const minuteurs = [50, 600, 2000].map((delai) => window.setTimeout(mesurer, delai));
    return () => minuteurs.forEach((minuteur) => window.clearTimeout(minuteur));
  }, [largeur, html]);
  const echelle = Math.min(1, place / largeur);
  return (
    <div className="mt-4 rounded-field border border-gris-300">
      <p className="border-b border-gris-300 px-4 py-3 type-small break-words">
        <span className="text-gris-600">Objet&nbsp;: </span>
        <strong className="font-semibold">{objet}</strong>
      </p>
      <div ref={boite} className="overflow-hidden rounded-b-field bg-gris-100">
        <div className="mx-auto overflow-hidden" style={{ width: largeur * echelle, height: hauteur * echelle }}>
          <iframe
            ref={cadre}
            title="Aperçu du mail"
            srcDoc={html}
            onLoad={mesurer}
            sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            style={{ width: largeur, height: hauteur, transform: `scale(${echelle})`, transformOrigin: "0 0" }}
          />
        </div>
      </div>
    </div>
  );
}
