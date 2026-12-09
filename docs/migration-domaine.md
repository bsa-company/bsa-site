# Migration du domaine bsa-company.com vers le nouveau site (Vercel)

> **Bascule faite le 9 décembre 2026.** Adresse officielle du site : **https://www.bsa-company.com** (avec www).
> `bsa-company.com` redirige en 308 vers `www.bsa-company.com` (réglage du domaine sur Vercel). Les e-mails (Google
> Workspace), le SPF / DKIM / DMARC et le sous-domaine Brevo `magasins` n'ont pas été touchés.
>
> **Ancien site Netlify** : à supprimer après **une semaine sans problème** (au plus tôt le 16 décembre 2026), voir § 7.

> **Règle n° 1 : on ne touche qu'à DEUX enregistrements DNS** (`bsa-company.com` A et `www` A). Tout le reste de la
> zone sert aux e-mails (Google Workspace, Brevo) et à des vérifications Google : **on n'y touche jamais.**

---

## 1. État après la bascule (relevé le 9 décembre 2026)

### DNS (zone chez OVH : serveurs `dns113.ovh.net` / `ns113.ovh.net`)

| Enregistrement | Valeur | Rôle |
|---|---|---|
| `bsa-company.com` **A** | `216.198.79.1` (Vercel), TTL 300 s | Site (apex → redirection 308 vers www) |
| `www.bsa-company.com` **A** | `216.198.79.1` (Vercel), TTL 300 s | Site (adresse officielle) |
| `bsa-company.com` **MX** | `aspmx.l.google.com` (1), `alt1` / `alt2` (5), `alt3` / `alt4` (10) | E-mails Google Workspace — **NE JAMAIS TOUCHER** |
| `bsa-company.com` **TXT** | `v=spf1 include:_spf.google.com ~all` | SPF — **NE JAMAIS TOUCHER** |
| `google._domainkey`, `mail._domainkey` **TXT** | clés DKIM | DKIM — **NE JAMAIS TOUCHER** |
| `_dmarc` **TXT** | `v=DMARC1; p=none;` | DMARC — **NE JAMAIS TOUCHER** |
| `bsa-company.com` **TXT** | `google-site-verification=…` | Vérification Google (Search Console) — **NE JAMAIS TOUCHER** |
| `bsa-company.com` **TXT** | `1\|www.bsa-company.com` | Trace d'un ancien réglage OVH — ne pas toucher |
| `magasins.bsa-company.com` **NS** | `ns1.sendinblue.com`, `ns2.sendinblue.com` | Sous-domaine délégué à Brevo (A, SPF Brevo, DKIM `brevo1._domainkey.magasins` gérés chez Brevo) — **NE JAMAIS TOUCHER** |

Avant la bascule, `bsa-company.com` et `www` pointaient en **A** vers `75.2.60.5` (Netlify) : c'est la valeur du
retour arrière (§ 6).

### Vercel (équipe « BSA », projet `bsa-site`)

- **Domains** : `www.bsa-company.com` (domaine de production), `bsa-company.com` (**redirection 308** vers
  `www.bsa-company.com`), `bsa-site-rho.vercel.app` (adresse Vercel, gardée).
