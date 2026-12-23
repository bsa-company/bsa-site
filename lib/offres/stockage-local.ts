import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { calculerTotaux, cartonsARecommander } from "./calcul";
import type { ResultatCommande, Stockage } from "./stockage";
import type { LigneCommande, Magasin, ProduitOffre } from "./types";

/**
 * Stockage en mémoire, pour le développement seulement (voir stockage.ts). Tout est fictif, tout est perdu à l'arrêt.
 * Il teste la logique de la page, pas Google Apps Script. `creerCommande` s'exécute d'un bloc (aucun `await`) : deux
 * commandes simultanées ne se mélangent pas, comme sous le verrou du script.
 *
 * Lien de démonstration : /offres?o=DEMOoffre00000000001&m=DEMOmagasin000000001
 * Offre fermée :          /offres?o=DEMOfermee0000000001&m=DEMOmagasin000000001
 */
const produit = (numero: number, valeurs: Omit<ProduitOffre, "id">): ProduitOffre => ({
  id: `DEMOproduit00000000${numero}`,
  ...valeurs,
});

const PRODUITS: ProduitOffre[] = [
  produit(1, {
    nom: "DEMO Biscuits nappés 200 g",
    description: "Biscuits croustillants nappés de chocolat.",
    caracteristiques: "Poids net : 200 g\nDDM : 9 mois",
    conditionnement: "Étui carton\nCarton prêt à poser en rayon",
    prixPiece: 85, piecesParCarton: 24, minimum: 4, tva: 55, paiement: "À 30 jours", prixConseille: 149,
    photo: "demo-epicerie-sucree", stock: 100,
  }),
  produit(2, {
    nom: "DEMO Lessive liquide 2 L",
    description: "Lessive liquide pour blanc et couleurs, efficace dès 30 °C.",
    caracteristiques: "Contenance : 2 L\nEnviron 40 lavages",
    conditionnement: "Bidon avec bouchon doseur",
    prixPiece: 325, piecesParCarton: 6, minimum: 8, tva: 200, paiement: "À 30 jours", prixConseille: 599,
    photo: "demo-entretien", stock: 90,
  }),
  produit(3, {
    nom: "DEMO Café moulu 250 g",
    description: "Café moulu pour cafetière filtre.",
    caracteristiques: "Poids net : 250 g\nDDM : 18 mois",
    conditionnement: "",
    prixPiece: 199, piecesParCarton: 20, minimum: 3, tva: 55, paiement: "À 45 jours", prixConseille: null,
    photo: "demo-cafe-the", stock: 5,
  }),
  produit(4, {
    nom: "DEMO Gel douche 750 ml",
    description: "Gel douche au format familial.",
    caracteristiques: "Contenance : 750 ml",
    conditionnement: "Flacon avec bouchon clapet",
    prixPiece: 115, piecesParCarton: 12, minimum: 6, tva: 200, paiement: "À la livraison", prixConseille: 249,
    photo: "demo-hygiene", stock: 140,
  }),
  produit(5, {
    nom: "DEMO Boisson pétillante aux fruits, lot de 6 bouteilles de 33 cl",
    description: "",
    caracteristiques: "Volume : 6 × 33 cl",
    conditionnement: "Lot sous film",
    prixPiece: 245, piecesParCarton: 4, minimum: 10, tva: 55, paiement: "À 30 jours", prixConseille: 250,
    photo: "demo-boissons", stock: -12,
  }),
  produit(6, {
    nom: "DEMO Crackers salés 100 g",
    description: "Crackers pour l'apéritif.",
    caracteristiques: "",
    conditionnement: "",
    prixPiece: 62, piecesParCarton: 30, minimum: 1, tva: 100, paiement: "À la commande", prixConseille: 119,
    photo: null, stock: 60,
  }),
];

