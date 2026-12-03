import type { MetadataRoute } from "next";
import { isIndexable, siteUrl } from "@/lib/site";

/**
 * Sur le vrai domaine (bsa-company.com) : tout est ouvert aux moteurs.
 * Sur l'URL de prévisualisation Vercel : rien n'est indexé.
 */
export default function robots(): MetadataRoute.Robots {
  if (!isIndexable) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  };
}