- **Environment Variables**, environnement **Production** seulement : `NEXT_PUBLIC_SITE_ENV` = `production`
  (posée le 9 décembre 2026 : masque les « TODO-RAPHY » et les FAQ sans réponse, ouvre l'indexation),
  `NEXT_PUBLIC_VERCEL_ANALYTICS` = `1` (statistiques). `APPS_SCRIPT_URL` et `APPS_SCRIPT_SECRET` en Production et
  Preview (formulaires).
- `NEXT_PUBLIC_SITE_URL` n'est **pas** utilisée : l'adresse officielle est écrite dans le code (`OFFICIAL_HOST` et
  `siteUrl` de `lib/site.ts`).

### Indexation : seulement sur www.bsa-company.com

- **Code** : canoniques, hreflang FR / EN / x-default, sitemap, Open Graph et JSON-LD utilisent toujours
  `https://www.bsa-company.com` (`siteUrl`), quel que soit l'hôte qui sert la page.
- **Build de production** (`NEXT_PUBLIC_SITE_ENV=production`) : balise `robots` `index, follow`, `robots.txt` ouvert
  avec `Sitemap: https://www.bsa-company.com/sitemap.xml`. Prévisualisations : `noindex` et `Disallow: /`.
- **Selon l'hôte** (`next.config.ts`, `headers()` avec `missing: host`) : toute requête dont l'hôte n'est pas
  `www.bsa-company.com` reçoit `X-Robots-Tag: noindex, nofollow` (pages, fichiers, `robots.txt`, sitemap). Le même
  build de production est servi par `bsa-site-rho.vercel.app` : il reste ainsi hors des moteurs, et son `robots.txt`
  reste ouvert pour que les moteurs puissent lire ce `noindex` (une page bloquée par `robots.txt` peut être indexée
  sans son contenu). Vercel ajoute aussi `X-Robots-Tag: noindex` sur les URL de déploiement et de prévisualisation.

### Ancien site (inventaire du 4 décembre 2026) et redirections

Site statique chez **Netlify**, formulaire de contact via Web3Forms ; `www` et `http://` redirigeaient (301) vers
`https://bsa-company.com/`. Pas de `robots.txt`, pas de `sitemap.xml`.

| URL de l'ancien site | Contenu | Nouvelle destination (301) |
|---|---|---|
| `/` (et `/index.html`) | Accueil : ancres `#hero`, `#services`, `#produits`, `#reassurance`, `#cta-final` | `/` |
| `/qui-sommes-nous` (et `.html`) | Histoire, approche, valeurs | `/#groupe` |
| `/nos-services` (et `.html`) | Épicerie, DPH, MDD, One Shot | `/sourcing` |
| `/contact` (et `.html`) | Formulaire de contact | `/#contact` |
| `/assets/logo-bsa.jpg` | Logo (438 × 198, 14 Ko) | **conservé à la même adresse** (`public/assets/logo-bsa.jpg`) : signatures d'e-mail, modèles Brevo |
| `/assets/epicerie.jpg`, `/assets/dph.jpg`, `/assets/produits-mdd.jpg`, `/assets/opportunite-one-shot.jpg` | Photos | `/sourcing/epicerie-salee`, `/sourcing/hygiene`, `/sourcing/mdd`, `/sourcing/one-shot` |
| `/port_bsa.mp4` | Vidéo du premier écran | `/` |
| `/assets/cta-bg.jpg`, `/assets/page-header-bg.jpg`, `/assets/notre-histoire-bsa.jpg` | Fonds décoratifs | aucune (404) |

Redirections dans `next.config.ts` (`OLD_SITE_REDIRECTS`, code **301**). Une ancienne URL sur l'apex fait deux sauts :
`https://bsa-company.com/qui-sommes-nous` → 308 `https://www.bsa-company.com/qui-sommes-nous` → 301 `/#groupe`.
Les ancres (`#services`…) ne sont jamais envoyées au serveur : `/nos-services#mdd` arrive sur `/sourcing`.

---

## 2. Comment la bascule a été faite (9 décembre 2026)

1. Vercel → **Domains** : ajout de `www.bsa-company.com` (production) et de `bsa-company.com` en redirection 308 vers
   www.
2. OVH → **Zone DNS** : `bsa-company.com` **A** et `www.bsa-company.com` **A** : `75.2.60.5` → `216.198.79.1`
   (valeur indiquée par Vercel). Rien d'autre n'a été modifié (MX, TXT, DKIM, DMARC, `magasins` vérifiés).
3. Les 3 domaines sont validés sur Vercel, certificats HTTPS émis.
4. Code (session 6) : adresse officielle `https://www.bsa-company.com`, indexation réservée à cet hôte (§ 1).
5. Variable `NEXT_PUBLIC_SITE_ENV=production` (Production seulement), puis redéploiement de la production (push sur
   `main`).

## 3. Contrôles faits après la bascule (9 décembre 2026)

- `https://www.bsa-company.com` → 200 ; `https://bsa-company.com`, `http://bsa-company.com` et
  `http://www.bsa-company.com` → 308 vers `https://www.bsa-company.com`.
- Anciennes URL → 301 (`/index.html`, `/qui-sommes-nous(.html)`, `/nos-services(.html)`, `/contact(.html)`, photos,
  vidéo) ; `/assets/logo-bsa.jpg` → 200.
- `robots.txt` ouvert, sitemap cité ; sitemap de 38 URL, toutes en `https://www.bsa-company.com/…` ; sur les 38 pages :
  canonique = l'URL de la page, hreflang et `og:url` en www, balise `robots` `index, follow`, aucun `X-Robots-Tag`,
  aucun « TODO » ; `bsa-site-rho.vercel.app` : `X-Robots-Tag: noindex, nofollow` partout.
- Un envoi One Shot réel depuis `www.bsa-company.com/sourcing` (« TEST – à supprimer ») : `{ok:true}`, succès affiché,
  alerte reçue sur contact@.
- Statistiques : script et page vue en 200.
- Lighthouse mobile : voir `CLAUDE.md` § 10 sexies.

Pour refaire les contrôles :

```bash
for u in https://www.bsa-company.com/ https://bsa-company.com/ http://bsa-company.com/; do
  curl -s -o /dev/null -w "$u → %{http_code} %{redirect_url}\n" "$u"
done
for p in /index.html /qui-sommes-nous /nos-services /contact /contact.html /assets/dph.jpg; do
  curl -s -o /dev/null -w "$p → %{http_code} %{redirect_url}\n" https://www.bsa-company.com$p
done
curl -s https://www.bsa-company.com/robots.txt
curl -sI https://bsa-site-rho.vercel.app/ | grep -i x-robots-tag   # noindex, nofollow
curl -sI https://www.bsa-company.com/ | grep -i x-robots-tag       # rien
```

## 4. Search Console (à faire par BSA)

1. https://search.google.com/search-console avec le compte contact@ : la propriété **Domaine** `bsa-company.com`
   couvre `www` et l'apex (elle est sans doute déjà vérifiée par l'enregistrement `google-site-verification`). Sinon,
   l'ajouter (vérification par le TXT existant, ou en ajoutant le TXT demandé **sans supprimer les autres**).