const VIDE: Magasin = {
  enseigne: "", magasin: "", societe: "", siret: "", contact: "", telephone: "", email: "", adresse: "", codePostal: "", ville: "",
};
const MAGASINS = new Map<string, Magasin>([
  [
    "DEMOmagasin000000001",
    {
      enseigne: "DEMO Enseigne", magasin: "DEMO Magasin Exemple", societe: "Exemple Distribution SAS", siret: "00000000000000",
      contact: "Claude Exemple", telephone: "01 99 00 12 34", email: "achats@magasin.example", adresse: "12 rue de l'Exemple",
      codePostal: "01000", ville: "Exempleville",
    },
  ],
  ["DEMOmagasin000000002", { ...VIDE, magasin: "DEMO Magasin au nom volontairement très long pour vérifier l'en-tête" }],
]);
const OFFRES = new Map([
  ["DEMOoffre00000000001", "Ouverte" as const],
  ["DEMOfermee0000000001", "Fermée" as const],
]);

type Commande = { cle: string; idOffre: string; codeMagasin: string; numero: string; lignes: LigneCommande[] };
type Memoire = { stock: Map<string, number>; commandes: Commande[] };

/** Sur `globalThis` : la page et les routes sont des modules distincts en développement. */
const globale = globalThis as typeof globalThis & { __offresDemo?: Memoire };
const memoire = (): Memoire =>
  (globale.__offresDemo ??= { stock: new Map(PRODUITS.map((p) => [p.id, p.stock])), commandes: [] });

const produitsActuels = () => PRODUITS.map((p) => ({ ...p, stock: memoire().stock.get(p.id) ?? 0 }));

export const stockageLocal: Stockage = {
  async lireOffre(idOffre, codeMagasin) {
    const statut = OFFRES.get(idOffre);
    return {
      offre: statut
        ? { id: idOffre, titre: "DEMO Offres de la semaine", statut, produits: statut === "Ouverte" ? produitsActuels() : [] }
        : null,
      magasin: MAGASINS.get(codeMagasin) ?? null,
    };
  },

  async creerCommande({ idOffre, codeMagasin, cle, quantites, totalHt }): Promise<ResultatCommande> {
    const { stock, commandes } = memoire();
    const connue = commandes.find((commande) => commande.cle === cle);
    if (connue) {
      if (connue.idOffre !== idOffre || connue.codeMagasin !== codeMagasin) return { ok: false, erreur: "invalide" };
      return { ok: true, numero: connue.numero, lignes: connue.lignes };
    }
    const statut = OFFRES.get(idOffre);
    if (!statut) return { ok: false, erreur: "offre_inconnue" };
    if (statut === "Fermée") return { ok: false, erreur: "offre_fermee" };
    if (!MAGASINS.has(codeMagasin)) return { ok: false, erreur: "magasin_inconnu" };

    const produits = produitsActuels();
    const choisis = produits.filter((p) => quantites[p.id]);
    const lignes = choisis.map((p) => ({
      id: p.id, nom: p.nom, piecesParCarton: p.piecesParCarton, prixPiece: p.prixPiece, tva: p.tva, paiement: p.paiement,
      cartons: quantites[p.id], aRecommander: cartonsARecommander(quantites[p.id], p.stock),
    }));
    const permises = choisis.every((p) => quantites[p.id] >= p.minimum);
    if (lignes.length !== Object.keys(quantites).length || !permises || calculerTotaux(lignes).ht !== totalHt) {
      return { ok: false, erreur: "montants", produits };
    }
    const numero = `CMD-${new Date().getFullYear()}-${String(commandes.length + 1).padStart(4, "0")}`;
    commandes.push({ cle, idOffre, codeMagasin, numero, lignes });
    for (const p of choisis) stock.set(p.id, p.stock - quantites[p.id]);
    return { ok: true, numero, lignes };
  },

  async lirePhoto(idPhoto) {
    if (!PRODUITS.some((p) => p.photo === idPhoto)) return null;
    // Photos des rayons du site, à la place de vraies photos de produits.
    const fichier = path.join(/* turbopackIgnore: true */ process.cwd(), "public/images/rayons", `${idPhoto.slice(5)}.webp`);
    return { type: "image/webp", octets: Uint8Array.from(await readFile(fichier)) };
  },
};
