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