2. **Sitemaps** → ajouter `https://www.bsa-company.com/sitemap.xml`.
3. **Inspection de l'URL** → `https://www.bsa-company.com/` → **Demander une indexation** (idem pour
   `https://www.bsa-company.com/sourcing` et `https://www.bsa-company.com/entreprises`).
4. Pas besoin de l'outil « Changement d'adresse » (même domaine : Google suit les redirections de l'apex vers www).
5. Les semaines suivantes : rapport **Pages** (les anciennes URL et l'apex passent en « Page avec redirection », c'est
   normal).

## 5. E-mails (à vérifier par BSA dans la journée)

Envoyer un e-mail depuis une adresse extérieure vers contact@bsa-company.com et y répondre : réception et envoi
fonctionnent. Vérifier un envoi Brevo.

## 6. Retour arrière (si quelque chose ne va pas)

1. OVH → Zone DNS : remettre `bsa-company.com` **A** et `www.bsa-company.com` **A** → `75.2.60.5` (Netlify).
2. Attendre 5 minutes (TTL 300 s) : l'ancien site Netlify est de retour (tant qu'il n'est pas supprimé).
3. Sur Vercel, rien à défaire. Corriger le problème, puis remettre `216.198.79.1`.

## 7. Après la bascule

- **Au plus tôt le 16 décembre 2026, après une semaine sans problème** : supprimer le site sur Netlify (le retour
  arrière du § 6 n'est alors plus possible). Ne supprimer **aucun** enregistrement DNS lié aux e-mails, à Brevo ou à
  Google.
- J+30 : vérifier dans Search Console que les nouvelles pages sont indexées et que les erreurs 404 sont marginales.
