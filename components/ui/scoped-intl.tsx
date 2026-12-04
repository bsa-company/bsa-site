import type { ReactNode } from "react";
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import { getMessages } from "next-intl/server";

/** Extrait les messages d'un chemin (`devis`, `configurateur.products`) en gardant leur imbrication. */
function pick(messages: AbstractIntlMessages, paths: string[]): AbstractIntlMessages {
  const result: AbstractIntlMessages = {};
  for (const path of paths) {
    const keys = path.split(".");
    let source: AbstractIntlMessages | string | undefined = messages;
    let target = result;
    keys.forEach((key, index) => {
      source = typeof source === "object" ? source[key] : undefined;
      if (source === undefined) return;
      if (index === keys.length - 1) target[key] = source;
      else target = (target[key] ??= {}) as AbstractIntlMessages;
    });
  }
  return result;
}

/**
 * Fournit à un composant client les seuls messages dont il a besoin (configurateur, devis Entreprises),
 * sans les ajouter au JavaScript de toutes les pages (le layout n'envoie que `CLIENT_NAMESPACES`).
 */
export async function ScopedIntl({ namespaces, children }: { namespaces: string[]; children: ReactNode }) {
  const messages = (await getMessages()) as unknown as AbstractIntlMessages;
  return <NextIntlClientProvider messages={pick(messages, namespaces)}>{children}</NextIntlClientProvider>;
}
