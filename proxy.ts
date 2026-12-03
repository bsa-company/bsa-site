import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Toutes les pages, sauf les routes internes et les fichiers (favicon, sitemap.xml…).
  matcher: "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
};
