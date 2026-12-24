// Résolveur MX simulé : aucun vrai DNS. `reponses` : domaine → liste de serveurs, code d'erreur, ou « muet » (jamais de
// réponse). Domaine inconnu : une messagerie quelconque.
export function creerMx(reponses = {}, appels = []) {
  return async (domaine) => {
    appels.push(domaine);
    const reponse = reponses[domaine] ?? ["mx.messagerie.example"];
    if (reponse === "muet") return new Promise(() => {});
    if (typeof reponse === "string") throw Object.assign(new Error(reponse), { code: reponse });
    return reponse.map((exchange, i) => ({ priority: 10 * (i + 1), exchange }));
  };
}

/**
 * Faux https://dns.google/resolve. `reponses` : domaine → corps JSON, statut HTTP, « panne » (connexion refusée), « delai », ou un
 * autre texte, rendu tel quel.
 * Domaine inconnu : 503, le recours est en panne.
 */
export function creerHttps(reponses = {}, appels = []) {
  return async (url) => {
    appels.push(url);
    const reponse = reponses[new URL(url).searchParams.get("name")] ?? 503;
    if (reponse === "panne") throw new TypeError("fetch failed");
    if (reponse === "delai") throw new DOMException("délai", "TimeoutError");
    return typeof reponse === "number" ? new Response("", { status: reponse }) : new Response(typeof reponse === "string" ? reponse : JSON.stringify(reponse));
  };
}
