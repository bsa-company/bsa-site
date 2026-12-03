import * as rootParams from "next/root-params";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

export default getRequestConfig(async ({ locale }) => {
  // La langue vient du segment racine `[locale]` (next/root-params),
  // sauf si l'appelant la passe explicitement (sitemap, métadonnées…).
  if (!locale) {
    const value = await rootParams.locale();
    if (hasLocale(routing.locales, value)) {
      locale = value;
    } else {
      notFound();
    }
  }

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
