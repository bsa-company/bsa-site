# Migration du domaine bsa-company.com vers le nouveau site (Vercel)

Checklist complète de la bascule. **Rien n'a été exécuté** : ce document prépare l'opération. Durée de la bascule
elle-même : 30 minutes environ, à faire un jour ouvré, en début de matinée (peu de visites, équipe disponible).

> **Règle n° 1 : on ne touche qu'à DEUX enregistrements DNS** (`bsa-company.com` A et `www`). Tout le reste de la zone
> sert aux e-mails (Google Workspace, Brevo) et à des vérifications Google : **on n'y touche jamais.**

---

## 1. État actuel (relevé en lecture seule le 4 décembre 2026)

### Site actuel

- Site statique hébergé chez **Netlify** (en-tête `server: Netlify`), formulaire de contact envoyé via Web3Forms.
- `www.bsa-company.com` et `http://` redirigent (301) vers `https://bsa-company.com/`.
- Pas de `robots.txt`, pas de `sitemap.xml`, pas de favicon.

| URL de l'ancien site | Contenu | Nouvelle destination (301) |
|---|---|---|
| `/` (et `/index.html`) | Accueil : ancres `#hero`, `#services`, `#produits`, `#reassurance`, `#cta-final` | `/` |
| `/qui-sommes-nous` (et `.html`) | Histoire, approche, valeurs : `#histoire`, `#approche`, `#force`, `#valeurs` | `/#groupe` |
| `/nos-services` (et `.html`) | Épicerie, DPH, MDD, One Shot : `#epicerie`, `#dph`, `#mdd`, `#one-shot` | `/sourcing` |
| `/contact` (et `.html`) | Formulaire de contact (`#contact-form`) | `/#contact` |
| `/assets/logo-bsa.jpg` | Logo (438 × 198, 14 Ko) | **conservé à la même adresse** (`public/assets/logo-bsa.jpg`) : il peut être utilisé par des signatures d'e-mail ou des modèles Brevo |
| `/assets/epicerie.jpg` (9,8 Mo) | Photo | `/sourcing/epicerie-salee` |
| `/assets/dph.jpg` (6,7 Mo) | Photo | `/sourcing/hygiene` |
| `/assets/produits-mdd.jpg` (11,7 Mo) | Photo | `/sourcing/mdd` |
| `/assets/opportunite-one-shot.jpg` (4,9 Mo) | Photo | `/sourcing/one-shot` |
| `/port_bsa.mp4` (4,7 Mo) | Vidéo du premier écran | `/` |
| `/assets/cta-bg.jpg`, `/assets/page-header-bg.jpg`, `/assets/notre-histoire-bsa.jpg` | Fonds décoratifs | aucune (404) |

Les redirections sont déjà dans `next.config.ts` (`OLD_SITE_REDIRECTS`, code **301**). Elles sont inoffensives tant
que le domaine n'est pas branché (ces chemins n'existent pas sur le nouveau site). Les ancres (`#services`…) ne sont
jamais envoyées au serveur : un ancien lien `/nos-services#mdd` arrive sur `/sourcing`.

À noter : la page LinkedIn citée par l'ancien site est `https://www.linkedin.com/company/bsa-company/` (à confirmer par
Raphy pour `lib/site.ts`, TODO-RAPHY).

### Zone DNS (chez OVH : serveurs `dns113.ovh.net` / `ns113.ovh.net`)

| Enregistrement | Rôle | Pendant la bascule |
|---|---|---|
| `bsa-company.com` **A** → `75.2.60.5` (Netlify), TTL 300 s | Site | **À modifier** |
| `www.bsa-company.com` **A** → `75.2.60.5` (Netlify), TTL 300 s | Site (www) | **À modifier** |
| `bsa-company.com` **MX** → `aspmx.l.google.com` et `alt1` à `alt4` | E-mails Google Workspace (contact@…) | **NE JAMAIS TOUCHER** |
| `bsa-company.com` **TXT** `v=spf1 include:_spf.google.com ~all` | SPF des e-mails | **NE JAMAIS TOUCHER** |
| `google._domainkey`, `mail._domainkey` **TXT** | DKIM des e-mails | **NE JAMAIS TOUCHER** |
| `_dmarc` **TXT** `v=DMARC1; p=none;` | DMARC | **NE JAMAIS TOUCHER** |
| `bsa-company.com` **TXT** `google-site-verification=…` | Vérification Google (Search Console) | **NE JAMAIS TOUCHER** |
| `bsa-company.com` **TXT** `1\|www.bsa-company.com` | Trace d'un ancien réglage OVH | Ne pas toucher |
| `magasins.bsa-company.com` (**A**, **TXT** SPF Brevo, `brevo1._domainkey.magasins` **CNAME**, `_dmarc.magasins` **TXT**) | Envois Brevo | **NE JAMAIS TOUCHER** |

Le TTL des deux enregistrements du site est **déjà de 300 s** (5 minutes) : une erreur se corrige en quelques minutes.

---

## 2. Avant la bascule (J-7 à J-1)

1. **Contenus** : mentions légales et durées de conservation (Confidentialité) fournies par Raphy, plus aucune
   information bloquante dans la liste TODO-RAPHY de `CLAUDE.md` (§ 9).
2. **Formulaires** branchés et testés (`docs/formulaires-mise-en-place.md`).
3. **Sauvegarde de la zone DNS** : espace client OVH → **Noms de domaine** → `bsa-company.com` → onglet **Zone DNS** →
   **Modifier en mode textuel** → tout sélectionner, copier, coller dans un fichier `zone-bsa-company-AAAA-MM-JJ.txt`
   (gardé hors du dépôt : Google Drive de contact@). Fermer sans enregistrer. Faire aussi une capture d'écran de la zone.
