import { handleDemande } from "@/lib/demande/serveur";

/**
 * POST /api/demande (session 12, cahier des pages B7) : formulaire unique de la partie goodies et Entreprises
 * (devis, catalogue à vos couleurs, échantillons, rappel, objet sur mesure, dossier fournisseur, accès à l'espace
 * client, question). Logique : lib/demande/serveur.ts. Runtime Node.js, celui par défaut (avec Cache Components,
 * l'export `runtime` est interdit). Les devis Sourcing et One Shot restent sur /api/formulaires.
 */
export const maxDuration = 60;

export async function POST(request: Request) {
  const { status, body } = await handleDemande(request);
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}
