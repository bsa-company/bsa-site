// Faux Brevo en mémoire, d'après la documentation officielle (developers.brevo.com, 23 décembre 2026). Aucun réseau.
// Il JUGE chaque demande : toute écriture sur un objet que l'outil n'a pas créé, tout champ de contact autre que
// CODE_OFFRES, toute suppression et tout import finissent dans `violations`. Un test réussi les laisse vides.
const PREFIXE = "[Outil offres]";
/** Ceux du vrai compte : ni VILLE, ni CODE_POSTAL. */
export const NORMAUX = ["ENSEIGNE", "MAGASIN", "COMPANY", "JOUR_ENVOI", "LOT", "STATUT", "NOM", "PRENOM"];
/** Valeurs de JOUR_ENVOI : seuls J01 à J08 sont partis en décembre. */
export const JOURS_ENVOI = ["J01", "J08", "J09", "J13", "ATTENTE", ""];
export const LISTE_MAGASINS = 7;

const ENSEIGNES = ["DEMO Marché", "DEMO Halles", "DEMO Proxi", "DEMO Franprix", "DEMO Leclerc", "DEMO Super U", "DEMO Primeur", "DEMO Épicerie", "DEMO Cave", "DEMO Bio"];
/** Contacts fictifs (domaine réservé .example). */
export function contactsFictifs(nombre, { enseignes = ENSEIGNES, plus = () => ({}) } = {}) {
  return Array.from({ length: nombre }, (_, i) => {
    const { attributs = {}, ...reste } = plus(i);
    return {
      email: `magasin${i + 1}@demo-magasins.example`,
      attributs: { ENSEIGNE: enseignes[i % enseignes.length], MAGASIN: `DEMO Magasin ${i + 1}`, COMPANY: `DEMO Société ${i + 1}`, ...attributs },
      ...reste,
    };
  });
}

