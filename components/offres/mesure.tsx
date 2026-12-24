"use client";

import { Analytics } from "@vercel/analytics/next";

/** Mesure d'audience sans cookie, comme sur le reste du site, mais sans les paramètres `o` et `m` de l'adresse. */
export function Mesure() {
  return <Analytics beforeSend={(evenement) => ({ ...evenement, url: evenement.url.split(/[?#]/)[0] })} />;
}
