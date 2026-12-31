"use client";

import { useEffect, useRef, useState } from "react";
import { calculerTotaux, normaliserQuantite, type ModePropose } from "@/lib/offres/calcul";
import { envoyerCommande } from "@/lib/offres/envoi";
import { siretLisible } from "@/lib/offres/format";
import type { Coordonnees } from "@/lib/offres/schema";
import { nouvelleCle, useSession } from "@/lib/offres/session";
import type { Magasin, Offre, ProduitOffre, TypeCommande } from "@/lib/offres/types";
import { OffreTerminee, PageReservee } from "./cadre";
import { EcranCommande, type EtatEnvoi } from "./ecran-commande";
import { EcranMerci } from "./ecran-merci";
import { EcranOffres } from "./ecran-offres";

type Ecran = "offres" | "commande";
/** Marque les entrées de l'historique : le bouton Retour passe d'un écran à l'autre sans recharger. */
const etatHistorique = (ecran: Ecran | "merci") => ({ ...window.history.state, bsaEcran: ecran });

const AVIS_MONTANTS = "Les montants ont été mis à jour, vérifiez avant de commander.";

/** Coordonnées déjà connues, telles qu'affichées dans le formulaire. */
const connues = ({ siret, magasin, societe, contact, portable, telephone, email, adresse, codePostal, ville }: Magasin) => ({
  magasin, societe, siret: siretLisible(siret), contact, portable, telephone, email, adresse, codePostal, ville,
});
const DEMANDE_MS = 40_000;

