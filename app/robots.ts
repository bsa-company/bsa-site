import type { MetadataRoute } from "next";
import { isIndexable, siteUrl } from "@/lib/site";

/**
 * Build de production (www.bsa-company.com) : tout est ouvert aux moteurs, sitemap cité.
 * Prévisualisations : rien n'est exploré. Le build de production servi sur bsa-site-rho.vercel.app reste ouvert à
 * l'exploration (pour que les moteurs y lisent le `X-Robots-Tag: noindex` posé par next.config.ts).
 */
export default function robots(): MetadataRoute.Robots {
  if (!isIndexable) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