export function creerBrevo({ contacts = [], demonstration = false, test = "essai@demo-magasins.example", credits = 100_000, attributs = NORMAUX } = {}) {
  const etat = {
    contacts: new Map(), listes: new Map(), dossiers: new Map(), campagnes: new Map(), attributs: new Set(attributs), credits,
    /** Mails réellement partis : [adresse, nom de la campagne, code]. */
    recus: [], violations: [], appels: [],
    /** Rend une réponse à la place de Brevo, ou « avant » / « apres » (connexion coupée avant ou après l'effet). */
    intercepter: null,
    /** Résultats d'une campagne partie ; null : statistiques absentes. */
    resultats: (n) => ({ sent: n, delivered: n, hardBounces: 0, softBounces: 0, complaints: 0, unsubscriptions: 0, uniqueClicks: Math.floor(n / 10), clickers: 0, deferred: 0 }),
  };
  let numero = 100;
  const id = () => ++numero;
  etat.listes.set(LISTE_MAGASINS, { id: LISTE_MAGASINS, name: "Magasins - base complete", folderId: 1, membres: new Set() });
  etat.dossiers.set(1, { id: 1, name: "Balle toupie" });

  const ajouterContact = ({ email, attributs: a = {}, bloque = false, magasins = true }) => {
    const contact = { id: id(), email, emailBlacklisted: bloque, attributes: { ...a } };
    etat.contacts.set(contact.id, contact);
    if (magasins) etat.listes.get(LISTE_MAGASINS).membres.add(contact.id);
    return contact;
  };
  contacts.forEach(ajouterContact);
  // Leclerc : une moitié d'accueils, une moitié de noms, sur des domaines inventés.
  const leclerc = (i) => (i % 10 === 4 ? { email: `${i % 20 === 4 ? "accueil" : "prenom.nom"}@demo-ville${i + 1}.leclerc` } : {});
  if (demonstration) contactsFictifs(1200, { plus: (i) => ({ ...leclerc(i), bloque: i % 40 === 0, attributs: i % 9 === 0 ? { JOUR_ENVOI: JOURS_ENVOI[(i / 9) % JOURS_ENVOI.length] } : i % 50 === 1 ? { STATUT: "Annuaire" } : {} }) }).forEach(ajouterContact);
  if (demonstration || test) ajouterContact({ email: test, attributs: { ENSEIGNE: "DEMO Essai", MAGASIN: "DEMO Essai" }, magasins: false });
  /** Campagne du client, que l'outil ne doit jamais toucher. */
  const autreCampagne = ({ name = "Balle toupie", status = "queued", scheduledAt = null, lists = [LISTE_MAGASINS], stats = null, sentDate = null, segments = [] }) => {
    const c = { id: id(), name, status, scheduledAt, sentDate, subject: "Autre", recipients: { lists, segments, exclusionLists: [] }, htmlContent: "<p>Autre</p>", createdAt: new Date().toISOString(), etrangere: true, statsFixes: stats };
    etat.campagnes.set(c.id, c);
    return c;
  };

  const violer = (texte) => etat.violations.push(texte);
  const nomAccepte = (nom) => String(nom ?? "").startsWith(PREFIXE);
  /** Fait partir ce dont l'heure est passée. */
  function avancer() {
    for (const c of etat.campagnes.values()) {
      if (c.etrangere || c.status !== "queued" || Date.parse(c.scheduledAt) > Date.now()) continue;
      const membres = c.recipients.lists.flatMap((l) => [...etat.listes.get(l).membres]).map((m) => etat.contacts.get(m)).filter((m) => m && !m.emailBlacklisted);
      for (const m of membres) etat.recus.push([m.email, c.name, m.attributes.CODE_OFFRES ?? ""]);
      Object.assign(c, { status: "sent", sentDate: c.scheduledAt, partis: membres.length });
      etat.credits -= membres.length;
    }
  }
  const vueContact = (c) => ({ id: c.id, email: c.email, emailBlacklisted: c.emailBlacklisted, smsBlacklisted: false, listIds: [...etat.listes.values()].filter((l) => l.membres.has(c.id)).map((l) => l.id), attributes: { ...c.attributes } });
  const vueCampagne = (c, { html, stats }) => {
    const { statsFixes, partis = 0, htmlContent, attachmentUrl, ...reste } = c;
    delete reste.etrangere;
    const globalStats = statsFixes ?? (c.status === "sent" ? etat.resultats(partis, c) : etat.resultats(0, c));
    return { ...reste, ...(attachmentUrl && { attachmentFile: attachmentUrl }), ...(html && { htmlContent }), ...(stats && { statistics: { globalStats } }) };
  };
  const vueListe = (l) => ({ id: l.id, name: l.name, folderId: l.folderId, uniqueSubscribers: l.membres.size, totalSubscribers: l.membres.size, totalBlacklisted: 0 });
  const page = (tous, q, defaut, max) => {
    const limite = Number(q.get("limit") ?? defaut);
    if (limite > max) throw Object.assign(new Error("limit"), { refus: "Limit exceeds max value" });
    const debut = Number(q.get("offset") ?? 0);
    return (q.get("sort") === "desc" ? [...tous].reverse() : tous).slice(debut, debut + limite);
  };
  const ok = (corps, statut = 200) => ({ statut, corps });
  const refus = (message, statut = 400, code = "invalid_parameter") => ({ statut, corps: { code, message } });
  const absent = () => refus("Not found", 404, "document_not_found");

  function modifierContact(contact, corps) {
    const { attributes = {}, ...reste } = corps;
    delete reste.id;
    if (Object.keys(reste).length || Object.keys(attributes).some((a) => a !== "CODE_OFFRES")) violer(`contact : ${Object.keys({ ...reste, ...attributes })}`);
    if (contact.attributes.CODE_OFFRES && contact.attributes.CODE_OFFRES !== attributes.CODE_OFFRES) violer("code déjà attribué changé");
    if (!etat.attributs.has("CODE_OFFRES")) return refus("attribute");
    Object.assign(contact.attributes, attributes);
    return null;
  }

  function traiter(methode, url, corps) {
    const chemin = url.pathname;
    const q = url.searchParams;
    let m;
    const est = (verbe, motif) => methode === verbe && (m = chemin.match(motif));
    if (methode === "DELETE" || /import/.test(chemin)) return violer(`${methode} ${chemin}`), refus("interdit");

    if (est("GET", /^\/account$/)) return ok({ email: "compte@bsa.example", plan: [{ type: "subscription", credits: etat.credits, creditsType: "sendLimit" }, { type: "sms", credits: 3, creditsType: "sendLimit" }] });
    if (est("GET", /^\/contacts\/attributes$/)) return ok({ attributes: [...[...etat.attributs].map((name) => ({ name, category: "normal", type: "text" })), { name: "BLACKLIST", category: "global", calculatedValue: "x" }] });
    if (est("POST", /^\/contacts\/attributes\/normal\/(\w+)$/)) {
      if (m[1] !== "CODE_OFFRES") violer(`attribut ${m[1]}`);
      if (etat.attributs.has(m[1])) return refus("Attribute name must be unique");
      etat.attributs.add(m[1]);
      return ok(null, 201);
    }
    if (est("GET", /^\/contacts\/lists\/(\d+)\/contacts$/)) {
      const liste = etat.listes.get(Number(m[1]));
      if (!liste) return absent();
      return ok({ contacts: page([...liste.membres], q, 50, 500).map((i) => vueContact(etat.contacts.get(i))), count: liste.membres.size });
    }
    if (est("POST", /^\/contacts\/batch$/)) {
      if (!corps.contacts.every((c) => etat.contacts.has(c.id))) return refus("Contact not found");
      for (const c of corps.contacts) {
        const erreur = modifierContact(etat.contacts.get(c.id), c);
        if (erreur) return erreur;
      }
      return ok(null, 204);
    }
    if (est("POST", /^\/contacts\/lists$/)) {
      if (!nomAccepte(corps.name)) violer(`liste ${corps.name}`);
      const liste = { id: id(), name: corps.name, folderId: corps.folderId, membres: new Set(), outil: true };
      etat.listes.set(liste.id, liste);
      return ok({ id: liste.id }, 201);
    }
    if (est("GET", /^\/contacts\/folders$/)) return ok({ folders: page([...etat.dossiers.values()], q, 10, 50), count: etat.dossiers.size });
    if (est("POST", /^\/contacts\/folders$/)) {
      if (!nomAccepte(corps.name)) violer(`dossier ${corps.name}`);
      const dossier = { id: id(), name: corps.name };
      etat.dossiers.set(dossier.id, dossier);
      return ok({ id: dossier.id }, 201);
    }
    if (est("GET", /^\/contacts\/folders\/(\d+)\/lists$/)) {
      const listes = [...etat.listes.values()].filter((l) => l.folderId === Number(m[1]));
      return ok({ lists: page(listes, q, 10, 50).map(vueListe), count: listes.length });
    }
    if (est("GET", /^\/contacts\/lists\/(\d+)$/)) return etat.listes.has(Number(m[1])) ? ok(vueListe(etat.listes.get(Number(m[1])))) : absent();
    if (est("POST", /^\/contacts\/lists\/(\d+)\/contacts\/(add|remove)$/)) {
      const liste = etat.listes.get(Number(m[1]));
      if (!liste) return absent();
      if (!liste.outil) violer(`écriture dans la liste « ${liste.name} »`);
      if (corps.ids.length > 150) return refus("Maximum 150");
      const [bons, mauvais] = [[], []];
      for (const i of corps.ids) (etat.contacts.has(i) && liste.membres.has(i) === (m[2] === "remove") ? bons : mauvais).push(i);
      if (!bons.length) return refus("Contact already in list and/or does not exist");
      for (const i of bons) if (m[2] === "add") liste.membres.add(i);
      else liste.membres.delete(i);
      return ok({ contacts: { success: bons, failure: mauvais } }, 201);
    }
    if (est("GET", /^\/contacts\/([^/]+)$/)) {
      const cle = decodeURIComponent(m[1]);
      const contact = [...etat.contacts.values()].find((c) => c.email === cle || String(c.id) === cle);
      return contact ? ok(vueContact(contact)) : absent();
    }
    if (est("PUT", /^\/contacts\/(\d+)$/)) {
      const contact = etat.contacts.get(Number(m[1]));
      return contact ? (modifierContact(contact, corps) ?? ok(null, 204)) : absent();
    }

    if (est("POST", /^\/emailCampaigns$/)) {
      if (!nomAccepte(corps.name)) violer(`campagne ${corps.name}`);
      if (corps.scheduledAt) violer("campagne programmée dès sa création");
      const c = {
        id: id(), name: corps.name, status: "draft", subject: corps.subject, sender: corps.sender, replyTo: corps.replyTo, htmlContent: corps.htmlContent,
        attachmentUrl: corps.attachmentUrl, recipients: { lists: corps.recipients.listIds, exclusionLists: [] }, createdAt: new Date().toISOString(), modifiedAt: "",
      };
      if (c.recipients.lists.some((l) => !etat.listes.get(l)?.outil)) violer("campagne vers une liste qui n'est pas à l'outil");
      etat.campagnes.set(c.id, c);
      return ok({ id: c.id }, 201);
    }
    if (est("GET", /^\/emailCampaigns$/)) {
      let toutes = [...etat.campagnes.values()];
      const statut = q.get("status");
      if (statut) toutes = toutes.filter((c) => c.status.toLowerCase() === statut.toLowerCase());
      if (q.get("startDate")) {
        if (statut !== "sent" || Date.parse(q.get("endDate")) > Date.now()) return refus("startDate");
        toutes = toutes.filter((c) => Date.parse(c.sentDate) >= Date.parse(q.get("startDate")) && Date.parse(c.sentDate) <= Date.parse(q.get("endDate")));
      }
      const vue = { html: q.get("excludeHtmlContent") !== "true", stats: q.has("statistics") };
      return ok({ count: toutes.length, ...(toutes.length && { campaigns: page(toutes, q, 50, 100).map((c) => vueCampagne(c, vue)) }) });
    }
    if (est("GET", /^\/emailCampaigns\/(\d+)$/)) {
      const c = etat.campagnes.get(Number(m[1]));
      return c ? ok(vueCampagne(c, { html: q.get("excludeHtmlContent") !== "true", stats: q.has("statistics") })) : absent();
    }
    if (est("PUT", /^\/emailCampaigns\/(\d+)(\/status)?$/)) {
      const c = etat.campagnes.get(Number(m[1]));
      if (!c) return absent();
      if (c.etrangere) violer(`écriture sur la campagne « ${c.name} »`);
      if (m[2]) {
        const suites = { suspended: ["queued", "in_process"], draft: ["suspended", "queued"] };
        if (!suites[corps.status]?.includes(c.status)) return refus("Campaign status cannot be changed");
        c.status = corps.status;
        return ok(null, 204);
      }
      if (Object.keys(corps).some((cle) => cle !== "scheduledAt")) violer(`campagne modifiée : ${Object.keys(corps)}`);
      if (!["draft", "queued"].includes(c.status)) return refus("Campaign cannot be updated");
      if (Date.parse(corps.scheduledAt) <= Date.now()) return refus("Schedule date must be in the future");
      Object.assign(c, { scheduledAt: corps.scheduledAt, status: "queued" });
      return ok(null, 204);
    }
    return refus(`route inconnue : ${methode} ${chemin}`, 404, "inconnue");
  }

  async function appeler(methode, chemin, corps) {
    avancer();
    const url = new URL(chemin, "http://brevo.invalid");
    etat.appels.push({ methode, chemin: url.pathname, quand: Date.now() });
    const choix = etat.intercepter?.(methode, url.pathname, corps);
    if (choix === "avant") throw new Error("connexion coupée");
    if (choix && choix !== "apres") return choix;
    let reponse;
    try {
      reponse = traiter(methode, url, corps && JSON.parse(JSON.stringify(corps)));
    } catch (erreur) {
      if (!erreur.refus) throw erreur;
      reponse = refus(erreur.refus);
    }
    if (choix === "apres") throw new Error("connexion coupée");
    return JSON.parse(JSON.stringify(reponse));
  }
  return {
    etat, appeler, avancer, ajouterContact, autreCampagne,
    miennes: () => [...etat.campagnes.values()].filter((c) => !c.etrangere),
    /** Demandes hors contacts reçues dans la dernière heure : Brevo en accepte 100. */
    demandesLimitees: () => etat.appels.filter((a) => !a.chemin.startsWith("/contacts") && a.quand > Date.now() - 3_600_000).length,
  };
}
