"use client";

import { useEffect, useRef, useState } from "react";
import { calculerTotaux, normaliserQuantite } from "@/lib/offres/calcul";
import { envoyerCommande } from "@/lib/offres/envoi";
import { siretLisible } from "@/lib/offres/format";
import type { Coordonnees } from "@/lib/offres/schema";
import { nouvelleCle, useSession } from "@/lib/offres/session";
import type { Magasin, ProduitOffre, TypeCommande } from "@/lib/offres/types";
import { OffreTerminee, PageReservee } from "./cadre";
import { EcranCommande, type EtatEnvoi } from "./ecran-commande";
import { EcranMerci } from "./ecran-merci";
import { EcranOffres } from "./ecran-offres";

type Ecran = "offres" | "commande";
/** Marque les entrées de l'historique : le bouton Retour passe d'un écran à l'autre sans recharger. */
const etatHistorique = (ecran: Ecran | "merci") => ({ ...window.history.state, bsaEcran: ecran });

const AVIS_MONTANTS = "Les montants ont été mis à jour, vérifiez avant de commander.";

/** Les 3 écrans du magasin. Les saisies vivent ici : changer d'écran ne perd rien. */
export function Boutique({
  idOffre,
  codeMagasin,
  produitsRecus,
  magasin,
}: {
  idOffre: string;
  codeMagasin: string;
  produitsRecus: ProduitOffre[];
  magasin: Magasin;
}) {
  const { session, modifier, actuelle } = useSession(idOffre, codeMagasin);
  const [produits, setProduits] = useState(produitsRecus);
  const [ecranVoulu, setEcranVoulu] = useState<Ecran>("offres");
  const [coordonnees, setCoordonnees] = useState<Coordonnees>({
    magasin: magasin.magasin,
    societe: magasin.societe,
    siret: siretLisible(magasin.siret),
    contact: magasin.contact,
    telephone: magasin.telephone,
    email: magasin.email,
    adresse: magasin.adresse,
    codePostal: magasin.codePostal,
    ville: magasin.ville,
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

  const commander = async (valeurs: Coordonnees, piege: string, type: TypeCommande) => {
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
      // Un premier envoi coupé avait pu aboutir avec d'autres quantités, ou par l'autre bouton : on le dit.
      const differente =
        reponse.commande.type !== type || recues.length !== envoyees.length || envoyees.some((l) => recues.find((r) => r.id === l.id)?.cartons !== l.cartons);
      window.history.replaceState(etatHistorique("merci"), "");
      setEcranVoulu("offres");
      modifier({ quantites: {}, cle: null, merci: { ...reponse.commande, differente } });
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