/** Les 3 écrans du magasin. Les saisies vivent ici : changer d'écran ne perd rien. */
export function Boutique({
  idOffre,
  codeMagasin,
  produitsRecus,
  magasin,
  perime,
}: {
  idOffre: string;
  codeMagasin: string;
  produitsRecus: ProduitOffre[];
  magasin: Magasin;
  /** Affiché depuis le cache : la version à jour arrive dans quelques secondes. */
  perime: boolean;
}) {
  const { session, modifier, actuelle } = useSession(idOffre, codeMagasin);
  const [produits, setProduits] = useState(produitsRecus);
  const [ecranVoulu, setEcranVoulu] = useState<Ecran>("offres");
  const [coordonnees, setCoordonnees] = useState<Coordonnees>({
    ...connues(magasin),
    facturationDifferente: false,
    facturationAdresse: "",
    facturationCodePostal: "",
    facturationVille: "",
    observations: "",
  });
  const [etat, setEtat] = useState<EtatEnvoi>("repos");
  const [avis, setAvis] = useState("");
  const [fin, setFin] = useState<"terminee" | "reservee" | null>(null);
  const arrivee = useRef(0);
  const enCours = useRef(false);
  const racine = useRef<HTMLElement>(null);

  const lignes = produits
    .map((produit) => ({ ...produit, cartons: normaliserQuantite(session.quantites[produit.id] ?? 0, produit.minimum) }))
    .filter((ligne) => ligne.cartons > 0);
  const totaux = calculerTotaux(lignes);
  const ecran = session.merci ? "merci" : ecranVoulu === "commande" && lignes.length > 0 ? "commande" : "offres";

  useEffect(() => {
    arrivee.current = Date.now();
    // Page rechargée pendant la vérification : on repart des quantités, gardées.
    if (window.history.state?.bsaEcran === "commande") window.history.replaceState(etatHistorique("offres"), "");
  }, []);

  useEffect(() => {
    const auRetour = (evenement: PopStateEvent) => {
      const cible = evenement.state?.bsaEcran;
      if (cible !== "merci" && actuelle().merci) modifier({ merci: null });
      setEcranVoulu(cible === "commande" ? "commande" : "offres");
    };
    window.addEventListener("popstate", auRetour);
    return () => window.removeEventListener("popstate", auRetour);
  });

  // Offre et magasin à jour : peu après l'ouverture si la page venait du cache, puis de temps en temps. Rien pendant un envoi.
  const recu = useRef({ produits: JSON.stringify(produitsRecus), connues: connues(magasin) });
  const relire = useRef(async () => false);
  useEffect(() => {
    relire.current = async () => {
      if (document.visibilityState !== "visible" || enCours.current || actuelle().merci) return false;
      const corps: { ok: boolean; offre: Offre; magasin: Magasin; perime: boolean } | null = await fetch(
        `/api/offres/offre?o=${idOffre}&m=${codeMagasin}`,
        { signal: AbortSignal.timeout(30_000) },
      ).then((reponse) => (reponse.status === 502 ? null : reponse.json()), () => null);
      if (!corps || enCours.current || actuelle().merci) return false;
      if (!corps.ok) setFin("reservee");
      else if (corps.offre.statut === "Fermée") setFin("terminee");
      else {
        const nouveaux = JSON.stringify(corps.offre.produits);
        if (nouveaux !== recu.current.produits && corps.offre.produits.length) {
          setProduits(corps.offre.produits);
          if (Object.keys(actuelle().quantites).length) setAvis(AVIS_MONTANTS);
        }
        // Un champ modifié par le magasin n'est jamais touché.
        const [avant, apres] = [recu.current.connues, connues(corps.magasin)];
        setCoordonnees((c) => ({
          ...c,
          ...Object.fromEntries((Object.keys(apres) as (keyof typeof apres)[]).filter((k) => c[k] === avant[k]).map((k) => [k, apres[k]])),
        }));
        recu.current = { produits: nouveaux, connues: apres };
      }
      return corps.perime ?? false;
    };
  });
  useEffect(() => {
    let minuteur = 0;
    const dans = (ms: number, essais: number) => {
      minuteur = window.setTimeout(async () => {
        const encore = (await relire.current()) && essais > 0;
        dans(encore ? 3000 : DEMANDE_MS, encore ? essais - 1 : 3);
      }, ms);
    };
    dans(perime ? 3000 : DEMANDE_MS, 3);
    return () => window.clearTimeout(minuteur);
  }, [perime]);

  // Nouvel écran : haut de page, et le titre reçoit le focus (clavier, lecteurs d'écran).
  const ecranPrecedent = useRef(ecran);
  useEffect(() => {
    if (ecranPrecedent.current === ecran) return;
    ecranPrecedent.current = ecran;
    window.scrollTo(0, 0);
    racine.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true });
  }, [ecran, fin]);

  const changerQuantite = (id: string, cartons: number) => {
    const quantites = { ...actuelle().quantites, [id]: cartons };
    if (cartons === 0) delete quantites[id];
    setAvis("");
    modifier({ quantites });
  };

  const continuer = () => {
    modifier({ cle: actuelle().cle ?? nouvelleCle() });
    window.history.pushState(etatHistorique("commande"), "");
    setEtat("repos");
    setEcranVoulu("commande");
  };

  const commander = async (valeurs: Coordonnees, paiement: ModePropose, piege: string, type: TypeCommande) => {
    if (enCours.current) return;
    enCours.current = true;
    setEtat("envoi");
    setAvis("");
    const cle = actuelle().cle ?? nouvelleCle();
    modifier({ cle });
    const envoyees = lignes;
    const reponse = await envoyerCommande(
      {
        idOffre,
        codeMagasin,
        cle,
        type,
        paiement,
        quantites: Object.fromEntries(envoyees.map((ligne) => [ligne.id, ligne.cartons])),
        totalHt: totaux.ht,
        coordonnees: valeurs,
      },
      arrivee.current,
      piege,
    );
    enCours.current = false;
    setEtat("repos");
    if (reponse.ok) {
      const recues = reponse.commande.lignes;
      // Un premier envoi coupé avait pu aboutir avec d'autres quantités, un autre paiement ou par l'autre bouton : on le dit.
      const differente =
        reponse.commande.type !== type ||
        recues.length !== envoyees.length ||
        recues.some((r) => r.paiement !== paiement) ||
        envoyees.some((l) => recues.find((r) => r.id === l.id)?.cartons !== l.cartons);
      window.history.replaceState(etatHistorique("merci"), "");
      setEcranVoulu("offres");
      modifier({ quantites: {}, cle: null, paiement: null, merci: { ...reponse.commande, differente } });
    } else if (reponse.raison === "montants") {
      setProduits(reponse.produits);
      setAvis(AVIS_MONTANTS);
    } else if (reponse.raison === "offre_fermee" || reponse.raison === "offre_inconnue") {
      setFin("terminee");
    } else if (reponse.raison === "magasin_inconnu") {
      setFin("reservee");
    } else {
      setEtat("echec");
    }
  };

  if (fin) return fin === "terminee" ? <OffreTerminee /> : <PageReservee />;
  return (
    <main ref={racine} className="contents">
      {ecran === "merci" && session.merci ? (
        <EcranMerci commande={session.merci} onRetour={() => modifier({ merci: null })} />
      ) : ecran === "commande" ? (
        <EcranCommande
          lignes={lignes}
          totaux={totaux}
          coordonnees={coordonnees}
          onCoordonnees={setCoordonnees}
          paiement={session.paiement}
          onPaiement={(paiement) => modifier({ paiement })}
          etat={etat}
          avis={avis}
          onCommander={commander}
          onModifier={() => window.history.back()}
        />
      ) : (
        <EcranOffres
          produits={produits}
          cartonsDe={(id) => lignes.find((ligne) => ligne.id === id)?.cartons ?? 0}
          onQuantite={changerQuantite}
          totaux={totaux}
          avis={avis}
          onContinuer={continuer}
        />
      )}
    </main>
  );
}

