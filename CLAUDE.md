# BSA Company — site www.bsa-company.com

Fichier de référence pour les prochaines sessions. **À lire en entier avant de coder.**
Le dépôt est **PUBLIC** (`bsa-company/bsa-site`) : rien d'interne ici (ni budget, ni clé, ni nom de client,
ni contact privé). Seules les coordonnées publiques listées plus bas sont autorisées.

@AGENTS.md

## 1. Contexte

BSA Company a **deux activités**, sur un seul site et un seul domaine.

**Sourcing** (activité historique) : sourcing BtoB pour la grande distribution (GMS). BSA trouve des produits
compétitifs et développe des produits à marque de distributeur (MDD) en épicerie et en DPH (droguerie, parfumerie,
hygiène), grâce à un réseau d'usines partenaires. Opportunités « One Shot ». Clients : acheteurs des enseignes.
Rayons validés : Épicerie salée, Épicerie sucrée, Boissons, Apéritif, Café et thé, Hygiène, Beauté, Entretien,
Jouets (session 15), MDD, One Shot (`lib/rayons.ts`).

**Entreprises** (nouvelle activité, pas encore de nom de marque) : équipement des entreprises.
Trois pôles : goodies et objets publicitaires au logo de l'entreprise (« Personnalisation » jusqu'à la session 11) ;
fournitures et consommables de bureau (café…) livrés selon la consommation ; tech (revendeur Apple et Samsung).
Cibles : DRH, office managers, services achats, services généraux, élus de CSE.
**Partie goodies (session 12)** : cahier des charges d'Isaac (deux documents, `docs/goodies/`, **hors du dépôt public**,
`.gitignore`) : pages goodies, catalogue, familles, fiches, Ma sélection, sur mesure, 5 pages d'occasion, catalogue à vos
couleurs, espace client, guides, formulaire unique, et branchement à la **plateforme BSA** d'Isaac (CRM interne, lot 2).
Ses textes s'affichent au caractère près ; aucun prix, minimum ou délai écrit en dur (« Sur devis » tant que le
catalogue de la plateforme n'a pas de chiffre validé).

### Chiffres validés (les SEULS autorisés)

- Sourcing : 20+ ans d'expérience · des centaines d'usines partenaires · **23 pays dans notre réseau (session 14 : « 23 pays »
  partout à la place de « des dizaines de pays » ; nombre CALCULÉ, `MAP_NETWORK.length`, repère `{countries}` des
  messages, jamais écrit en dur), dans cet ordre : France, Espagne, Portugal, Italie, Allemagne,
  Belgique, Pays-Bas, Royaume-Uni, Suisse, Autriche, Danemark, Pologne, Lituanie, Hongrie, Croatie, Grèce, Maroc,
  Tunisie, Chine, Vietnam, Thaïlande, Corée du Sud, Japon** (11 en session 9) · des centaines d'enseignes et de clients
  servis · devis sous 48 h.
  Libellé du chiffre clé : « 23 » + « pays dans notre réseau » (EN « countries in our network »).
- **BSA ne produit pas** (décision de Raphy, session 9) : BSA achète à des fournisseurs qui produisent dans ces pays.
  Jamais « nous produisons », « où nous produisons », « nos pays de production », « fabriquons », « notre production »
  (EN « we produce », « where we produce », « our factories ») ; « nos usines » s'écrit **« nos usines partenaires »**
  (EN « our partner factories »). Montrer la puissance internationale de BSA sans rien qui la minimise : jamais
  « intermédiaire », « négoce », « revendeur », « nous achetons » dans les textes du Sourcing ou du réseau.
  Texte de la section réseau (au caractère près) : « Un réseau international. » / « Des fournisseurs partenaires dans
  23 pays, de la France à la Chine, pour trouver le meilleur produit au meilleur prix. » (EN « An
  international network. » / « Partner suppliers in 23 countries, from France to China, to find the best
  product at the best price. »). Session 10 (décisions de BSA) : « Un réseau international d'usines partenaires »
  (EN « An international network of partner factories ») à la place de « Production en France et dans toute
  l'Europe » ; « en France et à l'international » (EN « in France and internationally ») à la place de « en France et
  dans toute l'Europe » ; plus de sous-titre sous le chiffre « pays dans notre réseau » ; « nous lançons la commande
  auprès de l'usine partenaire » (EN « we place the order with the partner factory ») ; FAQ « Des dizaines de pays,
  dont… les Pays-Bas, la Pologne et la Lituanie » (ni Chine ni Vietnam). On garde « Un réseau d'usines qui produit
  pour vous » et les textes et étapes MDD (c'est l'usine qui produit). Interdits : « Production en France »,
  « dans toute l'Europe », « across Europe » (`tests/e2e/controle-textes.mjs`), sauf la réponse de FAQ de la
  session 12 : « Où sont fabriqués les produits ? » → FR « 23 pays en Europe, au Maghreb et en Asie.
  Retrouvez-les sur la carte de notre réseau. » / EN « 23 countries across Europe, North Africa and
  Asia. See them on our network map. » (« la carte de notre réseau » = lien vers `#reseau`). Elle n'existe que
  dans la FAQ de l'accueil (celle de /sourcing n'a pas cette question ; l'accueil n'a pas de JSON-LD FAQPage).
- **« Chine » et « Vietnam » n'apparaissent QUE dans la carte et la liste du réseau** (section « Un réseau
  international », accueil et /sourcing, FR et EN). **Jamais dans la partie Entreprises / goodies** (règle d'Isaac :
  là-bas on dit « nos usines partenaires ») : ni « Chine », ni « chinois », ni « China », ni « Made in China ».
  Contrôles : `tests/e2e/controle-textes.mjs`, `tests/e2e/goodies.mjs`.
- Entreprises : des dizaines de produits personnalisables · des milliers de salariés déjà équipés.
- Goodies (cahier d'Isaac) : phrases validées par Raphaël reprises telles quelles (« Nous personnalisons tous types
  d'objets… », « Aucun catalogue imposé… », « Nous travaillons directement avec les usines, sans intermédiaire… »,
  « Catalogue complet à vos couleurs, offert et sans engagement. », « Sur demande, vous validez un échantillon
  marqué… », « Un seul interlocuteur, du début à la fin. »). Guides : chiffres du cahier d'Isaac (200 € en 2026, 204 € à
  partir du 1er janvier 2027, plafonds 4 005 € et 4 075 €, 73 € TTC), publiés sur sa décision (il les vérifie de son
  côté) ; écarts relevés le 18 décembre 2026 : § 10 duodecies.

**N'inventer jamais** de nom de client, témoignage, chiffre, logo partenaire ou certification, et ne jamais
**déduire** un chiffre (ex. compter les pays cités). Ce qui manque reste en `TODO-RAPHY` (voir §9).

### Coordonnées publiques

07 44 79 32 41 (+33 7 44 79 32 41 en anglais, lien `tel:+33744793241`), le même numéro sur WhatsApp
(`https://wa.me/33744793241?text=…`, message pré-rempli `common.whatsappMessage`, nouvel onglet) ·
contact@bsa-company.com · du lundi au vendredi, 9 h – 19 h · LinkedIn https://www.linkedin.com/company/bsa-company/.
Centralisées dans `lib/site.ts`
(l'ancien 09 70 70 95 26 ne doit plus apparaître nulle part).

## 2. Architecture

- **Next.js 16.5** (App Router, Turbopack, `cacheComponents: true`, `proxy.ts` à la place de `middleware.ts`),
  React 19, TypeScript strict, Tailwind CSS 4, shadcn/ui (base Radix).
- **Attention** : Next 16 diffère de ce que l'on croit connaître. Lire `node_modules/next/dist/docs/` avant
  d'utiliser une API (voir `AGENTS.md`).
- **i18n** : next-intl 4, FR par défaut sans préfixe, EN préfixé, URL traduites (`i18n/routing.ts`) :

  | Page | FR | EN |
  |---|---|---|
  | Accueil groupe | `/` | `/en` |
  | Sourcing | `/sourcing` | `/en/sourcing` |
  | Pages rayons (×11) | `/sourcing/epicerie-salee`… | `/en/sourcing/savoury-grocery`… |
  | Entreprises | `/entreprises` | `/en/business` |
  | Configurateur « Votre logo partout » | `/entreprises/votre-logo` | `/en/business/your-logo` |
  | Pages pôles (×3) : goodies (session 12, 301 depuis `/entreprises/personnalisation`), fournitures, tech | `/entreprises/goodies`, `/fournitures`, `/tech` | `/en/business/promotional-products` (301 depuis `/custom-merchandise`), `/office-supplies`, `/tech` |
  | Catalogue, familles, fiches (familles et fiches : phase 2 seulement) | `/entreprises/catalogue` (`/[famille]`, `/[famille]/[objet]`) | `/en/business/catalogue` (mêmes slugs) |
  | Ma sélection (noindex) | `/entreprises/ma-selection` | `/en/business/my-selection` |
  | Sur mesure | `/entreprises/sur-mesure` | `/en/business/custom-made` |
  | Occasions (×5) | `/entreprises/kits-d-accueil`, `/seminaires-et-evenements`, `/salons-professionnels`, `/cadeaux-de-fin-d-annee`, `/cadeaux-d-affaires` | `/en/business/welcome-kits`, `/seminars-and-events`, `/trade-shows`, `/end-of-year-gifts`, `/corporate-gifts` |
  | Achats et conformité (404 tant que `ACHATS_PUBLISHED` est faux) | `/entreprises/achats-et-conformite` | `/en/business/procurement-and-compliance` |
  | Catalogue à vos couleurs | `/entreprises/catalogue-a-vos-couleurs` | `/en/business/catalogue-in-your-colours` |
  | Espace client (noindex) | `/entreprises/mon-espace` | `/en/business/client-area` |
  | Guides (index + 3) | `/guides`, `/guides/plafond-urssaf-cadeaux-salaries`, `/tva-cadeaux-d-affaires`, `/bon-a-tirer-bat` | `/en/guides`, `/urssaf-limit-employee-gifts`, `/vat-on-corporate-gifts`, `/print-proof-bat` |
  | Mentions légales | `/mentions-legales` | `/en/legal-notice` |
  | Confidentialité (session 4, complétée en session 5) | `/confidentialite` | `/en/privacy` |

  La langue est lue via `next/root-params` dans `i18n/request.ts`. Pas de détection de langue ni de cookie.
  Les clés de `pathnames` sont les dossiers de `app/[locale]/`. Le segment des pages rayons est traduit par
  `lib/rayon-slugs.ts` (`rayonHref(rayon, locale)` pour les liens, `equivalentHref()` pour le changement de langue).
  Un rayon inconnu est renvoyé par `proxy.ts` vers la route attrape-tout (vraie 404 : avec Cache Components, la page
  rayon diffuserait sa coquille avant `notFound()` et répondrait 200 à la première visite). Même principe pour les
  pages pôles : segments dans `lib/pole-slugs.ts` (`poleHref(pole, locale)`, `poleBySlug()`), `equivalentHref()` gère
  aussi `/entreprises/[pole]` ; `/entreprises/votre-logo` est une route statique, prioritaire sur `[pole]`.
  Session 12 : le pôle `logo` a pour slugs `goodies` / `promotional-products` et rend la page goodies
  (`components/goodies/page-goodies.tsx`) ; les autres pages goodies sont des routes statiques (segments dans
  `lib/pole-slugs.ts`, `GOODIES_PAGE_SLUGS`, `ACHATS_SLUGS`, `GUIDE_SLUGS`), sauf familles et fiches (`[famille]`,
  `[famille]/[objet]`, même slug dans les deux langues). `proxy.ts` répond 404 aux segments inconnus, à « Achats » non
  publiée, aux guides non publiés, aux familles et fiches en phase 1 ; en phase 2 il lit une petite table du catalogue
  (`lib/goodies/familles.ts`, 10 min en mémoire) : famille ou objet inconnu → vraie 404, fiche avec une autre famille →
  308 vers l'adresse canonique (sans cela, Cache Components répondrait 200 avant `notFound()` / `permanentRedirect`).
- **Animations** : CSS pour l'essentiel (survol des cartes, panneaux du premier écran, bandeau des marques,
  apparition des sections `[data-reveal]` + `components/motion/reveal.tsx`, méga-menus) ; Motion pour le menu mobile
  (chargé à la demande) ; Lenis pour le défilement fluide ;
  GSAP + ScrollTrigger restent disponibles (`components/motion/gsap.ts`, import dynamique) pour la narration au
  défilement des pages univers. `prefers-reduced-motion` toujours respecté.
- **Cartes du réseau** (« Un réseau international », accueil et /sourcing, session 9, 23 pays depuis la session 12,
  **deux cartes zoomées depuis la session 13**) : SVG statiques rendus côté serveur, générés par
  `scripts/generate-network-map.mjs` (Natural Earth 1:50m via `world-atlas`). Carte A « Europe et Maghreb » (18 pays) :
  conique conforme, méridien 6° E, parallèles 35° et 55° N, cadre 1000 × 817 ; carte B « Asie » (5 pays) : conique
  conforme, méridien 110° E, parallèles 25° et 47° N (moins de déformation que Mercator pour la Chine, et moins large),
  cadre 1000 × 882. Cadre (`viewBox`) = boîte des pays du réseau dans la projection + 3 % de marge de chaque côté
  (Chine entière, Canaries, Madère, Shetland, Hokkaido ; Açores et outre-mer écartés). Pays voisins gris tracés jusqu'à
  20 % au-delà du cadre : la boîte d'affichage, plus large ou plus haute que le cadre selon la largeur d'écran, est
  remplie par eux (`preserveAspectRatio` « meet », SVG en `overflow: visible`, boîte en `overflow: hidden`). Maroc
  coupé du Sahara occidental sur la frontière de 27° 40′ N. Tracés des deux cartes dans
  `public/images/carte-reseau.svg` (91 Ko, 34 Ko compressé, mis en cache, référencés par `<use>` pour ne pas alourdir
  le HTML) ; cadres et points d'ancrage des pastilles (pôle d'inaccessibilité du plus grand polygone de chaque pays)
  dans `components/visuals/network-map-data.ts`. Seul un petit composant client (`network-map-scope.tsx`) gère
  l'animation, le survol, le toucher et la pastille.
- **Environnement** : `NEXT_PUBLIC_SITE_ENV=production` posée sur Vercel le 9 décembre 2026 (environnement
  Production seulement). Valeur absente (prévisualisations, local) : les questions de FAQ
  sans réponse validée (et les pastilles « TODO-RAPHY ») restent visibles. Avec `production` : elles sont
  masquées et **aucun texte « TODO-RAPHY » n'est visible** (`isProductionSite`, `isTodo()` dans `lib/site.ts`).
  Mentions légales et confidentialité n'en contiennent plus (session 5).