4. **TTL** : vérifier que les enregistrements `bsa-company.com` A et `www` sont toujours à 300 s (sinon, les baisser
   à 300 s la veille, et attendre l'ancien TTL avant la bascule).
5. **Vercel** → projet `bsa-site` → **Settings** → **Environment Variables**, environnement **Production** seulement :
   - `NEXT_PUBLIC_SITE_ENV` = `production` (masque tout texte « TODO-RAPHY » et les FAQ sans réponse) ;
   - `NEXT_PUBLIC_SITE_URL` = `https://bsa-company.com` (URL canoniques, sitemap, hreflang, et **ouvre l'indexation** :
     `isIndexable` dans `lib/site.ts`) ;
   - ne pas encore redéployer (ces variables s'appliqueront au redéploiement du jour J).
6. **Vercel** → **Settings** → **Domains** → **Add** : `bsa-company.com`, puis `www.bsa-company.com` en le configurant
   en **redirection vers `bsa-company.com`** (308). Vercel affiche les valeurs DNS attendues (A pour la racine, CNAME
   pour www) : les noter. Le domaine reste « Invalid configuration » jusqu'au jour J, c'est normal.
7. **Netlify** : ne rien supprimer. L'ancien site doit rester en ligne au moins 30 jours (retour arrière).

## 3. Jour J : la bascule

1. Dans OVH → Zone DNS, modifier **uniquement** :
   - `bsa-company.com` **A** : `75.2.60.5` → la valeur indiquée par Vercel (en général `76.76.21.21` ou
     `216.198.79.1`) ;
   - `www.bsa-company.com` : supprimer l'enregistrement **A** `75.2.60.5` et créer un **CNAME** `www` →
     la valeur indiquée par Vercel (en général `cname.vercel-dns.com.`).
2. Vérifier que les MX, TXT, `_domainkey`, `_dmarc` et `magasins` sont **inchangés** (comparer avec la sauvegarde).
3. Attendre 5 à 10 minutes ; dans Vercel → **Domains**, les deux domaines passent en « Valid Configuration » et le
   certificat HTTPS est émis automatiquement.
4. Vercel → **Deployments** → dernier déploiement de production → **…** → **Redeploy** (applique
   `NEXT_PUBLIC_SITE_ENV` et `NEXT_PUBLIC_SITE_URL`).

## 4. Tests après la bascule (dans l'heure)

1. `https://bsa-company.com` affiche le nouveau site, cadenas HTTPS valide ; `https://www.bsa-company.com` et
   `http://bsa-company.com` redirigent vers `https://bsa-company.com`.
2. Les anciennes URL redirigent en 301 :
   ```bash
   for p in /index.html /qui-sommes-nous /nos-services /contact /contact.html /assets/dph.jpg; do
     curl -s -o /dev/null -w "$p → %{http_code} %{redirect_url}\n" https://bsa-company.com$p
   done
   curl -sI https://bsa-company.com/assets/logo-bsa.jpg | head -1   # 200
   ```
3. Pages FR et EN, menus, changement de langue, configurateur : rien d'anormal, aucun « TODO-RAPHY » visible.
4. Un vrai envoi de chaque formulaire (devis Sourcing, devis Entreprises avec logo, One Shot) : ligne dans le Sheet,
   e-mail d'alerte reçu.
5. **E-mails** : envoyer un e-mail depuis une adresse extérieure vers contact@bsa-company.com et répondre : réception
   et envoi fonctionnent. Vérifier un envoi Brevo (ou la page `magasins.bsa-company.com`).
6. `https://bsa-company.com/robots.txt` autorise l'indexation et cite le sitemap ; `https://bsa-company.com/sitemap.xml`
   liste des URL en `https://bsa-company.com/…` ; le code source d'une page contient `<link rel="canonical"
   href="https://bsa-company.com/…">` et **pas** de `noindex`.
7. Lighthouse mobile (une mesure par page : accueil, /sourcing, /entreprises).

## 5. Search Console (le jour J)

1. https://search.google.com/search-console avec le compte contact@ : la propriété **Domaine** `bsa-company.com` est
   sans doute déjà vérifiée (l'enregistrement `google-site-verification` existe). Sinon, l'ajouter (vérification par le
   TXT existant, ou en ajoutant le TXT demandé **sans supprimer les autres**).
2. **Sitemaps** → ajouter `https://bsa-company.com/sitemap.xml`.
3. **Inspection de l'URL** → `https://bsa-company.com/` → **Demander une indexation** (idem pour `/sourcing` et
   `/entreprises`).
4. Les semaines suivantes : rapport **Pages** (les anciennes URL passent en « Page avec redirection », c'est normal).
5. Activer les statistiques : Vercel → **Analytics** → **Enable** (Web Analytics), puis la variable
   `NEXT_PUBLIC_VERCEL_ANALYTICS` = `1` et un redéploiement (si ce n'est pas déjà fait).

## 6. Retour arrière (si quelque chose ne va pas)

1. OVH → Zone DNS : remettre `bsa-company.com` **A** → `75.2.60.5`, supprimer le CNAME `www` et recréer **A** `www` →
   `75.2.60.5` (valeurs de la sauvegarde).
2. Attendre 5 minutes (TTL 300 s) : l'ancien site Netlify est de retour.
3. Sur Vercel, rien à défaire (le domaine peut rester déclaré). Corriger le problème, puis recommencer le § 3.

## 7. Après la bascule (J+30)

- Vérifier dans Search Console que les nouvelles pages sont indexées et que les erreurs 404 sont marginales.
- Seulement alors : arrêter le site Netlify. Ne supprimer **aucun** enregistrement DNS lié aux e-mails, à Brevo ou à
  Google.
