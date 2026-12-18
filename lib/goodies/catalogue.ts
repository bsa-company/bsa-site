import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { SiteCatalogue, type SiteObject } from "@/lib/bsa/contract";
import { signedHeaders } from "@/lib/bsa/signature";
import { PLATFORM_ON } from "@/lib/goodies/config";

export type Catalogue = SiteCatalogue;
export type CatalogueObject = SiteObject;
export type CatalogueFamily = SiteCatalogue["families"][number];

const PATH = "/site/v1/catalogue";

/**
 * Lecture du catalogue de la plateforme (cahier des pages, D1.4), la même pour le français et l'anglais.
 * - `PLATFORM_ON` faux (phase 1) → null : pages en mode secours.
 * - GET signé `/site/v1/catalogue`, 8 s au plus, réponse validée par `SiteCatalogue`.
 * - Cache de données de Next (« use cache », étiquette `catalogue`, une heure) : l'horodatage de la signature ne fait
 *   pas partie de la clé. /api/revalidate (appel signé de la plateforme) invalide l'étiquette.
 * - Échec pendant le build → null (pages en mode secours) ; après le build → erreur levée : Next garde la dernière
 *   version générée et réessaie à la revalidation suivante (jamais de retour au mode secours après un affichage).
 */
export async function getCatalogue(): Promise<Catalogue | null> {
  if (!PLATFORM_ON) return null;
  try {
    return await fetchCatalogue();
  } catch (error) {
    if (process.env.NEXT_PHASE === "phase-production-build") {
      console.error("[catalogue] indisponible pendant le build : pages en mode secours.", (error as Error)?.message);
      return null;
    }
    throw error;
  }
}

async function fetchCatalogue(): Promise<Catalogue> {
  "use cache";
  cacheTag("catalogue");
  cacheLife({ stale: 300, revalidate: 3600, expire: 30 * 24 * 3600 });
  const response = await fetch(`${process.env.BSA_API_URL}${PATH}`, {
    method: "GET",
    headers: signedHeaders(process.env.BSA_SITE_SECRET!, "GET", PATH, ""),
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (response.status !== 200) throw new Error(`catalogue : réponse ${response.status}`);
  const json = (await response.json()) as { ok?: boolean; data?: unknown };
  const parsed = SiteCatalogue.safeParse(json?.data);
  if (!json?.ok || !parsed.success) throw new Error("catalogue : réponse non conforme au contrat");
  return parsed.data;
}

/** Objets affichables dans les listes : avec photo, dans l'ordre reçu. */
export function listedObjects(catalogue: Catalogue, family?: string): CatalogueObject[] {
  return catalogue.objects.filter((object) => object.photo && (!family || object.family === family));
}

/** Familles affichées : celles qui ont au moins un objet (count > 0), dans l'ordre reçu. */
export function listedFamilies(catalogue: Catalogue): CatalogueFamily[] {
  return catalogue.families.filter((family) => family.count > 0);
}

export function familyBySlug(catalogue: Catalogue, slug: string): CatalogueFamily | undefined {
  return catalogue.families.find((family) => family.slug === slug);
}

export function objectBySlug(catalogue: Catalogue, slug: string): CatalogueObject | undefined {
  return catalogue.objects.find((object) => object.slug === slug);
}

/** Au moins un objet publié a un prix « à partir de » (première phrase des pages catalogue et famille). */
export function hasPrices(objects: CatalogueObject[]): boolean {
  return objects.some((object) => object.priceFrom !== null);
}
