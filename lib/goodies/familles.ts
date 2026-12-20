import { signedHeaders } from "@/lib/bsa/signature";

/**
 * Familles et objets du catalogue, pour proxy.ts (phase 2) : une fiche demandée avec une autre famille que la sienne
 * reçoit une vraie redirection 308 vers son adresse canonique (cahier des pages, D3), et une famille ou un objet inconnu
 * une vraie 404. Avec Cache Components, la page enverrait sa coquille (200) avant `permanentRedirect` ou `notFound()` :
 * la redirection ne se ferait que dans le navigateur, et la première visite d'une adresse inconnue répondrait 200.
 * Table gardée 10 minutes en mémoire de l'instance ; plateforme injoignable : rien (la page fait la redirection).
 */
const PATH = "/site/v1/catalogue";
const TTL_MS = 10 * 60 * 1000;
type Table = { at: number; objects: Map<string, string>; families: Set<string> };
let table: Table | null = null;
let loading: Promise<Table | null> | null = null;

async function load(): Promise<Table | null> {
  try {
    const response = await fetch(`${process.env.BSA_API_URL}${PATH}`, {
      headers: signedHeaders(process.env.BSA_SITE_SECRET!, "GET", PATH, ""),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (response.status !== 200) return null;
    const json = (await response.json()) as {
      ok?: boolean;
      data?: { objects?: { slug?: unknown; family?: unknown }[]; families?: { slug?: unknown; count?: unknown }[] };
    };
    if (!json?.ok || !Array.isArray(json.data?.objects)) return null;
    const objects = new Map<string, string>();
    for (const object of json.data.objects) {
      if (typeof object.slug === "string" && typeof object.family === "string") objects.set(object.slug, object.family);
    }
    const families = new Set<string>();
    for (const family of json.data.families ?? []) {
      if (typeof family.slug === "string" && typeof family.count === "number" && family.count > 0) families.add(family.slug);
    }
    table = { at: Date.now(), objects, families };
    return table;
  } catch {
    return null;
  } finally {
    loading = null;
  }
}

/** Table des familles et des objets publiés, ou null si la plateforme est injoignable (le proxy laisse alors passer). */
export async function catalogueTable(): Promise<Pick<Table, "objects" | "families"> | null> {
  if (!process.env.BSA_API_URL || !process.env.BSA_SITE_SECRET) return null;
  if (!table || Date.now() - table.at > TTL_MS) {
    loading ??= load();
    await loading;
  }
  return table;
}