- **Hébergement** : Vercel, équipe « BSA » (`bsa-5ac2`), projet `bsa-site`, offre gratuite, fonctions à Paris
  (`cdg1`, `vercel.json`). Chaque push sur `main` déploie en production. **Adresse officielle : https://www.bsa-company.com**
  (depuis le 9 décembre 2026, DNS OVH `A 216.198.79.1` pour l'apex et www) ; `bsa-company.com` redirige en 308 vers
  www (réglage du domaine sur Vercel). `https://bsa-site-rho.vercel.app` sert le même build, non indexé. Bascule,
  valeurs DNS, retour arrière : `docs/migration-domaine.md`.
- **SEO** : `lib/seo.ts` (`pageMetadata()`), `app/sitemap.ts`, `app/robots.ts`, `app/manifest.ts`, hreflang
  FR/EN/x-default. Canoniques, hreflang, sitemap, Open Graph (`metadataBase`) et JSON-LD utilisent toujours
  `siteUrl` = `https://www.bsa-company.com` (`OFFICIAL_HOST`, `lib/site.ts`), quel que soit l'hôte.
  **Indexation réservée à www.bsa-company.com**, à deux niveaux : (1) au build, `isIndexable` = `isProductionSite`
  (ou `SITE_INDEXABLE=true`) → balise `robots` `index, follow` et `robots.txt` ouvert avec le sitemap ; sinon
  `noindex` et `Disallow: /` ; (2) selon l'hôte, `next.config.ts` (`headers()`, `missing: host`) pose
  `X-Robots-Tag: noindex, nofollow` sur **toute requête dont l'hôte n'est pas `www.bsa-company.com`** (le build de
  production est aussi servi par `bsa-site-rho.vercel.app` ; son `robots.txt` reste ouvert pour que ce `noindex`
  soit lu). Redirections 301 des URL de l'ancien site dans `next.config.ts` (`OLD_SITE_REDIRECTS`,
  `statusCode: 301`). Session 12 : `GOODIES_REDIRECTS` (301 de l'ancienne page Personnalisation, paramètres gardés) ;
  `images.remotePatterns` : `app.78-232-56-50.sslip.io` et `app.bsa-company.com` (photos du catalogue, affichées par
  `<img srcset>` sans l'optimiseur de Vercel).
- **Partie goodies : phase 1 / phase 2 (session 12)**. `PLATFORM_ON` = `BSA_API_URL` et `BSA_SITE_SECRET` posées
  (`lib/goodies/config.ts`, lu côté serveur seulement ; aucune variable `NEXT_PUBLIC_`). **Phase 1, en ligne** : aucune
  variable BSA_* sur Vercel ; le formulaire unique part vers le script Google (onglet « Demandes Entreprises ») ;
  catalogue en mode secours (les 8 objets du configurateur, pas de familles ni de fiches). **Phase 2** (lot 2, code
  écrit et testé avec la fausse plateforme `tests/mock-plateforme/`) : `/api/demande` envoie le logo puis la demande à
  la plateforme (signature HMAC, `lib/bsa/*` = copies exactes de l'annexe d'Isaac, zod/v3), le script Google sert de
  secours (401, 409, 5xx, plateforme injoignable, 2e « trop de demandes ») ; le catalogue (`lib/goodies/catalogue.ts`,
  « use cache », étiquette `catalogue`, 1 h) nourrit catalogue, familles, fiches, bandeau, configurateur et sitemap ;
  `/api/revalidate` (appel signé de la plateforme) invalide l'étiquette (`revalidateTag("catalogue", "max")`).
  Réglages : `ACHATS_PUBLISHED` faux, `ESPACE_CLIENT_URL` vide, `INTERLOCUTEUR` et `GUIDE_AUTHOR` null,
  `PRIVACY_NOTICE_VERSION` = date de mise en ligne, `GUIDES_PUBLISHED`, `OCCASION_REFS`, `ACHATS_DOCUMENTS`.
  Écarts imposés par Next 16 au code d'Isaac : pas d'export `runtime` (interdit avec Cache Components), `revalidateTag`
  avec son 2e argument, pas de `revalidate` / `dynamicParams` de segment (« use cache » + `cacheLife` à la place),
  `generateStaticParams` avec une valeur de remplacement quand le catalogue est vide.
- **Formulaires (session 4)** : route `app/api/formulaires/route.ts` (Node par défaut : avec Cache Components, l'export
  `runtime` est **interdit**) → script Google Apps Script du compte contact@ (`apps-script/Code.gs`, versionné **sans
  secret**) → Google Sheet « Demandes site BSA » (onglets Devis Sourcing / Devis Entreprises / One Shot), logos dans le
  dossier Drive privé « Logos devis site BSA », alerte e-mail. Variables `APPS_SCRIPT_URL` + `APPS_SCRIPT_SECRET`
  (Vercel, et `.env.local` non versionné) ; lues **au build** par les composants serveur (`formsServerMode()`) :
  absentes → **mode de secours** (e-mail pré-rempli, comportement d'avant). Mise en place : `docs/formulaires-mise-en-place.md`.
  Session 12 : le devis Entreprises devient le **formulaire unique** (`/api/demande`, type « demande » du script,
  onglet « Demandes Entreprises », dédoublonnage sur l'identifiant, logo joint à l'alerte s'il fait moins de 3 Mo ;
  l'onglet « Devis Entreprises » est gardé pour l'historique et n'est plus écrit). Devis Sourcing et One Shot : inchangés
  (même route `/api/formulaires`, mêmes onglets), ils n'iront jamais vers la plateforme.
- **Statistiques** : Vercel Web Analytics (sans cookie), `<Analytics />` dans le layout, rendu seulement si
  `NEXT_PUBLIC_VERCEL_ANALYTICS=1` (sinon son script répondrait 404 tant que Web Analytics n'est pas activé sur Vercel).
  **Activé le 4 décembre 2026** (Web Analytics + variable en Production seulement : rien sur les prévisualisations).
  Le script est servi depuis un chemin propre au projet (`/<identifiant>/script.js`, pages vues en
  `POST /<identifiant>/view`), pas depuis `/_vercel/insights/`. Les navigateurs automatisés (`navigator.webdriver`,
  « HeadlessChrome ») ne sont pas comptés : un test Playwright ne voit le `POST …/view` qu'avec
  `--disable-blink-features=AutomationControlled` et un user-agent normal.

## 3. Design system (session 2 — règles OBLIGATOIRES, à appliquer partout)

Historique : la DA « pochoir » (session 1) puis la DA « distribution B2B » (session 1 bis, inspirée du site de référence
étudié dans `docs/reference-all-aboutbrands.md` et `docs/captures/reference/`, **non versionnés**) sont validées dans
l'esprit. En session 2, le patron a refusé les fonds de couleur provisoires (marron, vert, dégradés colorés des cartes) :
les règles ci-dessous sont **précises et obligatoires**. Ne pas les réinterpréter ; si une règle pose problème, le
signaler. Elles sont codées dans `app/globals.css` (jetons `@theme`, utilitaires `type-*`, classes de composants).

**Seuils** : « mobile » = moins de 768 px ; « desktop » = à partir de 768 px (`md`) pour la typographie, les marges,
les espacements et les boutons. L'en-tête et le premier écran de l'accueil basculent en version desktop à 1024 px (`lg`).

### A1. Couleurs — aucune autre couleur autorisée

La palette Tailwind par défaut est supprimée (`--color-*: initial`) : `text-blue-500` ne produit plus rien.

| Jeton (`bg-…`, `text-…`) | Valeur | Usage |
|---|---|---|
| `noir` | `#0A0A0A` | textes principaux, boutons principaux, fonds sombres |
| `anthracite` | `#161616` | second fond sombre (cartes sur fond noir, emplacements photo sombres) |
| `gris-800` | `#262626` | survol des boutons noirs, filets sur fond sombre |
| `gris-600` | `#525252` | textes secondaires sur fond clair ; icônes des emplacements sombres |
| `gris-400` | `#A3A3A3` | textes secondaires sur fond sombre, icônes inactives (et des emplacements clairs) |
| `gris-300` | `#D4D4D4` | bordures des champs |
| `gris-200` | `#E5E5E5` | séparateurs, bordures de cartes |
| `gris-100` | `#F2F2F0` | sections alternées, emplacements photo clairs |
| `blanc-casse` | `#FAFAF8` | fond de page |
| `blanc` (alias `white`) | `#FFFFFF` | cartes, boutons sur fond sombre |
| `erreur` / `succes` | `#B42318` / `#1F7A4D` | **uniquement** les états de formulaire |

INTERDIT : violet, indigo, marron, vert, bleu, orange, rose, tout dégradé coloré. **Seule exception (session 12) : le
violet plein #4324A0 du logo BSA Company sur fond clair**, dans le fichier du logo lui-même ; aucun autre élément du
site (texte, bouton, lien, fond, bordure) n'utilise de violet. Seuls dégradés permis : les voiles
des photos (noir ou blanc, utilitaires `veil-*`, voir A11). Transparences dérivées autorisées quand la règle les prévoit (blanc à 6 %, noir à 4 %,
blanc à 40 %, blanc à 92 %, `rgba(250,250,248,.85)`).
Ambiances de section : `data-theme="clair" | "gris" | "blanc" | "sombre"` (variables `--bg`, `--fg`, `--fg-muted`,
`--line`, `--focus` ; utilitaires `text-fg`, `text-fg-muted`, `border-line`).

### A2. Emplacements photo — `components/visuals/media.tsx` + `lib/media.ts`

- Clair : fond `gris-100`, grain SVG à 3 % (classe `.grain`), icône `gris-400`. Sombre : fond `anthracite`, même
  grain, icône `gris-600`. **Aucun texte** « photo à venir ».
- Icônes (lucide) : épicerie salée `ShoppingBasket`, épicerie sucrée `Cookie`, boissons `CupSoda`, apéritif `Popcorn`,
  café et thé `Coffee`, hygiène `Droplets`, beauté `Sparkles`, entretien `SprayCan`, MDD `Tag`, One Shot `Zap`,
  camion `Truck` (premier écran Sourcing), pôles : `Stamp`, `PackageOpen`, `Laptop` ; produits du configurateur :
  `Coffee`, `Milk`, `Shirt`, `Jacket`, `ShoppingBag`, `Laptop`, `Mouse` ; cas d'usage : `UserPlus`, `CalendarDays`,
  `Gift`, `MonitorSmartphone`.
- Le **parent** porte le ratio de la photo ; `<Media>` le remplit. Dès que le fichier existe dans `public/images/`
  (nom donné par `docs/images-a-generer.md`), il est affiché par `next/image` (`sizes`, `placeholder="blur"` avec
  miniature générée au build par sharp) — sans toucher au code. Les 18 photos sont intégrées (session 2 bis) ; le
  fond uni reste dessous, en secours, et l'emplacement (grain + icône) revient si un fichier manque.
- Voiles et règles d'affichage des photos : A11.

### A3. Typographie — Bricolage Grotesque (titres) + IBM Plex Sans (texte), aucune autre police

| Utilitaire | Graisse | Mobile | Desktop | Approche |
|---|---|---|---|---|
| `type-h1` (premiers écrans, 3 lignes max) | 800 | 40 / 44 px | 72 / 76 px | −0,03 em |
| `type-h2` (titres de section) | 700 | 30 / 34 px | 44 / 48 px | −0,02 em |
| `type-h3` (cartes) | 600 | 19 / 24 px | 22 / 28 px | — |
| `type-lead` / `type-body` / `type-small` | 400 | 18 / 28 · 16 / 26 · 14 / 20 px | idem | — |
| `.eyebrow` (sur-titre) | 600 | 12 px, capitales, +0,12 em, trait 24 × 1 px | idem | gris 600 (gris 400 sur sombre) |

Paragraphes : 65 ch au maximum (règle de base sur `p`). Typographie française : espace insécable (U+00A0) avant
`? ! ; :`, dans « 48 h », « 9 h – 19 h », « 20 ans » (l'espace fine U+202F n'existe pas dans ces polices).
Ne pas utiliser `text-small`, etc. (conflit avec la fusion de classes) : toujours `type-*`.

### A4. Grille et espacements (base 8 px)

Conteneur `.container-bsa` : contenu de **1280 px** au maximum, marges latérales **20 px** (mobile) / **32 px**.
Entre deux sections : `--section-y` = 72 / 120 px (`.section-y`). Titre de section → contenu : `--head-gap` = 28 / 40 px
(`mt-(--head-gap)`). Points de rupture : 390 (référence mobile), 768 `md`, 1024 `lg`, 1280 `xl`, 1440 `2xl`.

### A5. Formes et effets

Arrondis : cartes **16 px** (`rounded-card`), boutons et champs **10 px** (`rounded-field`), pastilles **999 px**
(`rounded-pill`) ; encadrés cochés du premier écran de l'accueil 12 px (`rounded-box`). **Aucune ombre** par défaut.
Survol d'une carte (`.card-lift`) : `translateY(-4px)` + ombre `0 12px 32px rgba(0,0,0,.08)` ; l'image (`.card-zoom`)
passe à 1,04 en 600 ms. Bordure des cartes sur fond clair : 1 px `gris-200`. **Cartes photo** (`.card-photo`, rayons et
pôles) : pas de bordure ni d'ombre ; au survol, `translateY(-4px)` et zoom de la photo à 1,04 en 600 ms.

### A6. Boutons — `components/ui/button.tsx`

Hauteur **52 px** (mobile) / **48 px**, padding horizontal 22 px, texte 15 px 600, icône flèche 16 px (`arrow-slide`,
glisse de 4 px au survol). Variantes : `principal` (noir, survol gris 800), `secondaire` (contour noir 1 px, survol
fond noir), `principalSombre` (blanc, survol gris 200), `secondaireSombre` (contour blanc 40 %, survol 100 %).
Focus : anneau 2 px décalé de 2 px, couleur `--focus` de l'ambiance. Transitions 200 ms `cubic-bezier(0.2,0.8,0.2,1)`
(`ease-(--ease-bsa)`). Mobile : boutons des premiers écrans en pleine largeur, empilés, 12 px d'écart.
Tailles : `standard`, `compact` (44 px, bouton devis de l'en-tête mobile), `icone` (48 × 48).

### A7. En-tête et navigation — `components/layout/site-header.tsx`

Barre d'annonce 36 px (noir, 13 px, 3 arguments cochés) · en-tête 72 px (`blanc-casse`) · 2e ligne de menu 52 px.
Tout le bloc est **fixe**, avec un espaceur de même hauteur (`--header-total`) : condenser l'en-tête ne décale jamais
la page. Au-delà de 120 px de défilement vers le bas : barre d'annonce et 2e ligne masquées (250 ms), en-tête à
64 px, fond `rgba(250,250,248,.85)`, flou 12 px, bordure basse gris 200. Vers le haut : tout réapparaît.
Méga-menus : survol 120 ms, clic ou Entrée ; Échap ou 200 ms après la sortie de la souris ; panneau pleine largeur,
liens en 2 colonnes + carte mise en avant ; `aria-expanded`. Le panneau est dans le `li` (ordre du clavier) mais
positionné par rapport au bloc fixe : l'`overflow: hidden` de la 2e ligne ne le rogne pas. Lien de l'univers en cours
souligné (2 px, noir). Mobile : en-tête 60 px (menu, logo, bouton devis compact) ; menu plein écran en accordéon,
sélecteur [Sourcing | Entreprises] et FR/EN en haut, téléphone et « Demander un devis » en bas.
« Demander un devis » mène au formulaire de `/sourcing` dans l'univers Sourcing (rayon pré-sélectionné sur une page
rayon), ailleurs (accueil et pages légales) il ouvre la fenêtre « Vous êtes… » (session 14, § 10 quaterdecies). Session 12 : sur toutes les pages goodies (goodies, catalogue, familles,
fiches, Ma sélection, sur mesure, occasions, catalogue à vos couleurs, configurateur, guides),
`/entreprises?pole=logo#devis` (`isGoodiesPath()`, `lib/goodies/menu.ts`) ; les guides font partie de l'univers
Entreprises. « Ma sélection ({n}) » (à partir d'un objet, rendu dans le navigateur) puis « Espace client » (si
`ESPACE_CLIENT_URL`) juste avant le téléphone, même style (bouton secondaire) ; en mobile, en tête et en bas de la liste
Entreprises du menu. Vérifié de 1024 à 1440 px, FR et EN, avec « Ma sélection (12) » : aucun débordement.
Menu Entreprises (méga-menu, menu mobile, pied de page) : liste unique `ENTREPRISES_MENU` (`lib/goodies/menu.ts`),
13 liens dans l'ordre du cahier (14 avec « Achats et conformité ») ; pied de page : les liens 2 à 12, puis « Guides pour
les acheteurs », puis « Essayer avec mon logo ».

### A8. Animations

Apparition des sections : fondu + montée de 16 px, 500 ms, enfants décalés de 60 ms, une seule fois (attribut
`data-reveal` sur le parent). **Session 5** : rien n'est masqué par défaut (ni par le serveur, ni sans JavaScript, ni si
le script est lent) ; le script (`components/motion/reveal.tsx`) ne met en attente (`data-reveal-state="attente"`) que
les blocs encore sous l'écran ; seuil bas (`rootMargin` −10 % en bas, `threshold` 0) ; un bloc déjà au-dessus de
l'écran (saut « Fin », défilement rapide) est affiché sans animation ; l'arrivée par une ancre (#devis, #contact)
affiche tout de suite la section ciblée et ce qui la précède ; un bloc diffusé plus tard (Suspense) reste visible.
Vérifié (Playwright, 1440 et 390 px) : /sourcing#devis, /entreprises#devis, /#contact, /en/business#devis, « Fin »
puis « Début » sur l'accueil, /sourcing et /entreprises, sans JavaScript. Pas de parallaxe,
pas de gadget. `prefers-reduced-motion` : aucun déplacement, bandeau des marques en grille statique.

### A9. Mobile (390 px)

Zones tactiles ≥ 44 × 44 px (vérifié par script sur les 3 types de page). Barre fixe de devis
(`components/sourcing/mobile-quote-bar.tsx`, 64 px, fond blanc, bordure haute gris 200), visible après le premier écran
(`#premier-ecran`) ; la page réserve 64 px (+ zone de sécurité) en bas ; la bulle WhatsApp
n'apparaît jamais sur ces pages en mobile (session 14, `html[data-quote-bar-page]`) :
- accueil (session 14, `chooser`) : « Demander un devis » (fenêtre « Vous êtes… ») + WhatsApp ;
- `/sourcing` et pages rayons : « Demander un devis » (formulaire Sourcing, rayon pré-sélectionné) + WhatsApp ;
- `/entreprises` et pages pôles : « Demander un devis » (`/entreprises#devis`, pôle pré-coché) + bouton carré vers le
  configurateur (`/entreprises` et page Personnalisation) + WhatsApp ;
- configurateur : « Demander un devis pour ce pack » seul, **toujours visible** (`alwaysVisible`).
Aucun débordement horizontal (vérifié par script).

### A10. Rédaction

« 48 h » : **3 fois au maximum par page** — barre d'annonce, une mention dans le premier écran, étape 3 de « Comment
ça marche » (vérifié par script, menus masqués compris). Ailleurs : réseau d'usines, plus de 20 ans, MDD, un seul
interlocuteur, sans compte. Aucun chiffre inventé : uniquement ceux du § 1.

### A11. Photos, voiles et carte (session 2 bis — arbitrages du patron, prioritaires)

- **Voiles** (`components/visuals/media.tsx`, utilitaires `veil-*` de `globals.css`) : `haut` noir 55 % → 0 % (milieu) ·
  `gauche` noir 65 % → 0 % (à 60 % de la largeur) · `carte` noir 0 % (à 45 % de la hauteur) → **65 %** (bas ; 60 %
  jusqu'à la session 2 bis, +5 % en session 3 pour « Snacks & aperitif ») · `plein` noir
  75 % · `bas` noir 0 → 65 % · `blanc-haut` / `blanc-gauche` blanc 40 % → 0 % derrière un texte noir.
- **Premier écran de l'accueil** (`hero-split`) : deux panneaux de **50 % toujours** (plus d'élargissement au survol).
  Survol desktop : la photo du panneau survolé zoome à 1,04 (600 ms), l'autre reçoit un voile noir de 15 % (300 ms).
  Titre des panneaux : `clamp(44px, 4.4vw, 64px)`, 3 lignes max dès 1024 px. Sourcing : photo du camion, texte blanc
  dans le ciel, voile `haut`, boutons du fond sombre. Entreprises : photo NOVA, texte **noir** sur le mur, voile
  `blanc-haut`, boutons du fond clair (le secondaire reçoit un fond blanc à 92 % sur la photo). Cadrage `cover`,
  `object-position` 35 % / 50 % en bas. **Hauteur desktop** : au moins 100svh moins l'en-tête (640–880 px), **plus si
  la photo l'exige** (le mur clair n'occupe que 45 % de la photo Entreprises) : formule dans `hero-split.module.css`
  (titre de 2 lignes en FR, 3 en EN) — environ 760 px à 1024, 877 px à 1440, 1044 px à 1920. L'encadré coché du
  panneau Entreprises est masqué en desktop (il couvrirait le téléphone et le tapis de souris) ; celui du panneau
  Sourcing reste en bas, sur le sol (fond noir 55 % flouté). **Sous 768 px (session 14)** : deux blocs photo l'un
  sous l'autre, hauteur totale 100svh moins l'en-tête, 8 px d'écart, chacun un seul lien (titre court `hero.*.short`,
  voile noir dégradé 10 % → 25 % (45 %) → 53 % (début du texte) → 85 %, session 14 bis ; + 12 % derrière le texte,
  et, sous 360 px, second voile de 42 % calé sur le texte, session 15 bis). **De 768 à 1023 px** : panneaux empilés ; la photo 4:5
  entière porte le sur-titre et le titre, le reste suit sur le fond uni.
- **Premiers écrans /sourcing et /entreprises** (`ArtDirectedMedia`, `<picture>`) : photo 16:9 à partir de 1024 px
  (/entreprises : **1280 px** — de 1024 à 1279 px, le chapeau chevauche la pochette et le titre touche la doudoune,
  vérifié en FR et en EN en session 3), texte à gauche (voile `gauche` / `blanc-gauche`), chapeau
  limité à 26rem pour ne pas toucher le camion ni la doudoune. Les `<link rel="preload">` de ces photos sont rendus par
  le composant (et non plus émis par `preload()`) : un indice `preload()` arrivait aussi avec le préchargement (prefetch)
  d'une page liée et faisait télécharger la photo d'une autre page (vérifié : une seule image par largeur, LCP inchangé). En dessous : photo 4:5 entière avec le titre, le reste
  dessous (la consigne « 75 % sous 1024 px » laissait le logo BSA sous les boutons, voir § 10 bis).
- **Grille des rayons** (accueil et /sourcing, session 15, `rayons-grid.tsx`) : 9 cartes sans trou. Dès 1024 px, 5 puis
  4 cartes de 288 px de haut (grille de 20 colonnes, `col-span-4` / `col-span-5`), cadrage par carte (`OBJECT_POSITION`) ;
  de 768 à 1023 px, 3 × 3 carrées ; sous 768 px, 2 colonnes en 4:5 et la dernière carte en pleine largeur, 5:4, cadrée en
  haut. « Les autres rayons » : 2 colonnes, 5 dès 1024 px (10 cartes, aucune seule sur sa ligne). Un 10e rayon oblige à
  revoir ces deux grilles.
- **Cartes rayons et pôles** : titre BLANC en bas à gauche sur le voile `carte` (+ léger halo `.text-on-photo`), pas de
  bordure. Pôles (`components/entreprises/pole-cards.tsx`) : photo carrée (accueil) ou 4:5 (`/entreprises`), titre sur
  la photo, texte dessous ; chaque carte mène à la page de son pôle. Contraste mesuré en session 3 (pixels sous les
  glyphes, halo compris, 390 / 1024 / 1280 / 1440 px, FR et EN, accueil, /sourcing, /entreprises) : **5,41:1 au pire**.
- **Pages rayons** : photo carrée à droite (desktop, 50 %, arrondi 16 px), texte à gauche sur fond noir ; en mobile,
  photo 1:1 au-dessus du texte.
- **Bloc d'appel final sombre** (accueil, /sourcing, /entreprises) : photo du camion en gros plan, voile `plein` (75 %).
- **Chargement** : `preload` (Next 16, remplace `priority`) sur les photos des premiers écrans, chargement différé
  ailleurs. Textes alternatifs FR / EN dans `messages/*.json` → `images.*`.
- **Section « Un réseau international »** (session 9, 23 pays depuis la session 12, deux cartes depuis la session 13,
  `components/sourcing/network-section.tsx`, même section sur l'accueil — juste sous « Le groupe », sans marge haute en
  plus — et sur /sourcing, `id="reseau"`) : sur-titre « Notre réseau », titre « Un réseau international. » et texte
  au-dessus (720 px au plus, à gauche), puis **deux cartes** (`components/visuals/network-map.tsx`, `NetworkMaps`),
  32 px sous le texte (24 px sous 768 px), puis la liste. Carte A « Europe et Maghreb » (18 pays), carte B « Asie »
  (5 pays), chacune à sa propre échelle (§ 2). **Dès 1024 px** : côte à côte, A sur 7/12, B sur 5/12, 24 px d'écart,
  même hauteur : 43,75 % de la largeur du conteneur, **560 px** au plus (atteints à 1 344 px ; 420 px à 1 024 px ;
  choix de la session 13 : à 560 px, A occupe 93 % de sa largeur et B toute la sienne). **De 768 à 1023 px** : 6/12 et
  6/12, 360 px de haut. **Sous 768 px** : A puis B, pleine largeur, au rapport de leur cadre (1,224 et 1,134), 24 px
  d'écart. Sous chaque carte, à gauche, un intitulé en sur-titre (`.eyebrow`) : « Europe et Maghreb » / « Asie »
  (EN « Europe and North Africa » / « Asia »). 23 pays en `#0A0A0A`, autres pays `#E5E5E5`, frontières 0,5 px
  `#FAFAF8`, mer = fond de la section. Chine = territoire ADM0 « CHN » seul (Taïwan, Hong Kong, Macao gris).
  **Aucun nom écrit en permanence, aucun repère, trait ni numéro** (supprimés en session 13, avec
  `scripts/place-network-labels.mjs`). Survol souris ou toucher d'un pays (carte ou liste) : **pastille** de son nom
  sur sa carte (fond `#0A0A0A`, contour blanc 1 px, texte blanc IBM Plex Sans 600 13 / 16 px, arrondi complet,
  6 × 12 px), centrée au-dessus du point d'ancrage du pays (6 px), recalée vers l'intérieur pour ne jamais sortir de la
  carte, fondu de 200 ms (sans fondu avec `prefers-reduced-motion`), repositionnée si la carte change de taille ;
  contour blanc 2 px du pays et soulignement de son nom dans la liste ; un second toucher (sur lui ou ailleurs) la
  ferme. Liste : carré noir de 10 × 10 px + nom (14/20 px sous 768 px pour que « United Kingdom » tienne à 320 px,
  15/22 px au-dessus), 4 colonnes dès 1024 px (la 4e = l'Asie), 3 de 768 à 1023 px, 2 en dessous, remplies l'une
  après l'autre. Au défilement, les pays passent du gris au noir l'un après l'autre (40 ms, la France d'abord, la carte
  A puis la B) ; rien avec `prefers-reduced-motion` ni sans JavaScript. Chaque carte : `role="img"`, `aria-label`
  « Carte du réseau BSA en Europe et au Maghreb : 18 pays » / « Carte du réseau BSA en Asie : 5 pays » (EN « Map of
  BSA's network in Europe and North Africa: 18 countries » / « Map of BSA's network in Asia: 5 countries ») ; la liste
  reste la source accessible des noms. Contrôle : `tests/e2e/carte-reseau.mjs` (63 contrôles : 4 pages × 13 largeurs
  de 320 à 1920 px, FR et EN — mise en page, aucun pays coupé, marge ≥ 3 %, pastilles des 23 pays dans leur carte —,
  apparition, survol, toucher).

### Bandeau « Les marques que nous proposons » (partie C, revu en session 9) — `components/brands/`

Fond blanc, bordures haute et basse gris 200, 112 px au minimum, sur-titre centré. Les 22 logos s'affichent
**toujours dans leurs couleurs d'origine, à 100 %**, sur tous les écrans (seule exception à la palette A1, dans les
fichiers des logos) ; **aucun changement au survol** (la pause du défilement au survol reste). Plus de version
monochrome (`public/brands/mono/` et `scripts/generate-brand-mono.mjs` supprimés en session 9). Un logo doit rester
lisible sur le fond : si une version officielle est blanche ou trop claire, prendre la version officielle pour fond
clair de la même marque (source dans `docs/marques.md`) ; **ne jamais recolorer un logo de marque**. Fichiers : SVG en
priorité, sinon WebP ≤ 30 Ko (Ariel 17 Ko et Lipton 5 Ko, WebP sans perte). **Équilibrage par surface**
(`logoSize()` de `lib/brands.ts`) : jusqu'à 44 px de haut pour les emblèmes compacts, environ 28 px pour les logotypes
très larges, 160 px de large au maximum, correction `weight` à l'œil (réglée en session 5, inchangée). Espacés de
64 px ; boucle de 40 s, pause au survol, fondu de 80 px sur les bords ; mouvement réduit : grille statique (les 22
logos) ; dessous « Et des centaines d'autres marques. » (14 px). Même règle pour les logos des pages rayons. `alt`
« Logo Barilla », copie de boucle en `aria-hidden`. Sources et méthode : `docs/marques.md`.
Formulation obligatoire : « Les marques que nous proposons ». JAMAIS « partenaires », « distributeur officiel », « agréé ».

### Logo BSA Company (charte du 10 décembre 2026, intégrée en session 9)

- **Sources** : `brand/bsa-company-2026/` (`svg/`, `png/`, `icones/`, « A lire - quel fichier utiliser.txt » ; la
  « Fiche logo BSA Company.pdf », qui montre un prénom et une carte de visite d'exemple, est gardée **en local
  seulement** depuis la session 10 : retirée du dépôt, dans `.gitignore`). **Ne jamais modifier les fichiers officiels**. Seules exceptions, créées en session 9 :
  `svg/bsa-company-noir-petit.svg` et `svg/bsa-seul-noir.svg`, copies de `bsa-company-couleur-petit.svg` et
  `bsa-seul-couleur.svg` dont **seul le remplissage change** (dégradé → `#0A0A0A` plein, tracés identiques).
  Session 12 : `svg/bsa-company-violet-petit.svg` et `svg/bsa-seul-violet.svg`, copies des versions « couleur » dont
  seul le remplissage dégradé devient `#4324A0` plein (tracés identiques à ceux des versions noires, vérifié).
  L'ancien logo (« BSA » au pochoir dans un cadre) est dans `brand/archive-ancien-logo/` (non servi).
- **Règles de la charte** : marge vide de 2 jambages autour du logo (jambage = fût du B, 20,4 unités pour des
  capitales de 100 ; le `viewBox` en contient déjà 7,25) ; le mot COMPANY seulement au-dessus de 32 px de haut,
  sinon « BSA » seul (`bsa-seul-*`) ; sous 60 px, version « petite taille » (`*-petit`) ; jamais de cadre, d'ombre,
  de contour ni de déformation.
- **Sur le site** (décision de Raphy, session 12) : logo **VIOLET PLEIN #4324A0 sur fond clair** (couleur officielle de
  la charte, jamais le dégradé), **BLANC sur fond sombre** (pied de page, blocs sombres). **#4324A0 sert UNIQUEMENT au
  logo** : aucun autre élément du site (texte, bouton, lien, fond, bordure) n'utilise de violet. En-tête :
  `bsa-company-violet-petit.svg`, **40 px de haut dès 768 px, 34 px en mobile**, largeur automatique ; pied de page :
  `bsa-company-blanc-petit.svg`, 48 px. Grandes tailles (≥ 60 px) sur fond clair : `bsa-company-violet.svg` officiel ;
  sous 32 px : `bsa-seul-violet.svg`. Aucun en-tête n'est posé sur un fond sombre ou une photo. Composant
  `components/layout/logo.tsx` (`tone` : `violet` par défaut, `blanc` ; la hauteur seule est fixée par `className`).
  Vérifié en session 12 (`tests/e2e/logo-violet.mjs`, `tests/e2e/marge-logo.mjs`) : couleur rendue rgb(67, 36, 160),
  aucun filtre, net en Chromium et WebKit « iPhone 15 », marge de 2 jambages tenue de 375 à 1440 px.
- **Fichiers servis** (`public/brand/`), produits par `scripts/generate-logo-site.mjs` (`--svg` : seulement les SVG,
  sans toucher à l'image de partage) : `bsa-company-violet-petit.svg` et `bsa-company-blanc-petit.svg` optimisés par
  SVGO **sans toucher aux tracés** (`bsa-company-noir-petit.svg` n'est plus servi depuis la session 12) ;
  `bsa-company-couleur.png` (1 200 px, fond blanc) pour le JSON-LD Organization ; `public/og-image.png` (1 200 × 630,
  logo blanc de 260 px de haut sur `#0A0A0A`, ligne « Sourcing pour la grande distribution et équipement des
  entreprises » en IBM Plex Sans `#A3A3A3`).
- **Favicon et icônes** : fichiers officiels en couleur (`icones/`), copiés sans retouche : `app/icon.svg`,
  `app/favicon.ico`, `app/apple-icon.png`, `public/icone-192.png`, `public/icone-512.png` (manifest, sans icône
  « maskable » : le symbole sort de la zone de sécurité d'un masque rond).
- **`/assets/logo-bsa.jpg`** (ancien logo, signatures d'e-mail et modèles Brevo) : **on n'y touche pas** (décision de
  BSA, session 10).
- Pas de recherche factice : le sélecteur d'univers la remplace.

## 4. Composants

| Composant | Rôle |
|---|---|
| `components/ui/button.tsx` | Boutons (A6) |
| `components/ui/section-head.tsx` | Sur-titre + H2 + chapeau + lien « Voir tout → » (`data-reveal`) |
| `components/ui/accordion.tsx` | FAQ : une question ouverte à la fois, + → ×, hauteur en 250 ms, réponses `inert` fermées |
| `components/visuals/media.tsx` | Emplacement photo (A2) ; `lib/media.ts` détecte le fichier au build |
| `components/visuals/art-directed-media.tsx` | Photo de premier écran 16:9 / 4:5 (`<picture>`, préchargement par requête média) |
| `components/visuals/network-map.tsx` (+ `network-map-scope.tsx`, `network-map-data.ts`, `public/images/carte-reseau.svg`) | Deux cartes « Un réseau international » (Europe et Maghreb, Asie), pastilles et liste des 23 pays (A11) |
| `components/brands/*` | Bandeau des marques, logo d'une marque en couleurs (règle C) |
| `components/layout/quote-chooser.tsx` | Fenêtre « Vous êtes… » (`QuoteChooser`, dans le layout) et `QuoteChooserButton` qui l'ouvre (session 14) |
| `components/layout/logo.tsx` | Logo BSA Company, noir ou blanc, petite taille (§ 3, Logo) |
| `components/layout/*` | En-tête fixe (`site-header`), méga-menus (`mega-menu`), menu mobile en accordéon (`mobile-menu`), barre d'annonce, sélecteurs d'univers et de langue, pied de page, bulle WhatsApp |
| `components/home/*` | Accueil : `hero-split` (B1), `entreprises-poles`, `how-it-works` (accueil et Sourcing), `group-section`, `why-bsa`, `faq-section` (+ JSON-LD FAQPage), `final-cta` |
| `components/sourcing/*` | `sourcing-hero` (D1), `rayons-grid` (accueil et Sourcing), `mdd-section`, `oneshot-block`, `network-section` (« Un réseau international », accueil et Sourcing), `devis-section` (Sourcing et Entreprises) + `devis-form`, `mobile-quote-bar` (Sourcing, Entreprises, configurateur), `rayon-page` (partie E), `toy-brands` (« Les grandes marques de jouets », page Jouets seulement, session 15) |
| `components/entreprises/*` | Session 3 : `entreprises-hero`, `categories-band` (bandeau défilant en texte, même CSS que les marques), `pole-cards` (accueil, /entreprises, « les autres pôles »), `configurator-teaser` + `teaser-demo` (NOVA sur 4 produits, 2,5 s), `use-cases`, `entreprises-stats`, `devis-entreprises-form`, `pole-page` |
| `components/configurateur/*` | Configurateur : `logo-configurator` (état, mise en page, pack), `product-preview` (photo + logo sur son plan 3D, partagé avec la démo ; règles de netteté § 4), `use-crisp-logo` (logo déposé réduit à sa taille exacte), `parts` (bloc de réglages / accordéon, pastilles, interrupteur, zone de dépôt, champ quantité) |
| `components/goodies/*` | Session 12 : `blocs.tsx` (fil d'Ariane + BreadcrumbList, gabarits « simple » et « photo », carte objet et carte de secours, « Prix, quantités et délais », « Comment se passe une commande » en 6 étapes, appel final, ligne « Objet absent »), `formulaire-demande.tsx` (formulaire unique), `section-formulaire.tsx`, `page-goodies.tsx`, `page-occasion.tsx`, `page-guide.tsx`, `ma-selection.tsx`, `selection-button.tsx`, `selection-counter.tsx`, `objet-actions.tsx`, `apercu-logo.tsx` (logo posé sur la photo de la fiche), `origine.tsx` (`bsa:origine:v1`) |
| `lib/goodies/*` | `config.ts` (réglages, phase), `catalogue.ts` (lecture signée et cache), `format.ts`, `stockage.ts` (données du navigateur, § 0.3 du cahier), `menu.ts`, `conditions.ts` (`si` des textes), `familles.ts` (table du proxy), `placement.ts` (logo sur un objet du catalogue : cylindre, quad, rectangle) |
| `lib/demande/*`, `lib/bsa/*` | `regles.ts` (champs par type, validation partagée), `serveur.ts` (route `/api/demande`), `courriel.ts` (script Google : colonnes, objet, corps) ; `contract.ts`, `signature.ts`, `client.ts` : copies exactes de l'annexe d'Isaac |
| `components/legal/company-identity.tsx` | Identité légale de BSA (raison sociale, SARL, capital, siège, SIREN / RCS, TVA, téléphone, e-mail), partagée par les mentions légales et la confidentialité ; données dans `lib/site.ts` (`company`), aussi utilisées par le JSON-LD Organization de l'accueil (`organizationJsonLd()`, `lib/seo.ts`) |
| `components/ui/scoped-intl.tsx` | Fournit à un composant client ses seuls messages (`configurateur`, `devisEntreprises`…) sans alourdir les autres pages |
| `components/ui/form-styles.ts` | Classes partagées des formulaires (libellé, champ, pastille de choix) |
| `components/motion/*` | Lenis (`smooth-scroll`), apparitions (`reveal`), GSAP à la demande (`gsap`) |

**Formulaire unique de demande (session 12, cahier des pages B)** — `components/goodies/formulaire-demande.tsx`, POST
multipart sur `/api/demande` : 8 types (devis, catalogue à vos couleurs, échantillons, rappel, objet sur mesure,
dossier fournisseur, accès à l'espace client, question), champs par type (`lib/demande/regles.ts`, un champ absent est
retiré du DOM), sélecteur « Votre demande » sur /entreprises (`?type=`, `?pole=`, `?from=selection|configurateur|objet`,
ancien `?pack=` lu), résumé au-dessus du formulaire (Ma sélection, pack du configurateur, objet) et logo du
configurateur repris d'IndexedDB (« Votre logo sera joint à la demande. », « Retirer »), identifiant UUID gardé pour les
nouvelles tentatives, champ piège et 3 s minimum gardés, confirmations par type (« Demande reçue. »), états « Envoi… »,
« Vérifiez les champs signalés. », « Trop de demandes… » (Réessayer = 2e tentative → secours), erreur générale. Pages :
/entreprises (#devis), sur mesure (#demande), achats (#dossier), catalogue à vos couleurs (#formulaire), espace client
(#acces). Données du navigateur (aucun cookie) : `bsa:selection:v1` (localStorage, 50 lignes), `bsa:pack:v1`,
`bsa:objet:v1`, `bsa:origine:v1` (sessionStorage), logo dans IndexedDB `bsa-site` / `logo` / `courant` (version 2 de
la base ; gardé jusqu'à « Retirer », plus de limite de 24 h). Tests : `tests/e2e/demande.mjs` (49 contrôles, phase 1),
`tests/e2e/plateforme.mjs` (39, phase 2), `tests/e2e/goodies.mjs` (800 à 812 : F1, F2, F6, F7).

**Formulaires** (devis Sourcing, inscription One Shot ; le devis Entreprises jusqu'à la session 11) : schémas zod partagés navigateur / serveur
(`lib/devis/schema.ts`, `lib/devis/entreprises-schema.ts`, `lib/formulaires/oneshot-schema.ts` ; validation au moment
où l'on quitte un champ, puis à l'envoi) ; envoi isolé dans `lib/devis/submit.ts` (`submitDevis`,
`submitDevisEntreprises`, `submitOneShot`, un seul canal `sendRequest`) : POST `/api/formulaires` en mode serveur,
e-mail pré-rempli en mode de secours (ou si la route répond `fallback`). La route (`lib/formulaires/serveur.ts`)
revalide, met les libellés en français pour le Sheet (colonne « Langue » à part), préfixe d'une apostrophe toute valeur
commençant par `=`, `+`, `-`, `@`, et relaie vers Apps Script (12 s au plus ; le navigateur abandonne à 15 s).
Anti-spam sans captcha : champ piège `website` (rempli → « succès » sans rien enregistrer), 3 s au minimum entre
l'affichage et l'envoi (le navigateur attend, la route vérifie le temps mesuré par le navigateur), secret côté script.
États communs (`components/forms/form-feedback.tsx`) : bouton désactivé + roue + « Envoi… », succès qui remplace la
carte (titre focalisé, « Envoyer une autre demande » garde les coordonnées), erreur en `#B42318` + « Réessayer »
(réponses conservées), zone `aria-live` toujours présente. Logo du devis Entreprises
(`components/forms/logo-attachment.tsx`, `lib/formulaires/fichier.ts`) : 3 Mo, PNG JPG WEBP SVG PDF AI EPS, signature
vérifiée des deux côtés ; trop lourd → message, la demande part sans le fichier ; logo du configurateur pré-attaché
(IndexedDB, `lib/formulaires/logo-transfert.ts`) quand on arrive avec `?pack=`. Pré-sélection par l'URL, lue
dans un `Suspense` (pages statiques) :
- Sourcing : `/sourcing?rayon=boissons&type=mdd#devis` (`devisHref(rayon, type)`) ;
- Entreprises : `/entreprises?pole=tech#devis` (`devisEntreprisesHref(pole, pack)`) ; depuis le configurateur,
  `?pole=logo&pack=mug-face-50_tshirt-coeur-100` (produit-emplacement-quantité, `lib/configurateur/pack.ts`) pré-remplit
  « Produits souhaités et quantités » (et la colonne « Quantités (pack du configurateur) » du Sheet). Champs : Nom*,
  Société*, Fonction, E-mail*, Téléphone, Nombre de salariés* (5 tranches), Pôles concernés* (pastilles à choix
  multiple), Produits souhaités et quantités, Date de livraison souhaitée (session 4, `type="date"`, minimum posé au
  focus : `new Date()` au rendu casse le pré-rendu), Message (produits ou message obligatoires, 10 caractères au minimum
  à eux deux), Votre logo (mode serveur ; en mode de secours, note « joignez-le à l'e-mail »).
- One Shot (`components/sourcing/oneshot-form.tsx`, dans le bloc noir de /sourcing et de la page rayon One Shot) :
  E-mail*, Nom, Société, Enseigne, consentement* (lien Confidentialité), bouton blanc « M'inscrire » ; erreurs sur fond
  blanc (le rouge `#B42318` n'est pas lisible sur le noir).
- Tests : `npm run test:apps-script` (Code.gs en Node, services Google simulés : `tests/apps-script/fakes.mjs`),
  `npm run mock:apps-script` (faux Apps Script avec redirection 302 comme Google, modes succès / erreur / secret /
  délai / HTML), `tests/e2e/formulaires.mjs` (Playwright, 84 vérifications FR + EN, voir le guide),
  `tests/e2e/nettete-logo.mjs` (netteté du logo du configurateur, WebKit et Chromium « iPhone 15 », session 8).

### Configurateur « Votre logo partout » (session 3) — `/entreprises/votre-logo`

- **Confidentialité** : tout se passe dans le navigateur ; le logo n'est envoyé **que** s'il est joint à une demande
  (session 12 : copie dans IndexedDB `bsa-site` / `logo` / `courant`, rechargée à la visite suivante, effacée par
  « Retirer » ; un logo de plus de 3 Mo est réduit en PNG de 2 000 px dans le navigateur au moment de l'envoi). Fichier contrôlé (PNG, JPG, WEBP, SVG,
  10 Mo, signature réelle du fichier), lu par `URL.createObjectURL`, dessiné dans un canvas (`lib/configurateur/logo.ts`),
  affiché par des `<img>` (jamais de SVG injecté dans le DOM). Stockage de session (sur l'appareil, effacé à la fermeture
  de l'onglet) : réglages, quantités et copie du logo (1 200 px, 800 px si le stockage est plein ; session 8) pour les
  retrouver au retour sur la page.
- **Traitement canvas** : rasterisation (plus grand côté 1 200 px, SVG net), « Retirer le fond blanc » (quasi blanc peu
  saturé → transparent, fondu 215–240 ; activé d'office si le logo a un fond blanc opaque), marges transparentes
  retirées, recoloration Blanc / Noir, **encre** (luminance moyenne des pixels visibles hors blanc : foncée < 0,45,
  colorée si saturée, sinon claire).
- **Réalisme** (`lib/configurateur/produits.ts`) : chaque produit a un plan imprimable (toute la photo, ou plan 3D
  `perspective(<n>cqw) rotateX() rotateY() rotate()` pour la housse et le tapis, ajusté par moindres carrés sur les 4 coins
  détectés, écart ≤ 0,4 %) et des emplacements (zones en % du plan). Logo contenu et centré dans la zone, taille 60–140 %.
  Produits clairs : `multiply`, 0,95 ; sombres : `screen`, 0,9. En « Couleurs d'origine », un logo foncé
  passe en blanc sur un produit sombre, un logo clair passe en noir sur un produit pâle (mug, t-shirt, tote bag), avec une
  note sous les pastilles.
- **Netteté à l'écran (session 8, règles OBLIGATOIRES, `product-preview.tsx`)** : le logo est **un seul `<img>`** mis en
  page à sa taille d'affichage réelle (zone × taille, `logoLayout()` de `produits.ts`) ; fusion et opacité sur l'`<img>`
  elle-même ; **jamais** de `filter` CSS (WebKit le calcule à basse résolution : logo flou sur iPhone), **jamais**
  `transform: scale()` pour la taille, **jamais** d'agrandissement par transform, pas de `will-change`. Plans 3D :
  l'`<img>` porte le transform du plan (origine : centre du plan, en `cqw`), mise en page à 2× (`PLANE_RASTER`) puis
  réduite par ce transform. Logo déposé (bitmap) : réduit d'avance dans un canvas à sa taille exacte en pixels de
  l'écran (`use-crisp-logo.ts`, `resampleLogo()`, à partir de la version 1 200 px, jamais agrandi) : WebKit adoucit une
  image qu'il réduit lui-même fortement (1 200 px → 150 px). Mesure : `tests/e2e/nettete-logo.mjs` (§ 10 octies).
- **Image téléchargée** (`renderPreviewPng`, inchangée en session 8) : PNG à la taille de la photo (1254 px), sans
  filigrane, même matrice que le CSS (`DOMMatrix` ; perspective rendue par cellules de 1/48), même fusion, et un léger
  adoucissement d'impression fait dans le canvas (`PRINT_BLUR`, 0,3 px pour 640 px), absent de l'aperçu à l'écran.
- **Aperçu sans décalage** (session 4, `components/configurateur/preview-stage.tsx`) : un calque par produit (photo +
  logo ensemble) ; le nouveau produit ne s'affiche qu'une fois sa photo chargée **et décodée** (`onLoad` de next/image),
  fondu enchaîné de 200 ms, roue d'attente après 300 ms ; les 7 autres photos sont préchargées dès que la première est
  prête (même `sizes`), vignettes en `loading="eager"`. Vérifié en Fast 3G sans cache (clics et flèches rapides).
  La démo de /entreprises (`teaser-demo`) ne passe qu'à un produit dont la photo est prête.
- **Mise en page** : desktop, aperçu 60 % collant (sous l'en-tête déplié ou condensé, `html:has([data-condensed])`) +
  vignettes 72 px (groupe radio, flèches / Début / Fin) ; réglages 40 % en blocs séparés par 1 px gris 200 (logo, couleur +
  fond blanc, taille, emplacement, actions). Mobile : aperçu pleine largeur, vignettes en défilement aimanté, accordéon
  (« Votre logo » ouvert), barre fixe « Demander un devis pour ce pack ». Vue « Pack complet » : 8 produits, quantités
  0–99 999, total, devis pré-rempli (produits à quantité > 0 ; sinon le produit affiché, ou les 8 depuis la vue pack).
- **Accessibilité** : tout au clavier, libellés explicites, zone `aria-live` (« Logo chargé : … », « Produit : Mug »,
  couleur, emplacement, fond blanc, vue, téléchargement), texte alternatif dynamique de l'aperçu
  (« Aperçu : votre logo sur un mug blanc, emplacement Face »).
- **État vide** : logo d'exemple NOVA (`public/images/configurateur/logo-exemple-nova*.svg`, marque fictive) + bandeau
  « Exemple : déposez votre logo pour le voir à sa place ».
- **Nouvelle photo d'un produit** : remesurer sa zone (et son plan) dans `produits.ts` — voir `docs/images-a-generer.md` § D.
- **Mode catalogue (session 12, phase 2)** : la page lit `getCatalogue()` et passe les objets avec photo et zone
  d'impression ; sinon les 8 objets de secours, sans aucun changement (aperçu identique au pixel près, netteté WebKit
  inchangée). Objet du catalogue : photo `<img crossOrigin>` (srcset du contrat), logo posé par `lib/goodies/placement.ts`
  (formules du moteur de l'Atelier : cylindre rendu en canvas par colonnes alignées sur les pixels de l'écran, quad en
  `matrix3d`, rectangle « contain »), taille 60–110 % (`sizePct` = 0,9 × curseur), emplacement « Face » seul, passage
  automatique en blanc / noir par la luminance de la photo w480. `?objet=` présélectionne, `?reprendre=1` restaure le
  pack ; « Demander un devis pour ce pack » et « Recevoir ce pack en PDF à vos couleurs » écrivent `bsa:pack:v1`.

**21st.dev** : l'offre gratuite limite à 2 récupérations de code par jour (menu plein écran récupéré en session 1).

**Scripts** (`scripts/`) : `optimize-images.mjs <dossier>` (photos → WebP, voir `docs/images-a-generer.md`) ;
`generate-network-map.mjs` (régénère les deux cartes du réseau, sessions 9 et 13 ; dépendances de développement
`d3-geo`, `topojson-client`, `world-atlas`) ; `generate-logo-site.mjs` (fichiers du logo servis, image de partage, session 9 ;
`DOC_TOOLS` avec playwright, svgo et @fontsource/ibm-plex-sans) ; `generate-documentation.mjs` (documentation PDF de
passation, session 7, voir § 10 septies).

## 5. Structure des dossiers

```
app/
  [locale]/            layout racine, accueil, sourcing/ (+ [rayon]/), entreprises/ (+ [pole]/, votre-logo/), mentions-legales/, confidentialite/, not-found, [...rest]/
  api/formulaires/     route des formulaires (session 4)
  global-not-found.tsx globals.css sitemap.ts robots.ts manifest.ts icon.svg apple-icon.png favicon.ico
apps-script/           Code.gs (script Google du compte contact@, sans secret)
brand/bsa-company-2026/ sources du logo BSA Company (ne pas modifier) ; brand/archive-ancien-logo/ : ancien logo
components/            ui/, layout/, home/, sourcing/, entreprises/, configurateur/, forms/, legal/, brands/, visuals/, motion/
docs/                  images-a-generer.md, marques.md, formulaires-mise-en-place.md, migration-domaine.md, documentation/ (PDF de passation, session 7), captures/ (+ reference*, non versionné)
tests/                 apps-script.test.mjs, apps-script/ (faux services Google, faux serveur), e2e/ (Playwright)
scripts/               optimize-images.mjs, generate-network-map.mjs, generate-logo-site.mjs, generate-documentation.mjs
i18n/                  routing.ts, navigation.ts, request.ts
lib/                   site.ts, seo.ts, fonts.ts, rayons.ts (+ pôles), rayon-slugs.ts, pole-slugs.ts, brands.ts, media.ts, universe.ts, utils.ts, devis/, formulaires/, configurateur/
messages/              fr.json, en.json (tous les textes)
public/brands/         logos des marques en couleurs (sources : docs/marques.md)
public/brand/          logo BSA Company servi (SVG noir et blanc petite taille, PNG couleur du JSON-LD)
public/images/         photos optimisées (accueil/, sourcing/, entreprises/, rayons/, commun/, configurateur/)
public/assets/         logo-bsa.jpg de l'ancien site, gardé à la même adresse (signatures d'e-mail, modèles Brevo)
proxy.ts               langue (next-intl) + 404 des rayons, pôles, pages goodies et guides inconnus ; phase 2 : 404 / 308 des
                       familles et fiches
lib/bsa/, lib/goodies/, lib/demande/   plateforme BSA (contrat, signature, client), partie goodies, formulaire unique
components/goodies/    composants et pages de la partie goodies (session 12)
app/api/demande/, app/api/revalidate/  formulaire unique ; revalidation signée du catalogue (phase 2)
tests/mock-plateforme/ fausse plateforme BSA (tests du lot 2, jamais déployée)
```

## 6. Conventions de code

- TypeScript strict, zéro erreur `tsc`, `eslint` et console : `npx tsc --noEmit && npm run lint`
  (après l'ajout d'une route : `npx next typegen` pour régénérer les types de routes).
- **Tous les textes dans `messages/fr.json` et `messages/en.json`**. Composants client : namespaces
  `common`, `header`, `menu`, `rayons`, `poles`, `devis` (voir `CLIENT_NAMESPACES` dans le layout) ; les autres
  (`configurateur`, `demande`, `formulaires`, `selection`, `goodiesCommun.selection`…) sont fournis localement par
  `<ScopedIntl>` (chemins imbriqués possibles, ex. `configurateur.products`). Session 12 : textes du cahier d'Isaac dans
  `goodies`, `goodiesCommun`, `catalogue`, `fiche`, `selection`, `surMesure`, `occasions`, `achats`,
  `catalogueCouleurs`, `monEspace`, `guides`, `faqGoodies`, `demande` ; une question de FAQ peut porter `liens`
  (mots de la réponse rendus en liens, le JSON-LD garde le texte seul) et `si` (condition, `lib/goodies/conditions.ts`).
- **Images en chargement immédiat** : React ajoute un `<link rel="preload">` pour chaque `<img>` non différée ; quand une
  autre page précharge celle-ci, l'indice arrive sans être utilisé (avertissement « preloaded but not used »). Cartes
  et vignettes : `loading="eager"` + `fetchPriority="low"` ; photo principale d'une fiche : dans un `<picture>`.
- **Modules CSS** : tous importés aussi dans le layout (`brands`, `hero-split`, `network-map`) → une seule feuille commune.
  Sinon, quand Next précharge une page liée (prefetch), il précharge sa feuille propre sur la page courante qui ne
  l'utilise pas (« preloaded but not used », avertissement console). Ajouter tout nouveau module CSS au layout.
- Nombres affichés : `formatNumber()` (`lib/utils.ts`) remplace l'espace fine U+202F d'Intl par U+00A0.
- Composants serveur par défaut. Liens internes via `@/i18n/navigation` avec les chemins internes.
- Chaque section déclare son ambiance (`data-theme`). **Aucune couleur hors palette** (§ 3, A1).
- Accessibilité : AA minimum, clavier, `aria-*`, lien d'évitement, focus visible, zones tactiles ≥ 44 px.
- Images : chaque emplacement a un `data-image-slot` documenté dans `docs/images-a-generer.md`.
- Commits en français (`feat:`, `fix:`, `docs:`, `chore:`), identité git locale
  `bscompp <364440106+bscompp@users.noreply.github.com>`.

## 7. Commandes

```bash
npm run dev      # http://localhost:3000
npm run build    # toutes les pages sont statiques
npm run lint
npx tsc --noEmit
npm run test:apps-script   # tests de apps-script/Code.gs
npm run test:offres        # machine à offres : calculs, script, accès, PDF, mails (DOC_TOOLS pour lire le texte des PDF)
npm run mock:offres        # faux script Google des offres (port 4020)
npm run offres:mot-de-passe # choisit le mot de passe de /gestion (écrit dans .env.local)
```

## 8. Ne pas toucher (sans session dédiée)

Les DNS de `bsa-company.com` (zone OVH : seuls l'apex et `www` pointent vers Vercel, tout le reste sert aux e-mails,
à Brevo et à Google), les domaines déclarés sur Vercel, l'ancien site Netlify (à supprimer par BSA après une semaine
sans problème, au plus tôt le 16 décembre 2026) et les e-mails.

## 9. TODO-RAPHY (informations à fournir)

Réglés en session 5 : téléphone et WhatsApp, LinkedIn, mentions légales, confidentialité (identité, durées de
conservation). Restent **masqués sur www.bsa-company.com** (`NEXT_PUBLIC_SITE_ENV=production`, aucun « TODO » dans
le HTML ni à l'écran, vérifié en ligne sur les 38 URL le 9 décembre 2026) et visibles sur les prévisualisations :

- [ ] **Délais** de production et de livraison (FAQ Sourcing et Entreprises, pastille de l'étape 4 « Nous livrons »).
- [ ] **Quantités minimales** de commande (FAQ Sourcing et Entreprises).
- [ ] **Techniques de marquage** (broderie, sérigraphie, gravure… : FAQ Entreprises).
- [ ] **Fréquence de livraison des fournitures** (page Fournitures).
- [ ] **Autres réponses de FAQ** : documents fournis, logistique (Sourcing) ; livraison sur plusieurs sites,
      facturation (Entreprises). Exclues du JSON-LD FAQPage.
- [ ] **Logos officiels Apple et Samsung** (la page Tech n'affiche que du texte en attendant).

**Partie goodies (session 12)** : réponses attendues de Raphaël (tableau du cahier d'Isaac ; en attendant, le site
affiche exactement le texte de secours, souvent « Sur devis » / « Prix sur devis », et ne publie aucun chiffre) :
1 prix « à partir de » et paliers · 2 délais types · 3 minimums de commande · 4 techniques de marquage par objet
(tableau `TECHNIQUES` de `page-goodies.tsx`) · 5 échantillon (gratuit ou payant, délai) · 6 BAT (qui l'envoie, délai) ·
7 délai de réponse à une demande · 8 documents fournisseur et leurs dates (`ACHATS_DOCUMENTS`) · 9 conditions de
paiement (`ACHATS_PAIEMENT`, puis `ACHATS_PUBLISHED = true`) · 10 livraison sur plusieurs adresses · 11 références
clients citables · 12 nom de l'interlocuteur (`INTERLOCUTEUR`) · 13 dates limites de commande pour décembre ·
14 objets à publier en premier, doudoune · 15 auteur des guides (`GUIDE_AUTHOR`). Prix, minimums et délais viennent
du catalogue de la plateforme, objet par objet (jamais écrits dans le code).

À valider (pas de « TODO-RAPHY » à l'écran) :

- [ ] Paragraphe **« Propriété intellectuelle »** des mentions légales : le texte du brief de la session 5 était tronqué
      (« les contenus du site (textesers présentés… ») ; première phrase reconstituée (« Les contenus du site (textes,
      visuels, logo et identité graphique de BSA) sont la propriété de BSA… »), le reste est celui du brief.
- [ ] Classement des **marques par rayon** (`lib/brands.ts`, `docs/marques.md`) ; logo **Lipton** vectorisé depuis un
      PNG de 102 × 128 (à remplacer par le SVG officiel si BSA l'obtient).
- [ ] **Textes** Sourcing (étapes MDD, bloc One Shot, types de produits par rayon, « Comment ça marche ») et Entreprises
      (premier écran, catégories du bandeau, cas d'usage, étapes, garanties du devis, pages pôles) ; nom de marque
      éventuel de l'activité Entreprises.
- [ ] **Hauteur du premier écran de l'accueil** en desktop (plus haute que l'écran pour garder le texte au-dessus des
      produits NOVA, § 10 bis) — ou une photo Entreprises 4:5 avec plus de mur en haut.
- [ ] Salons, actualités, promotions par période (sections de la référence non reprises faute de contenu).
- [x] **Photos à l'ancien logo** : remplacées en session 11 par les versions au nouveau logo fournies par BSA
      (`docs/images-a-generer.md`).

## 10. État à la fin de la session 2 (3 décembre 2026)

- **Design system strict** (§ 3) appliqué partout : palette noir/blanc/gris uniquement (palette Tailwind supprimée),
  échelle typographique exacte, grille 1280 px, boutons, en-tête fixe qui se condense, méga-menus, menu mobile en
  accordéon, apparitions au défilement, mouvement réduit.
- **Accueil corrigé** (partie B) : premier écran en deux panneaux unis (noir / gris 100, grain), grille des rayons et
  pôles Entreprises en emplacements clairs avec icônes, bandeau des marques à la place de « BSA en bref », « 48 h »
  limité à 3 mentions.
- **Bandeau des marques** (partie C) : 21 logos officiels sur 22 (Pringles manquant), sources dans `docs/marques.md`.
- **/sourcing complet** (partie D) dans l'ordre demandé, formulaire de devis sans compte (zod + `submitDevis`, envoi
  par e-mail pré-rempli), FAQ Sourcing + JSON-LD FAQPage, barre fixe de devis en mobile.
- **10 pages rayons** FR + EN aux URL localisées (partie E), fil d'Ariane + JSON-LD BreadcrumbList, métadonnées
  propres, sitemap (28 URL au total), méga-menu, pied de page ; rayon inconnu → 404.
- Vérifications (scripts Playwright, 1440 et 390 px) : aucune erreur console, aucun débordement horizontal, H1 en
  3 lignes au plus, « 48 h » ≤ 3 par page (FR et EN), zones tactiles ≥ 44 px, méga-menus (120 / 200 ms, clavier),
  en-tête condensé (72 → 64 px), pré-sélection du formulaire par l'URL, changement de langue des pages rayons.
- Captures : `docs/captures/session-2/` (accueil, /sourcing, page rayon ; 1440 et 390 px ; vue et pleine page).
- Lighthouse (URL Vercel, 3 décembre 2026, mobile) — performance / accessibilité / bonnes pratiques / SEO :
  accueil **96** / 100 / 100 / 69 · /sourcing **95** / 100 / 100 / 69 · page rayon **97** / 100 / 100 / 69
  (EN : 96) · /en/business **98** / 100 / 100 / 69. Desktop (accueil) : 100 / 100 / 100 / 69. CLS 0 partout.
  SEO 69 = uniquement le `noindex` volontaire de la prévisualisation (`is-crawlable`).

## 10 bis. État à la fin de la session 2 bis (4 décembre 2026)

- **Arbitrages appliqués** : panneaux de l'accueil à 50 % fixes (zoom + voile 15 % au survol), titre `clamp(44px,
  4.4vw, 64px)` ; carte de chiffres de /sourcing en lignes en mobile ; `logo-bsa/` dans `.gitignore` ;
  `NEXT_PUBLIC_SITE_ENV` (FAQ et mentions légales sans « TODO-RAPHY » en production).
- **18 photos intégrées** (WebP qualité 82, 46 à 201 Ko, `scripts/optimize-images.mjs`), voiles et cadrages de A11,
  textes alternatifs FR / EN. Vérifications (scripts Playwright) : géométrie du premier écran de 1024 à 1920 px en FR
  et EN (texte au-dessus de la doudoune et du logo BSA, téléphone, gourde, tapis et camion entiers) ; contraste réel
  de chaque texte posé sur une photo (texte masqué, fond capturé, pire pixel) : tous ≥ AA, sauf « Snacks & aperitif »
  (EN, 1024 px, titre de carte sur 2 lignes) à 4,49:1.
- **Écarts assumés** (géométrie des photos) : hauteur des panneaux desktop au-delà de 100svh ; encadré coché du panneau
  Entreprises masqué en desktop ; /sourcing et /entreprises en version empilée 4:5 sous 1024 / 1280 px (au lieu du
  cadrage 16:9 à 75 %). En anglais, entre 1024 et 1152 px, le bas des boutons du panneau Entreprises (opaques) frôle le
  col de la doudoune.
- **Carte de l'Europe** à la place du globe (cobe désinstallé), 8 pays validés, textes mis à jour partout (FR / EN).
- **Marques** : Pringles ajouté (22 logos), Lindt en SVG (Brandfetch, téléchargés manuellement par BSA).
- Captures : `docs/captures/session-2-bis/` (accueil, /sourcing, 2 pages rayons ; 1440 et 390 px, pleine page, JPEG).
- Lighthouse (URL Vercel, 4 décembre 2026, mobile, 2e passage une fois les variantes d'image générées) —
  performance / accessibilité / bonnes pratiques / SEO : accueil **94** / 100 / 100 / 69 · page rayon Apéritif
  **96** / 100 / 100 / 69 · /sourcing **89** / 100 / 100 / 69, mesuré avant le correctif `c94fe28` (la photo 4:5 mobile
  était téléchargée deux fois ; en local, une seule image de 36 Ko désormais). Nouvelle mesure de /sourcing impossible
  ensuite : le pare-feu Vercel a soumis le poste de travail à son défi anti-robots (403) après les mesures répétées.
  CLS 0 partout ; SEO 69 = `noindex` volontaire de la prévisualisation. LCP mobile = photo du premier écran (≈ 2,8 à
  3,7 s) : les polices (115 Ko) restent le principal poste réseau avant elle.
- Le HTML de l'accueil et de /sourcing était passé de 26 à 69 Ko compressés avec la carte inlinée (tracés dupliqués
  dans le HTML et la charge RSC) : les tracés sont maintenant dans `public/images/carte-europe.svg` (36 Ko de HTML).

## 10 ter. État à la fin de la session 3 (4 décembre 2026)

- **§ 0** : voile `carte` à 65 % (au lieu de 60 %) ; contraste des titres sur photo ≥ 5,41:1 partout (voir A11).
- **/entreprises** complet (FR / EN) dans l'ordre du brief : premier écran (bloc « Bientôt » supprimé), bandeau de
  catégories, 3 pôles en cartes 4:5, teaser noir du configurateur avec démonstration NOVA, cas d'usage, chiffres,
  « Comment ça marche » en 4 étapes, devis Entreprises (#devis), FAQ + JSON-LD (sans les réponses TODO), appel final.
- **Configurateur** `/entreprises/votre-logo` (voir § 4) avec les 8 photos livrées le 4 décembre (originaux intacts),
  zones mesurées, perspective de la housse et du tapis ; testé avec les SVG noir et blanc de BSA.
- **3 pages pôles** FR / EN (fil d'Ariane + JSON-LD BreadcrumbList, métadonnées, appel au devis avec pôle pré-coché,
  les 2 autres pôles). Méga-menu, menu mobile, pied de page et sitemap (36 URL) mis à jour ; pôle inconnu → 404.
- Vérifications (scripts Playwright, Chrome, 1440 et 390 px) : aucune erreur ni aucun avertissement console (15 pages ×
  2 largeurs), aucun débordement horizontal, zones tactiles ≥ 44 px, H1 ≤ 3 lignes, « 48 h » ≤ 3 (1 seule, la barre
  d'annonce), dépôt valide / invalide (format, faux PNG, 11 Mo), produits au clavier, couleur, taille, emplacement,
  téléchargement, quantités (bornées à 99 999), pré-remplissage du devis, retour sur la page.
- Captures : `docs/captures/session-3/` (/entreprises, configurateur vide / avec le logo BSA / pack, page pôle ;
  1440 et 390 px, vue et pleine page).
- Lighthouse (URL Vercel, 4 décembre 2026, mobile, après génération des variantes d'image) — performance /
  accessibilité / bonnes pratiques / SEO : /entreprises **94** / 100 / 100 / 69 (LCP 3,0 s) · configurateur **95** /
  100 / 100 / 69 (LCP 2,9 s). CLS 0, TBT 10 ms. SEO 69 = uniquement le `noindex` volontaire (`is-crawlable`).
  En local (`next start`), les mêmes pages font 86 à 89 : compter environ 5 points de moins qu'en production.

## 10 quater. État à la fin de la session 4 (4 décembre 2026)

- **Partie 0** : configurateur sans décalage photo / logo (calques, photo décodée avant affichage, fondu de 200 ms,
  préchargement). Sonde Playwright (Fast 3G, cache désactivé, clics et flèches rapides, 1440 et 390 px, FR et EN) :
  152 images fautives avant, **0** après (dev et `next start`).
- **Formulaires → Google Sheet** (§ 2 et § 4) : **en service depuis le 4 décembre 2026**. Sheet et script mis en place
  par BSA sur le compte contact@ ; `APPS_SCRIPT_URL` et `APPS_SCRIPT_SECRET` posées sur Vercel (Production + Preview,
  Sensitive), production redéployée. Test réel depuis l'URL Vercel (Playwright) : devis Sourcing FR, devis Entreprises
  EN avec le logo BSA en SVG (fichier dans Drive, lien dans le Sheet et l'alerte), devis Entreprises avec un fichier de
  4 Mo (message affiché, demande partie sans le fichier), inscription One Shot : état de succès, `{ok:true}` du script,
  ligne dans le bon onglet, alerte reçue sur contact@ (lignes « TEST – à supprimer » à effacer). Premier essai refusé
  (« secret ») : la propriété `SECRET` du script ne correspondait pas, corrigée par BSA sans redéploiement.
  Tests : 19 tests de `Code.gs` en
  Node, 84 vérifications Playwright (3 formulaires, FR et EN : succès, erreur + Réessayer, champ piège, secret faux,
  délai dépassé, réponse HTML, fichier valide / trop lourd / faux PNG, logo pré-attaché depuis le configurateur, mode
  de secours, One Shot empilé à 390 px).
- **Confidentialité** FR / EN rédigée (TODO-RAPHY : identité, durées de conservation). Lien du pied de page corrigé.
- **Statistiques** sans cookie **en service** : Web Analytics activé par BSA sur Vercel, `NEXT_PUBLIC_VERCEL_ANALYTICS=1`
  (Production). Vérifié sur le déploiement en ligne : script chargé (200), page vue envoyée (200), aucune erreur console.
- **Relecture FR / EN** de tous les textes (anglais moins calqué sur le français : « get back to you », « Custom
  merchandise » pour le pôle Personnalisation, « Sourcing overview »…). Titres imposés des formulaires conservés.
- **Migration préparée** (rien touché) : inventaire de l'ancien site (Netlify) et de la zone DNS (OVH, e-mails Google
  Workspace, Brevo sur `magasins.`), redirections 301 dans `next.config.ts`, checklist `docs/migration-domaine.md`.
- Vérifications (`next start`, Chrome) : 20 pages × 1440 / 390 px sans erreur ni avertissement console, sans
  débordement ; redirections 301 ; zéro erreur TypeScript / ESLint.
- Captures : `docs/captures/session-4/` (One Shot, erreurs, devis Entreprises avec logo, bouton d'envoi, succès,
  Confidentialité ; 1440 et 390 px).
- Lighthouse (URL Vercel, 4 décembre 2026, mobile, une mesure par page) — performance / accessibilité / bonnes
  pratiques / SEO : accueil **94** / 100 / 100 / 69 (LCP 3,1 s) · /sourcing **92** / 100 / 100 / 69 (LCP 3,3 s) ·
  /entreprises **98** / 100 / 100 / 69 (LCP 2,3 s). CLS 0, TBT ≤ 10 ms. SEO 69 = uniquement le `noindex` volontaire.

## 10 quinquies. État à la fin de la session 5 (9 décembre 2026) — corrections avant la mise en ligne

- **Téléphone** 07 44 79 32 41 (+33 7 44 79 32 41 en anglais) partout, ancien numéro introuvable dans le code et les
  pages ; **WhatsApp** sur ce numéro (bulle, pied de page, bloc contact, barre de devis mobile) avec message pré-rempli
  FR / EN, nouvel onglet. **LinkedIn** officiel (pied de page, bloc contact, `sameAs`).
- **Mentions légales** complètes FR / EN (éditeur BSA / BSA GROUP, SARL au capital de 163 640 €, siège à Créteil,
  SIREN, RCS, TVA, directeur de la publication, hébergeur Vercel Inc. avec l'adresse de vercel.com/legal, propriété
  intellectuelle, données personnelles) ; **confidentialité** complète (responsable du traitement, durées de
  conservation, désinscription One Shot) ; **JSON-LD Organization** sur l'accueil.
- **Titre de l'accueil** : « Équipez vos salariés et faites-leur plaisir. » (2 lignes de 1024 à 1920 px, texte au-dessus
  des produits NOVA ; « faites-leur » insécable) ; EN inchangé (« Equip and delight your people. », naturel).
- **Bandeau des marques** : logos monochromes `#1A1A1A` à réserves ajourées, couleur au survol, équilibrage par surface
  (§ 3, partie C) ; Haribo en SVG vectoriel ; grille du mouvement réduit corrigée (la rangée ne passait pas à la ligne).
- **Carte** élargie aux pays baltes et à la Pologne, étiquette « Lituanie » au-dessus du pays ; 8 pays noirs en fin
  d'animation (vérifié).
- **Bloc One Shot** : photo de la palette à droite (45 %, ≥ 1024 px), au-dessus du formulaire en 16:9 dessous. Écart
  assumé : avec une photo à 45 %, le formulaire ne peut garder ses 768 px ; il occupe la colonne de gauche (≈ 590 px à
  1440 px) et ses champs passent sur une colonne quand elle fait moins de 512 px (1024–1279 px).
- **Apparitions au défilement** fiables (§ 3, A8).
- Pages rayons et pôles : `export const instant = false` (avertissement de développement des navigations instantanées,
  sans effet sur le rendu).
- Vérifications (`next start`, `NEXT_PUBLIC_SITE_ENV=production`, Chrome) : 38 URL × 1440 / 390 px, aucune erreur ni
  aucun avertissement console, aucun débordement, aucun « 09 70… » ni « TODO » dans le HTML ou le texte visible, liens
  `tel:`, WhatsApp et LinkedIn corrects ; zéro erreur TypeScript / ESLint.
- Captures : `docs/captures/session-5/` (bandeau des marques 1440 / 390, survol, les 22 logos ; carte ; One Shot).
- Lighthouse (URL Vercel, 9 décembre 2026, mobile, une mesure par page) — performance / accessibilité / bonnes
  pratiques / SEO : accueil **90** / 100 / 100 / 69 (LCP 3,5 s) · /sourcing **93** / 100 / 100 / 69 (LCP 3,2 s) ·
  /entreprises **91** / 100 / 100 / 69 (LCP 3,5 s). CLS 0, TBT ≤ 10 ms. Logos : 4 SVG monochromes (15 Ko) chargés en
  mobile, aucun logo couleur. SEO 69 = uniquement le `noindex` volontaire.

## 10 sexies. État à la fin de la session 6 (9 décembre 2026) — mise en ligne sur www.bsa-company.com

- **Bascule DNS** faite par BSA (OVH : `bsa-company.com` A et `www` A → `216.198.79.1`, TTL 300 s ; MX Google,
  SPF / DKIM / DMARC et délégation `magasins` vers Brevo intacts). Sur Vercel : `www.bsa-company.com` domaine de
  production, `bsa-company.com` en redirection 308 vers www, `bsa-site-rho.vercel.app` gardé.
- **Code** : adresse officielle `https://www.bsa-company.com` (`OFFICIAL_HOST`, `siteUrl`) ; indexation au build liée
  à `NEXT_PUBLIC_SITE_ENV=production` ; `X-Robots-Tag: noindex, nofollow` sur tout autre hôte (`next.config.ts`) ;
  directive `Host` retirée du `robots.txt` (non standard). `NEXT_PUBLIC_SITE_ENV=production` posée sur Vercel
  (Production seulement, par le MCP Vercel), production redéployée par le push.
- **Contrôles en ligne** : www → 200 ; apex et `http://` → 308 vers `https://www.bsa-company.com` ; anciennes URL → 301
  (2 sauts depuis l'apex) ; `robots.txt` ouvert avec `Sitemap: https://www.bsa-company.com/sitemap.xml` ; sitemap de
  38 URL en www ; sur les 38 pages : 200, canonique = l'URL de la page, hreflang / `og:url` / JSON-LD en www,
  `index, follow`, aucun `X-Robots-Tag`, aucun « TODO » (HTML et texte visible) ; `bsa-site-rho.vercel.app` :
  `X-Robots-Tag: noindex, nofollow` (pages, `robots.txt`, sitemap). Navigateur (Chrome, 38 URL × 1440 / 390 px) :
  aucune erreur ni aucun avertissement console, aucune réponse en erreur, aucun débordement. Un envoi One Shot réel
  (« TEST – à supprimer », `test-a-supprimer@example.com`) : `{ok:true}`, succès affiché, alerte reçue sur contact@.
  Statistiques : `script.js` et `POST …/view` en 200 sur www.
- Lighthouse 13.7 (CLI, mobile simulé, www.bsa-company.com, 9 décembre 2026, une mesure par page) — performance /
  accessibilité / bonnes pratiques / SEO : accueil **100** / 100 / 100 / **100** · /sourcing **100** / 100 / 100 /
  **100** · /entreprises **100** / 100 / 100 / **100** (LCP 1,5 s, CLS 0, TBT ≤ 30 ms). Les mesures des sessions
  précédentes (URL Vercel) ne sont pas directement comparables (autre version de Lighthouse, autre domaine).

## 10 septies. Session 7 (9 décembre 2026) — documentation PDF de passation

- **Documentation** : `docs/documentation/Documentation site BSA.pdf` (version 1.0, 9 décembre 2026, auteur Acher
  Derhy ; A4, 121 pages, 3,3 Mo, donc versionnée : la limite fixée était 5 Mo). Destinée à une personne qui reprend le
  site sans historique : vue d'ensemble et plan des 38 URL, schéma de l'architecture, comptes et accès, fonctionnement
  technique, formulaires, 11 procédures pas à pas (texte, photo, déploiement, Instant Rollback, marque, produit du
  configurateur, destinataire des alertes, secret partagé et redéploiement du script, TODO-RAPHY, local, DNS),
  dépannage, passation et contrôles réguliers, annexes (arborescence complète + code intégral des fichiers clés).
- **Sources** : `docs/documentation/contenu.html` (parties 1 à 7, rédigées à la main) et `style.css` (A4, marges
  20 mm, IBM Plex Sans 10,5 pt, titres Bricolage Grotesque, code IBM Plex Mono 8,5 pt sur `#F2F2F0`, noir et blanc).
  `documentation-site-bsa.html` et le PDF sont **générés** : ne pas les modifier à la main.
- **Régénérer** (après une modification du contenu ou du code repris en annexe) : Playwright, pdfjs-dist et les
  polices @fontsource ne sont pas des dépendances du projet, ils sont chargés depuis `DOC_TOOLS` (commande
  d'installation dans l'en-tête de `scripts/generate-documentation.mjs`), Chrome installé requis :
  `DOC_TOOLS=~/outils-doc node scripts/generate-documentation.mjs`. Le script construit le sommaire (numéros de page
  calculés en deux passes à partir des destinations du PDF, liens cliquables, signets), pose l'en-tête « BSA –
  Documentation site » et les numéros de page (`@page`), contrôle l'absence de secret dans le HTML puis dans le texte
  extrait du PDF (`AKfycb`, `APPS_SCRIPT_SECRET=`, URL Apps Script / Sheet / Drive, clés d'API, jetons, chaînes à
  forte entropie ; arrêt si une chaîne est trouvée), les pages vides et les débordements, et affiche le nombre de
  pages et la taille. **Jamais de secret dans le contenu** : noms des variables et lieu de stockage seulement (le PDF
  est public, comme le dépôt).
- **Contrôles faits** : grep anti-secret sur le HTML et sur le texte extrait du PDF (0 occurrence ; les seules
  chaînes « eyJ » du HTML sont dans les données base64 des polices) ; aucune page vide, aucun débordement ; revue
  visuelle des pages (couverture, sommaire, tableaux, schéma, procédures, annexes). Captures :
  `docs/captures/session-7/` (couverture, sommaire, procédure 5.8, annexe `Code.gs`).
- **Search Console** : propriété Domaine `bsa-company.com` validée le 9 décembre 2026 (compte contact@).
- **Points signalés dans le PDF** (partie 7) : clé d'API 21st.dev à régénérer, double authentification à vérifier
  sur Vercel, GitHub, Google et OVH ; l'offre gratuite de Vercel (Hobby) est prévue pour un usage non commercial
  (à vérifier avec BSA, l'offre Pro permettrait aussi d'inviter des membres et de revenir à n'importe quel
  déploiement) ; les prévisualisations écrivent dans le vrai Google Sheet (variables `APPS_SCRIPT_*` en Preview).

## 10 octies. Session 8 (17 décembre 2026) — logo flou dans le configurateur sur iPhone

- **Cause confirmée** : le `filter: blur(0.3px)` du calque du logo. WebKit le calcule à basse résolution : sur le site
  en ligne (Playwright WebKit et Chromium, profil « iPhone 15 », DPR 3), la variance du laplacien du logo en WebKit
  valait 0,28 à 0,65 fois celle de Chromium (médiane 0,51), sur les 8 produits, NOVA et PNG, 100 et 140 %. En retirant
  ce seul filtre dans la page (mug, 100 %) : WebKit 13,9 → 491,6 (Chromium sans filtre : 495,5). Fusion et opacité ne
  floutent pas ; `transform: scale()` n'a qu'un effet faible (370 contre 395 à 140 %).
- **Corrections** (§ 4, « Netteté à l'écran ») : `product-preview.tsx` (un seul `<img>`, sans filtre ni `scale`),
  `logoLayout()` et `PLANE_RASTER` (`produits.ts`), `use-crisp-logo.ts` + `resampleLogo()` (logo déposé réduit à sa
  taille exacte : sans cela, WebKit restait à 0,62–0,67 fois Chromium pour un PNG de 1 200 px sur la zone « cœur » à
  140 %), copie de session à 1 200 px (`logo-configurator.tsx`, `snapshotLogo()`). Démo de /entreprises corrigée par le
  même composant. Image téléchargée et pack inchangés (PNG téléchargé identique au pixel près, en ligne contre corrigé).
- **Mesures** (`tests/e2e/nettete-logo.mjs`, résultats et planches dans `docs/captures/session-8/avant/` et `apres/`,
  comparaison `comparaison-webkit-avant-apres.png`) : netteté WebKit multipliée par 7 à 78 ; rapport WebKit / Chromium
  de 0,84 à 3,73 (médiane 1,06 ; démo NOVA 0,49 → 1,00) ; WebKit ≥ Chromium dans 19 cas sur 32 (plans 3D : 1,07 à
  3,73) ; les 13 autres, tous sur des produits à plat, entre 0,84 et 0,99 (0,87 à 0,99 sans l'effet du contraste) :
  lissage propre à chaque moteur — un décalage d'une fraction de pixel fait varier Chromium de ± 10 %. Image affichée
  jamais agrandie (≥ 0,99 × sa taille à l'écran). Mesure refaite en ligne après le déploiement : identique.
- **Non-régression** : boîte projetée du logo identique avant / après en Chromium (8 produits, 60 / 100 / 140 %,
  390 et 1 440 px : écart ≤ 0,005 % de l'aperçu) ; captures pleine page en ligne contre corrigé (Chromium, 1 440 et
  390 px, configurateur et /entreprises) : aucun pixel différent hors de l'aperçu du logo. Aucune erreur console.
  Écart préexistant, non traité : WebKit rend la perspective du tapis un peu moins haute que Chromium (≈ 10 %).
- **Lighthouse 13.9** (CLI, mobile, www.bsa-company.com, 17 décembre 2026) : configurateur **100** / 100 / 100 / 100
  (LCP 1,4 s) ; /entreprises **99 à 100** / 100 / 100 / 100 sur 3 passages (LCP 1,4 à 2,1 s, photo du premier écran) ;
  accueil 100. Lighthouse 12.8 donne 88 à 96 sur toutes les pages, y compris celles non modifiées : comparer à version égale.

## 10 nonies. Session 9 (18 décembre 2026) — nouveau logo BSA Company, marques en couleurs, réseau international

- **Logo** (§ 3, « Logo BSA Company ») : sources dans `brand/bsa-company-2026/`, ancien logo archivé ; versions noires
  petite taille et « BSA seul » créées (remplissage seul) ; en-tête 40 px (≥ 768 px) / 34 px, pied de page 48 px —
  hauteurs demandées tenues partout ; écart entre le bouton menu et le logo porté à 12 px de 768 à 1023 px pour la
  marge de 2 jambages. Marge mesurée (`tests/e2e/marge-logo.mjs`) : 10,2 px requis à 40 px,
  12,8 à 16,8 px réels ; 8,7 px requis à 34 px, 9,5 px réels (boîte du bouton menu) ; 12,3 px requis au pied de page,
  33 px et plus. Logo net en WebKit « iPhone 15 » (SVG dans un `<img>`, aucun filtre). Favicon, icônes, image de
  partage, JSON-LD : § 3.
- **Bandeau des marques** en couleurs (§ 3, partie C) : 4 logos (14 Ko) chargés en mobile sur l'accueil.
- **Carte « Un réseau international »** (§ 2, A11) : 11 pays, même section sur l'accueil et /sourcing ; sur l'accueil,
  « Le groupe » passe en deux colonnes (texte 5/12, chiffres 7/12) puisque la carte en sort.
- **Textes** : plus aucun « produisons », « pays de production », « Where we produce » ; « de pays de production » →
  « de pays dans notre réseau » (chiffre clé), FAQ « Des dizaines de pays, dont… ». Phrases non réécrites : § 9.
- **Contrôles** : tsc, ESLint, build sans erreur ni avertissement ; `tests/e2e/controle-textes.mjs` (38 URL en ligne :
  aucun mot interdit, Chine / Vietnam seulement dans `#reseau`, aucune référence à l'ancien logo, icônes servies) ;
  `tests/e2e/carte-reseau.mjs` (4 pages × 13 largeurs : aucun chevauchement) ; 38 URL × 1440 / 390 px en ligne :
  aucune erreur ni aucun avertissement console, aucune réponse en erreur, aucun débordement ; SVGO : rendu identique
  au pixel près (Chromium, WebKit). Captures avant / après : `docs/captures/session-9/` (Chromium 1440 et 390, FR et
  EN, WebKit « iPhone 15 » : en-tête, bandeau, réseau, pied de page, pages entières).
- **Lighthouse 13.9** (CLI, mobile, www.bsa-company.com, 18 décembre 2026, 2 passages) : accueil **100** / 100 / 100 /
  100 (LCP 1,4–1,5 s) ; /sourcing **99–100** / 100 / 100 / 100 (LCP 1,5–2,2 s) ; /entreprises **100** / 100 / 100 / 100
  (LCP 1,5 s). CLS 0, TBT ≤ 10 ms.
- **Documentation PDF** 1.1 (124 pages, 3,3 Mo) : logo de couverture (version normale noire, ≥ 60 px), parties 1, 3, 5.5
  et 7.1 mises à jour.

## 10 decies. Session 10 (18 décembre 2026) — finitions de la session 9

- **Textes** validés par BSA (§ 1) : « Un réseau international d'usines partenaires » (premiers écrans de l'accueil et
  de /sourcing, bandeau du pied de page), « en France et à l'international » (« Pourquoi BSA », étape 2 de « Comment ça
  marche », description et meta de /sourcing), sous-titre du chiffre « pays dans notre réseau » retiré, « nous lançons
  la commande auprès de l'usine partenaire », Pologne dans la FAQ. `/assets/logo-bsa.jpg` : on n'y touche pas.
- **Carte** (§ 3, A11) : les 11 pays nommés à toutes les tailles — pastilles et traits dès 768 px (deux placements),
  repères numérotés et liste numérotée sous 768 px, toucher en plus du survol, fondu de 200 ms ; placement calculé
  (`scripts/place-network-labels.mjs`), contrôle au pixel près (`tests/e2e/carte-reseau.mjs`, 58 contrôles : 4 pages ×
  13 largeurs, apparition, survol, toucher, en local et en ligne).
- **Fiche logo PDF** retirée du dépôt (`git rm --cached`, `.gitignore`) ; elle reste dans l'historique git des commits
  de la session 9.
- **Photos à l'ancien logo** : inventaire au § 9 et dans `docs/images-a-generer.md` (3 photos du camion).
- **Contrôles en ligne** : `tests/e2e/controle-textes.mjs` (38 URL : aucun « Production en France », « dans toute
  l'Europe », « across Europe », Chine / Vietnam seulement dans `#reseau`) ; 38 URL × 1440 / 390 px sans erreur ni
  avertissement console ni débordement. Captures : `docs/captures/session-10/` (section réseau, 320 / 390 / 768 / 1024 /
  1440 / 1920 px, FR et EN, WebKit « iPhone 15 »).
- **Lighthouse 13.9** (CLI, mobile, www.bsa-company.com, 2 passages) : accueil et /sourcing **100** / 100 / 100 / 100
  (LCP 1,5 s, CLS 0, TBT ≤ 10 ms).
- Documentation PDF **1.2**.

## 10 undecies. Session 11 (18 décembre 2026) — photos du camion au nouveau logo

- `public/images/accueil/sourcing.webp`, `sourcing/hero.webp`, `commun/camion-gros-plan.webp` remplacées (mêmes noms,
  cadrages et dimensions ; sources livrées plus petites, agrandies avant `optimize-images.mjs`, voir
  `docs/images-a-generer.md`). Aucun code ni texte modifié. Miniatures floues régénérées au build (vérifié dans le HTML).
- Captures avant / après : `docs/captures/session-11/` (premiers écrans de l'accueil et de /sourcing, bloc d'appel
  final de l'accueil, /sourcing et /entreprises ; 1440 et 390 px).

## 10 duodecies. Session 12 (18 – 20 décembre 2026) — logo violet, 23 pays, partie goodies (lot 1 et code du lot 2)

- **Logo violet plein #4324A0** sur fond clair (décision de Raphy), blanc sur fond sombre ; favicon, icônes, image de
  partage inchangés ; #4324A0 réservé au logo (§ 3). Versions violettes petite taille et « BSA seul » créées
  (remplissage seul).
- **Réseau international : 23 pays** (§ 1, § 3 A11) : carte régénérée (emprise jusqu'au Japon, Maroc sans le Sahara
  occidental), repères numérotés à toutes les tailles, liste en 4 / 3 / 2 colonnes, texte alternatif « 23 pays, de
  l'Europe au Japon », nouvelle réponse de FAQ avec lien vers `#reseau`.
- **Partie goodies, lot 1** (cahier des pages d'Isaac, A à E) : en-tête (« Ma sélection », menu Entreprises de 13 liens,
  devis des pages goodies vers `/entreprises?pole=logo#devis`), accueil (H2 et devis de la carte Entreprises, FAQ),
  /entreprises (bandeau, 6 cas d'usage en liens, 6 étapes, formulaire unique, FAQ de 12 questions + FAQPage), page
  goodies (301 depuis Personnalisation), configurateur (textes, logo gardé dans IndexedDB, « Recevoir ce pack en PDF à
  vos couleurs »), confidentialité, nouvelles pages (catalogue, Ma sélection, sur mesure, 5 occasions, achats non
  publiée, catalogue à vos couleurs, espace client, guides), JSON-LD (BreadcrumbList, FAQPage, ItemList, Product avec
  prix seulement, Article ; Organization sans `alternateName`, logo actuel gardé), métadonnées, sitemap (62 URL en
  phase 1), redirections.
- **Lot 2 écrit, éteint en production** (`PLATFORM_ON` faux, aucune variable BSA_* sur Vercel) : `/api/demande`
  complète (plateforme puis secours), `lib/bsa/*`, lecture du catalogue, familles et fiches, Ma sélection, configurateur
  branché (`lib/goodies/placement.ts`), `/api/revalidate`, 404 / 308 dans `proxy.ts`. Testé avec la fausse plateforme
  `tests/mock-plateforme/` (contrat exact, signature, ETag, erreurs 400 / 401 / 409 / 413 / 415 / 429 / 5xx
  déclenchables, catalogue de 8 objets en 2 familles couvrant cylindre, quad et rectangle).
- **Script Google** (`apps-script/Code.gs`) : formulaire « demande », onglet « Demandes Entreprises » (25 colonnes),
  logo dans le dossier Drive actuel et joint à l'alerte s'il fait moins de 3 Mo, alerte avec l'objet, le Répondre-à et
  le corps de B8 (JSON complet), dédoublonnage sur l'identifiant ; sourcing, entreprises et One Shot inchangés.
  `npm run test:apps-script` : 38 tests. Faux Apps Script : `GET /__journal`.
- **Guides** : publiés avec les chiffres exacts du cahier (décision du 18 décembre 2026 : Isaac les vérifie de son
  côté). Écarts relevés le jour même sur les sources officielles, signalés à Isaac, rien changé sur le site :
  « 204 € à partir du 1er janvier 2027 » n'était publié sur aucune page officielle (urssaf.fr : « 200 € en 2026 » ;
  le PMSS 2027 de 4 075 € est fixé par l'arrêté du 18 novembre 2026, JORF du 28 novembre) ; la page impots.gouv.fr
  « Comment déduire la TVA sur mes achats ? » (modifiée le 14/10/2026) indiquait encore 65 € TTC ; le BOFiP
  (BOI-TVA-DED-30-30-50, adresse dans `messages/*.json` → `guides.tva.sourceUrl`) renvoie à l'article 28-00 A sans
  montant ; Légifrance refuse les accès automatisés.
- **Confidentialité** (adaptation b) : paragraphe « Destinataires » de la plateforme affiché seulement si
  `PLATFORM_ON` ; « Durée de conservation » (3 ans après le dernier échange) remplace « Demandes de devis : 3 ans à
  compter du dernier contact. » et « Logos joints aux demandes de devis : supprimés au plus tard 12 mois après la
  demande en l'absence de commande. » ; « Données jointes à une demande » ajouté ; « Stockage sur votre appareil »
  remplace la phrase « Elle est effacée quand vous retirez le logo, et au plus tard 24 h après son dépôt. » ; la ligne
  « Devis Entreprises : … » décrit le formulaire unique ; « Mise à jour le {date} » en bas de page.
- **Contrôles en local** (build de production, `NEXT_PUBLIC_SITE_ENV=production`, faux script Google, et pour la
  phase 2 la fausse plateforme) : tsc, ESLint et build sans erreur ni avertissement ; `tests/e2e/demande.mjs` 49 / 49 ;
  `tests/e2e/goodies.mjs` 800 / 800 (phase 1) et 812 / 812 (phase 2) ; `tests/e2e/plateforme.mjs` 39 / 39 ;
  `tests/e2e/carte-reseau.mjs` 60 contrôles sans écart ; `tests/e2e/controle-textes.mjs` 62 URL sans écart ;
  `tests/e2e/logo-violet.mjs` et `marge-logo.mjs` OK ; en-tête sans débordement de 1024 à 1440 px avec
  « Ma sélection (12) » ; console vide en production (l'avertissement d'hydratation n'existe qu'en développement).
  Prix fictifs de la fausse plateforme : prix, tableau par famille et JSON-LD Product affichés seulement avec un prix.
  Lighthouse 13.9 en local (mobile) : accueil 99, /sourcing 99, /entreprises 100, /entreprises/goodies 100
  (accessibilité et bonnes pratiques 100 ; SEO 69 en local à cause du `noindex` hors de www) ; le site en ligne
  d'avant, mesuré le même jour depuis le même poste : 97 / 97 / 98. Captures : `docs/captures/session-12/` (`pages/`,
  `carte/`, `configurateur/`, `logo/`).
- **Mise en ligne (20 décembre 2026)** : script Google mis à jour par BSA (même déploiement, nouvelle version) ; un seul
  envoi réel « BSA Essai » (contact@) depuis la version locale branchée sur le vrai script : ligne dans « Demandes
  Entreprises », alerte « Demande du site · Devis · BSA Essai · … » reçue avec le JSON complet (lignes « TEST – à
  supprimer » à effacer). Devis Sourcing et One Shot vérifiés en local avec le faux script (mêmes onglets, mêmes
  alertes). Poussé sur main, déploiement Ready ; en ligne : `tests/e2e/goodies.mjs` 800 / 800 (F1, F2, 301, sitemap,
  noindex, console vide) et `tests/e2e/controle-textes.mjs` 62 URL sans écart. Lighthouse 13.9 en ligne (mobile,
  2 passages) : accueil 97–99, /sourcing 99–100, /entreprises 98–99, /entreprises/goodies 99 ; accessibilité, bonnes
  pratiques, SEO (et « agentic browsing ») 100 ; CLS 0 ; LCP 1,3 à 2,3 s selon le passage (photo du premier écran).
- **Écarts au cahier** : `export const runtime` retiré (interdit avec Cache Components) ; « Achats et conformité »
  non publiée ; texte EN de la réponse de FAQ « across Europe » autorisé par exception dans le contrôle des textes ;
  à 320 px, quelques traits de la carte passent sur un pays voisin du réseau ; l'avertissement d'hydratation du mode
  développement (« A tree hydrated but some attributes… », `data-reveal-state` posé par le script d'apparition sur une
  arrivée par ancre) existe aussi sur des pages non modifiées et n'apparaît pas en production.

## 10 terdecies. Session 13 (21 décembre 2026) — carte du réseau en deux cartes zoomées, sans numéros

- **Retour de BSA** sur la carte des 23 pays : repères numérotés jugés laids, trop d'espace vide. Remplacée par deux
  cartes à leur propre échelle, A « Europe et Maghreb » et B « Asie » (§ 2, § 3 A11) ; rien d'autre n'a changé sur le
  site.
- **Supprimé** : repères numérotés, traits, points et liserés ; numéros de la liste (carré noir de 10 px à la place) ;
  `scripts/place-network-labels.mjs` et le placement (`PLACEMENT`) du générateur.
- **Emprises** : celles de départ du brief (A : −11° à 30°, 27° à 60° ; B : 96° à 146°, 5° à 46°) auraient coupé les
  Canaries, les Shetland, et la Chine à l'ouest (Xinjiang jusqu'à 73,6° E) et au nord (Mandchourie jusqu'à 53,6° N) :
  le cadre est calculé sur les pays eux-mêmes, + 3 % de marge. Conséquence : B est plus large que prévu (rapport 1,13)
  pour sa colonne de 5/12 ; à 1440 px, la hauteur de 560 px (maximum permis) remplit A à 93 % et B en entier, avec
  des pays voisins gris au-dessus et au-dessous de B. Projection de B : conique conforme plutôt que Mercator
  (Mandchourie non grossie, carte moins large).
- **Contrôles** : tsc, ESLint, build sans erreur ni avertissement ; `tests/e2e/carte-reseau.mjs` réécrit, 63 contrôles
  sans écart en local et en ligne (4 pages × 13 largeurs de 320 à 1920 px, FR et EN : aucun pays coupé, marge ≥ 3 %,
  les 23 pastilles dans leur carte, mise en page, liste ; apparition, survol, toucher) ; pastilles des 23 pays au
  toucher en WebKit « iPhone 15 » ; console vide, aucune réponse en erreur, aucun débordement (accueil, /sourcing FR
  et EN, /entreprises, une page rayon ; Chromium 1440 / 390 px et WebKit) ; `tests/e2e/controle-textes.mjs` 62 URL
  sans écart en ligne. Captures avant / après (`tests/e2e/captures-reseau.mjs`) : `docs/captures/session-13/avant/`
  et `apres/` (375, 768, 1024, 1440, 1920 px, FR et EN, WebKit « iPhone 15 »).
- **Lighthouse 13.9** (CLI, mobile, www.bsa-company.com, 2 passages avant et après le déploiement) : accueil 91–99 →
  **99–100**, /sourcing 99–100 → **100** ; accessibilité, bonnes pratiques, SEO 100 ; CLS 0 ; LCP 1,3 à 2,0 s. Tracés
  des deux cartes : 34 Ko compressés (24 Ko pour la carte unique), chargés hors du premier écran.
- **Documentation PDF** : la partie 3.9 (carte, `place-network-labels.mjs`) décrivait encore la carte de la session 12 ;
  corrigé en session 14 (version 2.1).

## 10 quaterdecies. Session 14 (23 décembre 2026) — 9 corrections après l'audit

- **Fenêtre « Vous êtes… »** (`components/layout/quote-chooser.tsx`, textes `quoteChooser`) : « Demander un devis » de
  l'en-tête (et du menu mobile) sur l'accueil et les pages légales, du bloc Contact et de la barre du bas de l'accueil.
  Deux cartes → `/sourcing#devis` et `/entreprises#devis`. Page introuvable : lien vers `/#contact`, inchangé. Le
  `mailto:` du bloc Contact est supprimé (`mailtoHref` aussi) ; l'adresse y reste en texte.
- **Accueil sous 768 px** : deux blocs photo dès l'ouverture (`hero-split`) ; dès 768 px, rien n'a changé (pixels
  identiques à 768, 1024 et 1440 px, hors « 23 pays »).
- **Bulle WhatsApp sous 768 px** (`whatsapp-button.tsx`) : masquée au premier écran (`#premier-ecran`, posé aussi sur le
  haut des pages légales et la page introuvable), sur toutes les pages à barre de devis, et dès qu'elle couvrirait un
  bouton ou un lien ; pied de page allongé de 72 px sur les pages sans barre. **Barre du bas** ajoutée à l'accueil.
- **Textes** : menus « 8 rayons, MDD et One Shot » et « Nos solutions » ; textes propres aux pages MDD et One Shot
  (`rayonPages.*.texts`, sinon `rayonPage`) ; « 23 pays » calculé ; titre de la confidentialité sans doublon.
- **Contrôles** : `tests/e2e/session-14.mjs` (1 383 contrôles, dont le contraste des blocs mobiles : 9,29:1 au pire),
  `demande.mjs` 49, `goodies.mjs` 800, `carte-reseau.mjs` 63, `controle-textes.mjs` 62 URL, sans écart. Comparaison au
  pixel des 62 URL (390 et 1440 px) : hors pages concernées, seule la bulle WhatsApp mobile a disparu. Refaits en
  ligne après le déploiement (sauf `demande.mjs`, qui envoie des demandes : en local seulement, avec le faux script).
  Lighthouse 13.9 en ligne (mobile) : accueil et /entreprises 99–100 (un passage à 97), /sourcing 99, le reste à 100,
  CLS 0 ; avant : 99–100. Captures : `docs/captures/session-14/`. Documentation PDF **2.1** (partie 3.9 à jour : deux cartes).
- **Session 14 bis (même jour)** : débordement horizontal corrigé (libellé du bouton d'envoi du formulaire unique qui ne
  passait pas à la ligne sous 768 px ; chiffre « Thousands » de /en/business à 320 px, 24 px de corps sous 360 px) ;
  `tests/e2e/debordement.mjs` : 62 URL × 320, 360, 375, 390, 430 px. FAQ : « Retrouvez-les sur la carte ». Blocs mobiles
  de l'accueil : voile dégradé, avec un palier à 53 % au début du texte ; contraste ≥ 4,5:1 mesuré (sur-titre, titre,
  flèche). Captures : `docs/captures/session-14-bis/`.

## 10 quindecies. Machine à offres, jour 1 (23 décembre 2026) — branche `machine-offres`, PAS fusionnée

Page `/offres?o=ID_OFFRE&m=CODE_MAGASIN` : un magasin ouvre son lien personnel, choisit des cartons, commande ferme.
En français seulement, noindex, absente du sitemap et des menus.

- **Architecture** : `app/offres/` est une **deuxième mise en page racine** (hors `[locale]`, sans menu, Lenis ni bulle ;
  `proxy.ts` laisse passer `/offres`, `/en/offres` répond 404) → `components/offres/*` (3 écrans dans `boutique.tsx`,
  bouton Retour géré par l'historique) → `app/api/offres/commande` et `app/api/offres/photo/[id]` →
  `lib/offres/stockage.ts` (serveur seulement) → script Google **distinct** `apps-script/offres/Code.gs` → Google Sheet
  « Offres magasins BSA » (onglets Produits, Offres, Produits des offres, Magasins, Commandes, Lignes, Journal).
  Textes en français dans les composants, pas dans `messages/*.json` (page sans version anglaise).
- **Variables** (`.env.local`, puis Vercel, Sensitive) : `OFFRES_SCRIPT_URL`, `OFFRES_SCRIPT_SECRET` (= propriété `SECRET`
  du script). L'une des deux absente : démonstration en mémoire avec `npm run dev` (`stockage-memoire.ts`), page « Les
  offres sont momentanément indisponibles. » en production.
- **Règles** : montants en **centimes entiers**, TVA en millièmes, calculs dans `lib/offres/calcul.ts` (fonctions pures ;
  mêmes règles recopiées dans `Code.gs`, à changer ensemble). Le script relit les prix du Sheet et refuse un total
  différent. **Clé anti-doublon** (UUID) gardée jusqu'à la réussite, même après rechargement : une seule commande.
  « Commande enregistrée » seulement après la réponse positive du script. Pas de gestion du stock (décision
  de BSA) : une commande ne modifie pas l'onglet Produits ; le verrou protège les numéros de commande et l'anti-doublon.
  Sans offre et magasin reconnus, aucun prix ne part vers le navigateur. Cache : voir § 10 septdecies.
  Colonnes du Sheet : ne pas les déplacer ni les renommer (le script s'arrête). Photos : 4 Mo au plus, pas de HEIC.
- **Dépôt public** : jamais de vrai produit, prix, magasin, URL de script ni secret ; démonstration préfixée `DEMO`.
- **Design** : palette du site + `#C8161D`, réservé aux prix. `robots.txt` inchangé (le `noindex` doit pouvoir être lu).
- **Tests** : `npm run test:offres` (calculs, `Code.gs` avec de faux services Google) ; `npm run mock:offres` +
  `tests/offres/parcours.mjs` (navigateur, voir son en-tête). Ils vérifient la logique, **pas** Apps Script : verrou et
  écriture réelle à tester après l'installation (`docs/offres-installation.md`).
- **Reste** : voir le jour 2 ci-dessous.

## 10 sexdecies. Machine à offres, jour 2 (23 décembre 2026) — branche `machine-offres`, PAS fusionnée

Espace privé `/gestion` (liste, produit, préparer l'envoi, aperçu, commandes), PDF, mails de commande, deux façons de commander.

- **`.env.local` pointe vers le VRAI Google Sheet.** Tests et développement : toujours `OFFRES_STOCKAGE=memoire`, prioritaire
  sur tout, refusé en production (aucun repli sur le script). `OFFRES_MEMOIRE_URL` : la mémoire est tenue par le faux script
  (`npm run mock:offres`), pour les tests.
- **Accès** (`lib/offres/acces.ts`) : un mot de passe, choisi par `npm run offres:mot-de-passe` ; variables
  `OFFRES_GESTION_HASH` (empreinte scrypt) et `OFFRES_SESSION_SECRET`. Cookie signé `bsa_gestion`, 90 jours ; changer le mot
  de passe déconnecte tout le monde. 8 essais ratés par adresse, puis 15 minutes d'attente (compteur dans le script).
  `proxy.ts` ne fait qu'un premier tri : **chaque page (`PageGestion`) et chaque route (`refus()`) vérifie elle-même la
  session**, et les écritures vérifient l'origine. Toute nouvelle page ou route de gestion doit faire pareil.
- **Script** : `Code.gs` ajoute ses colonnes À LA FIN des onglets du jour 1 ; `initialiser()` est relançable sans perte. Un seul
  brouillon d'offre, recalé sur les produits cochés à chaque ouverture de « Préparer l'envoi » ; une offre ouverte est figée.
- **PDF** (`lib/offres/pdf/`, pdfkit, Fira Sans dans `polices/`, OFL) : une page par produit, bon de commande. Un bon s'ouvre
  avec un jeton signé (`jetons.ts`) ou une session, jamais avec son seul numéro. Le PDF d'une offre n'est public qu'ouverte.
  Polices et logo sont déclarés dans `outputFileTracingIncludes` : y ajouter tout nouveau fichier lu sur le disque.
- **Mails** (`lib/offres/mails/`, `expedition.ts`) : composés par le site, envoyés par le script (`MailApp`) APRÈS
  l'enregistrement ; un échec s'affiche « Échec » avec « Renvoyer », jamais de doublon. Propriétés du script
  `DESTINATAIRE_COMMANDES` et `DESTINATAIRE_TEST`. **Données DEMO : tous les mails vont à `DESTINATAIRE_TEST`, « [TEST] ».**
- **Statuts** : « À confirmer » (en ligne) ou « En attente de signature » (bon) → Confirmée → Livrée ; ou Annulée.
- **Tests** : `gestion.test.mjs`, `documents.test.mjs`, `gestion-parcours.mjs` et `parcours.mjs` (voir leurs en-têtes ; ne
  lancer que contre la mémoire). `exemples.mjs <dossier>` rend les PDF d'exemple à regarder.
- **Reste** : mise à jour du script et essais réels (`docs/offres-installation.md`, partie G), variables sur Vercel, fusion.
  **Jour 3** : Brevo (bouton « Envoyer aux magasins », lien de désinscription, ouverture de l'offre à l'envoi : aujourd'hui
  seulement par `/api/gestion/offre`), codes des magasins, `supprimerDemo` avant le premier vrai envoi, page Confidentialité.

## 10 septdecies. Machine à offres, vitesse et mise en page (23 décembre 2026) — branche `machine-offres`, PAS fusionnée

Un appel au script coûte 2 à 3 s : **aucun écran déjà connu ne l'attend**. Remplace ce que le jour 1 dit du cache de 60 s.

- **Lectures** : toujours par `lib/offres/donnees.ts`, jamais `stockage.ts` directement. `lib/offres/cache.ts` garde la dernière
  version connue (Runtime Cache de Vercel par `@vercel/functions`, une Map en local), la rend tout de suite, puis la relit en
  arrière-plan au-delà de 10 s. Valeurs chiffrées avec une clé tirée du secret et liées à leur nom (un magasin ne peut pas
  recevoir la copie d'un autre). Chaque écriture corrige, pose ou oublie la copie concernée : toute nouvelle écriture doit le
  faire aussi. **Le cache ne vérifie aucun droit** : session (`refus()`) ou lien du magasin d'abord.
- **Pages de /gestion** : aucune donnée dans le HTML (coquille statique et squelette) ; les données viennent de
  `/api/gestion/*`. `components/gestion/donnees.ts` est la mémoire de l'onglet : file d'écritures ordonnée, affichage immédiat,
  retour à l'état réel en cas d'échec. Liens par `Lien` (next/link) ; Next garde les pages quittées, masquées : `Neuf` remet un
  formulaire à neuf, et les tests ne cherchent que les éléments visibles. Connexion et déconnexion : vrais chargements.
- **Commande et confirmation** : UN appel, réponse, puis PDF et mails dans `apres()` (`after()` de Next). Mail encore vide
  après 2 minutes : « Non envoyé » et « Renvoyer ». Le script reste seul juge des doublons.
- **PDF et photos** : gardés sous une clé tirée du contenu exact ; le PDF est préparé dès la création de l'offre.
- **`Code.gs`** : classeur ouvert une fois, lectures par plages, verrou plus court ; colonnes, règles et sécurité inchangées. Le
  site accepte encore l'ancienne version du script, en plus lent.
- **Mode mémoire** : accepté aussi par un build de production LOCAL (`next start`), nécessaire pour mesurer ; toujours refusé
  sur Vercel (`VERCEL`). `OFFRES_LATENCE_MS` simule la durée d'un appel.
- **Mise en page** : `conteneur` de `components/gestion/cadre.tsx` (1 120 px, bords de l'en-tête) ; liste 800, formulaire 720,
  messages 640, connexion 400, commande d'un magasin 1 080. Un squelette a la mise en page exacte de son écran. Il n'existe pas
  de point de rupture `sm` : `sm:` ne fait rien.
- **Mesures** (2 500 ms par appel, `tests/offres/vitesse.mjs`) : navigation 30 ms, squelette 30 ms, case 4 ms, commande 2,6 s,
  confirmation 2,5 s (10 s avant). Le tout premier chargement, cache vide, attend toujours Google.
- **Tests** : `cache.test.mjs` ; `gestion-parcours.mjs` (parties `fond`, `coupe`, `mise` en plus) sur `next build` + `next start`.

## 10 octodecies. Machine à offres, jour 3 (24 décembre 2026) — branche `machine-offres`, PAS fusionnée

Envoi aux magasins par Brevo : pages Magasins et Envois, bloc Destinataires, tâche du matin. Code dans `lib/offres/envoi/`.

- **`.env.local` contient une VRAIE clé Brevo.** Tests, serveurs et builds : toujours `OFFRES_STOCKAGE=memoire` ET
  `OFFRES_BREVO=memoire`, avec la barrière `tests/offres/sans-reseau.mjs` (`NODE_OPTIONS=--import=…`), qui fait échouer toute
  connexion sortante. `brevo.ts` est le seul fichier qui parle à Brevo. En local, rien de réel sans `OFFRES_BREVO=reel`.
- **Verrou** (`raisonsDuVerrou`, `regles.ts`), vérifié sur le serveur à chaque étape : `VERCEL_ENV=production`,
  `OFFRES_ENVOI_REEL=oui`, date de Paris ≥ `OFFRES_ENVOI_DEPUIS`, offre validée sans produit DEMO. Sinon mode « Essai » : le
  circuit complet, vers `OFFRES_BREVO_TEST` seulement.
- **Brevo** : l'outil ne touche qu'à ses objets, reconnus par le préfixe `[Outil offres]` ET leur identifiant dans le Sheet. Il
  ne supprime aucun contact, ne réabonne personne, n'écrit que l'attribut `CODE_OFFRES`. 100 requêtes par heure hors contacts.
- **Codes** : écrits dans le Sheet, PUIS dans Brevo ; un code attribué ne change jamais. Aucun code ne part vers /gestion.
- **Envoi** (`envoi.ts`) : le Sheet est la mémoire. Chaque étape est notée avant et après la demande à Brevo, sous un bail
  (une seule exécution), et peut être coupée puis relancée. Au moindre doute, rien ne part. Un lot par jour ouvré, à 10 h.
  Toute nouvelle étape doit entrer dans `envoi-coupures.test.mjs`, qui coupe avant et après chacune.
- **Tâche** `/api/taches/offres` : `CRON_SECRET`, deux passages (`vercel.json`), l'offre gratuite n'en garantissant pas l'heure.
- **Groupes sensibles** : en pause au départ, relus à chaque lot. Frein automatique : `frein()`.
- **Lien d'un magasin** : `app/offres/page.tsx` accepte les réécritures du suivi des clics ; code vide = page « réservée ».
- **Tests** : `envoi*.test.mjs`, `synchro.test.mjs` (21 000 contacts), `envois-parcours.mjs` (PARTIE=essai et reel).
- **Reste** : essais réels (`docs/offres-installation.md`, partie I), jamais faits : aucun appel à Brevo pendant la session.

## 10 novodecies. Bon de commande vierge dans le PDF de l'offre (27 décembre 2026) — branche `bon-de-commande-pdf`, PAS fusionnée

- **Un seul PDF** (Brevo n'accepte qu'une pièce jointe) : `pdfFiches()` dessine d'abord le bon vierge (`lib/offres/pdf/bon-vierge.ts`),
  puis une fiche par produit. Une page jusqu'à 3 produits ; au-delà, la dernière page garde au moins un produit avec le total et la signature.
- Éléments communs aux deux bons dans `pdf/commun.ts` (`champ`, `titreDePartie`, `cadreAccord`). `pdfBon` n'a pas changé d'aspect.
- **Poids** : chaque photo est ouverte une seule fois (`ouvrirImage`), puis placée dans le bon et dans la fiche.
- **`VERSION_PDF_OFFRE`** (`format.ts`) entre dans la clé du cache du PDF et dans `empreinteOffre`. À changer dès que la mise en page du PDF
  ou le texte du mail change : une offre déjà testée doit alors l'être à nouveau. L'empreinte n'est comparée qu'à la validation,
  jamais pendant un envoi. Ne pas mettre en ligne entre 5 h et 10 h un jour d'envoi : le contrôle du poids du PDF public
  (`verifierPdf`) pourrait comparer l'ancienne et la nouvelle version, et arrêter l'envoi.

## 10 vicies. Paiement au choix, délai par produit (29 décembre 2026) — branche `paiement-au-choix`, PAS fusionnée

- **Paiement** : choisi par le magasin, un seul par commande, jamais coché d'avance ; écrit sur TOUTES les lignes de la commande. La
  colonne « Paiement » des produits reste dans le Sheet, ni affichée ni modifiable (« À 30 jours » pour un nouveau produit).
- **Délai** : `livraisonMin` / `livraisonMax` (1 à 120 jours, case vide = 7 et 10), colonnes à la fin de Produits, Produits des offres
  et Lignes ; figé dans l'offre puis dans la commande. Textes : `delai()`, `delaiCommun()`, `phraseLivraison()` (`format.ts`) seulement.
- **Script AVANT le site** : `Code.gs` accepte une commande sans « paiement » et un produit sans délai (ancien site).
  `COLONNES_RECENTES` : colonnes dont l'en-tête peut manquer entre « Nouvelle version » et `initialiser()`.
- **Paiement changé après une réponse perdue** : même clé, même commande ; `corrigerPaiement_` écrit le dernier choix si BSA ne l'a pas
  encore traitée, puis les mails repartent. `envoyerMailsCommande` jette un mail composé avec l'ancien paiement.
- **Anciennes commandes** à plusieurs paiements : toujours affichées, avec le montant TTC de chaque mode au lieu de « Paiement choisi ».
- **Tests** : `saisies.test.mjs`, `parcours.mjs` (`PARTIE=paiement`). `envois-parcours.mjs`, partie essai : lancer le serveur avec
  `OFFRES_ENVOI_DEPUIS=2027-01-04`. Captures : `docs/captures/paiement-au-choix/`.
- **Reste** : mise en ligne et essais réels, `docs/offres-installation.md`, partie J.

## 10 unvicies. Retours de Raphy (31 décembre 2026) — branche `retours-raphy`, PAS fusionnée

- **Paiement** : `MODES_PROPOSES` (à la commande, à la livraison, à 30 jours : choisis et annoncés, seuls acceptés par le site) est séparé
  de `MODES_PAIEMENT` (avec 45 et 60 jours : anciennes données lisibles). Le script accepte toujours les cinq.
- **Téléphones** : `portable` obligatoire sur le site, `telephone` (du magasin) facultatif. Le script exige l'un des deux, garde un portable
  connu si la commande n'en a pas, et la synchronisation Brevo n'y touche pas. Affichage : `numerosDe()` et `lienTel()` (`format.ts`).
- **Fiche technique** : `ficheTechnique` (identifiant Drive), déposée par `/api/gestion/fiche-technique`, contrôlée sur le serveur par
  `defautDeLaFiche()`, publique par `/api/offres/fiche-technique/[id]` seulement si un produit ou une offre la cite. Elle entre dans le
  contenu comparé partout (empreinte, clé du PDF, `memeOffre_`, `cleDOffre`) : tout nouveau champ d'un produit doit y entrer aussi.
- **PDF joint** (`lib/offres/pdf/assemblage.ts`) : pages de la fiche copiées telles quelles après leur produit ; 3,7 Mo au plus, la fiche la
  plus lourde sort d'abord. Dépendance `@cantoo/pdf-lib` (MIT) : version maintenue de `pdf-lib`, qui ne l'est plus. pdfkit ne sait pas
  lire un PDF.
- **Signature** des mails : `signature()` et `signatureTexte` (`mails/commun.ts`), tableaux et styles en ligne, couleur `NUIT` (`couleurs.ts`).
- **Script** : ici `initialiser` AVANT « Nouvelle version » (l'onglet Commandes est plein, 28 colonnes). `gestion.test.mjs` le vérifie avec
  l'ancien script lu dans git (`28d09c7`).
- **Tests** : `fiches.test.mjs`, `gestion-parcours.mjs` (`PARTIE=fiche`). Parcours en parallèle : un faux script et un serveur par partie ;
  `CRON_SECRET` de test assez long, sinon la tâche planifiée refuse. Captures : `docs/captures/retours-raphy/`.
- **Reste** : mise en ligne et essais réels, `docs/offres-installation.md`, partie K.

## 10 duovicies. Session 15 (31 décembre 2026) — rayon Jouets

- **9e rayon** `jouets` (/sourcing/jouets, /en/sourcing/toys, icône `Blocks`), après Entretien, partout où les rayons sont listés.
  Sur-titre du menu : nombre calculé (`RAYONS_CARTES.length`, repère `{count}`). Formulaire Sourcing : la route et `Code.gs`
  prennent la valeur telle quelle (« Jouets » dans le Sheet), script Google inchangé.
- **Marques de jouets** : `lib/toy-brands.ts`, hors de `BRANDS`, donc jamais dans le bandeau ni sur une autre page. Taille :
  28 à 48 px de haut, 100 px de large au plus (la largeur l'emporte). Sources et réserves : `docs/marques.md`.
- **Textes** : « jouets » / « toys » ajoutés aux phrases données par BSA ; metas de l'accueil et de /sourcing ramenées à
  160 caractères. Inchangée, à valider : réponse de FAQ « C'est notre métier historique… »
  (« en épicerie et en DPH »).
- **Contrôles** : `tests/e2e/session-15.mjs` (508 contrôles : grille, contraste, page Jouets, menus, formulaire ; environ
  15 s ; `GAS=` pour l'envoi au faux script). `tests/e2e/formulaires.mjs` : les parties Entreprises et « logo pré-attaché »
  sont périmées depuis le formulaire unique (session 12) ; Sourcing et One Shot restent valables. Captures :
  `docs/captures/session-15/`. Documentation PDF **2.2**.

- **Session 15 bis (même jour)** : contraste ≥ 4,5:1 du texte sur les photos sous 768 px. Blocs du haut de l'accueil :
  voile renforcé en bas (`hero-split.module.css`). Grille des rayons sous 360 px : utilitaire `veil-texte`, calé sur le texte
  de chaque carte. À 320 px, certains textes commencent au-dessus de la moitié de la photo : le voile les suit, avec 16 px de
  fondu. `tests/e2e/contraste-mobile.mjs` (320, 360, 390, 430 px, FR et EN) : 4,67:1 au pire. Rien ne change dès 768 px
  (pixels identiques). « jouets » / « toys » dans la meta de la page MDD. Captures : `docs/captures/session-15-bis/`.
  Documentation PDF **2.3**.

## 10 tervicies. Deux groupes Leclerc (31 décembre 2026) — branche `groupe-leclerc`, PAS fusionnée

- **`leclerc`** : enseigne Leclerc (colonne enseigne, pas le nom du magasin), domaine en `.leclerc` ET mot d'accueil seul, suivi ou non de
  chiffres (`ACCUEIL`, `regles.ts`). **`leclercnoms`** : toute autre adresse Leclerc ou en `.leclerc`, au moindre doute. Jamais les deux.
- **`google`** ne s'ajoute plus à `leclerc`, `leclercnoms` ni `systemeu` ; il s'ajoute toujours aux autres groupes.
- **Réglages d'avant** (sans la clé `leclercnoms`) : `lireGroupes()` remet en pause `leclerc`, `leclercnoms`, `systemeu` et `google`
  (`REDEFINIS`), sinon un ancien « Leclerc : Actif » ouvrirait ce que Google retenait. **Un test qui règle un de ces groupes doit donc écrire
  aussi `leclercnoms`.** Prochain changement de sens d'un groupe : même précaution, et nouvelle version de `reglages:2` (cache).
- **Destinataires déjà enregistrés** : `groupesEnregistres()` lit un ancien « leclerc » comme `leclercnoms`. Il ne sert que pour un magasin
  absent de la base ; les autres sont reclassés à chaque lot. Script Google inchangé : il ne contrôle pas les noms des groupes.
- **« En pause »** dans la liste des enseignes : `parEnseigne()`, seulement si TOUS ses magasins le sont ; sinon le nombre, même 0.
- **Tests** : `messageries.test.mjs` compare les anciennes et les nouvelles règles pour les 6 561 anciens réglages possibles. Captures :
  `docs/captures/groupe-leclerc/`. **Reste** : mise en ligne, `docs/offres-installation.md`, partie L.

## 11. Plan des prochaines sessions

1. ~~Univers Entreprises~~ — fait en session 3 (configurateur en 2D sur photos, pas en 3D). Reste : logos officiels
   Apple et Samsung, réponses TODO-RAPHY.
2. ~~Formulaires~~ — faits en session 4 (Google Sheet via Apps Script, pas de Supabase), en service et testés en
   réel le 4 décembre 2026.
3. ~~Mentions légales et confidentialité~~ — complètes en session 5 (9 décembre 2026).
4. ~~Migration du domaine~~ — faite le 9 décembre 2026 (session 6). Search Console : propriété Domaine validée le
   9 décembre 2026. Restent à BSA : sitemap et demandes d'indexation dans Search Console, suppression des lignes
   « TEST – à supprimer », ancien site Netlify à supprimer après une semaine sans problème
   (`docs/migration-domaine.md` § 4 à § 7).
5. Nouvelles photos : `node scripts/optimize-images.mjs <dossier>` puis redéployer (rien à coder pour un emplacement
   existant).
6. ~~Documentation de passation~~ — PDF faite en session 7 (§ 10 septies), version 1.1 en session 9. À régénérer quand
   le site évolue.
7. ~~Décisions de la session 9~~ — prises en session 10 (phrases, `/assets/logo-bsa.jpg` gardé) ; photos du camion
   au nouveau logo intégrées en session 11.
8. **Brancher la plateforme d'Isaac (lot 2)**, quand Isaac remet l'adresse et le secret (en main propre ou par
   gestionnaire de mots de passe, jamais par e-mail) : poser sur Vercel `BSA_API_URL` (sans `/` final) et
   `BSA_SITE_SECRET` (Sensitive), d'abord en Preview, faire la recette F4 à F6 sur un déploiement Preview (demande
   « BSA Essai », secours en coupant l'adresse, 429, même identifiant, `/api/revalidate` signé 200 / non signé 401),
   puis en Production et redéployer ; Isaac règle `SITE_REVALIDATE_URL = https://www.bsa-company.com/api/revalidate`.
   Les variables `APPS_SCRIPT_*` restent (secours). Procédure détaillée : documentation PDF 2.0, procédure 5.12.
9. **Réponses de Raphaël** (§ 9, partie goodies) : chiffres validés objet par objet sur la plateforme ; « Achats et
   conformité » publiée (`ACHATS_PUBLISHED`) ; `ESPACE_CLIENT_URL` quand `espace.bsa-company.com` répond.
