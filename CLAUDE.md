# BSA Company — site bsa-company.com

Fichier de référence pour les prochaines sessions. **À lire en entier avant de coder.**
Le dépôt est **PUBLIC** (`bsa-company/bsa-site`) : rien d'interne ici (ni budget, ni clé, ni nom de client,
ni contact privé). Seules les coordonnées publiques listées plus bas sont autorisées.

@AGENTS.md

## 1. Contexte

BSA Company a **deux activités**, sur un seul site et un seul domaine.

**Sourcing** (activité historique) : sourcing BtoB pour la grande distribution (GMS). BSA trouve des produits
compétitifs et développe des produits à marque de distributeur (MDD) en épicerie et en DPH (droguerie, parfumerie,
hygiène), grâce à un réseau d'usines partenaires. Opportunités « One Shot ». Clients : acheteurs des enseignes.

**Entreprises** (nouvelle activité, pas encore de nom de marque) : équipement des grandes entreprises.
Trois pôles : personnalisation de tout le matériel au logo de l'entreprise ; fournitures et consommables de bureau
(café…) livrés selon la consommation ; tech (revendeur Apple et Samsung).
Cibles : DRH, office managers, services achats, services généraux.

### Chiffres validés (les SEULS autorisés)

- Sourcing : 20+ ans d'expérience · des centaines d'usines partenaires · production surtout en France, ainsi qu'en
  Espagne et au Portugal · des centaines d'enseignes et de clients servis · devis sous 48 h.
- Entreprises : des dizaines de produits personnalisables · des milliers de salariés déjà équipés.

**N'inventer jamais** de nom de client, témoignage, chiffre, logo partenaire ou certification.
Ce qui manque reste en `TODO-RAPHY` (voir §9).

### Coordonnées publiques

09 70 70 95 26 (+33 9 70 70 95 26) · contact@bsa-company.com · du lundi au vendredi, 9 h – 19 h · LinkedIn « BSA Company ».
Centralisées dans `lib/site.ts`.

## 2. Architecture

- **Next.js 16.5** (App Router, Turbopack, `cacheComponents: true`, `proxy.ts` à la place de `middleware.ts`),
  React 19, TypeScript strict, Tailwind CSS 4, shadcn/ui (base Radix, style « nova »).
- **Attention** : Next 16 diffère de ce que l'on croit connaître. Lire `node_modules/next/dist/docs/` avant
  d'utiliser une API (voir `AGENTS.md`).
- **i18n** : next-intl 4, FR par défaut sans préfixe, EN préfixé, URL traduites (`i18n/routing.ts`) :

  | Page | FR | EN |
  |---|---|---|
  | Accueil groupe | `/` | `/en` |
  | Sourcing | `/sourcing` | `/en/sourcing` |
  | Entreprises | `/entreprises` | `/en/business` |
  | Mentions légales | `/mentions-legales` | `/en/legal-notice` |

  La langue est lue via `next/root-params` dans `i18n/request.ts` (pas de `setRequestLocale`).
  Pas de détection de langue ni de cookie : l'URL fait foi. `/fr/...` redirige vers l'URL sans préfixe.
  Les clés de `pathnames` sont les dossiers de `app/[locale]/`.
- **Animations** : Motion (interface : menu mobile), GSAP + ScrollTrigger (narration au défilement, chargés à la
  demande via `components/motion/gsap.ts`), Lenis (défilement fluide, `components/motion/smooth-scroll.tsx`),
  CSS pur pour tout le reste (premier écran, compteurs, bandeaux). `prefers-reduced-motion` est toujours respecté
  (règle globale dans `globals.css` + chaque composant vérifie `prefersReducedMotion()`).
- **Globe** : cobe 2 (WebGL), chargé seulement quand il entre dans l'écran.
- **Hébergement** : Vercel, équipe « BSA » (`bsa-5ac2`), projet `bsa-site`, offre gratuite, région des fonctions
  `cdg1` (Paris, `vercel.json`). Chaque push sur `main` déploie. URL : https://bsa-site-rho.vercel.app
- **SEO** : `lib/seo.ts` (`pageMetadata()` : titre, description, canonical, hreflang FR/EN/x-default,
  Open Graph avec `public/og-image.png`). `app/sitemap.ts`, `app/robots.ts`, `app/manifest.ts`.
  **Indexation** : coupée (`noindex` + robots `Disallow: /`) tant que le site n'est pas servi depuis
  `bsa-company.com` (`isIndexable` dans `lib/site.ts`, basé sur `VERCEL_PROJECT_PRODUCTION_URL` ou
  `NEXT_PUBLIC_SITE_URL`). Forçable avec `SITE_INDEXABLE=true`.

## 3. Direction artistique : « le pochoir et le filet »

- **Idée** : BSA met des marques sur des produits (MDD des enseignes, logo des entreprises). Le logo est une didone
  découpée **au pochoir**, comme les marquages de caisses et de conteneurs : c'est le fil conducteur.
- **Le dégradé du logo ne vit que dans les filets** : cadre (`.frame`), filets (`.rule-gradient`), soulignés au
  survol (`.link-trace`). Jamais en grand aplat, jamais en fond de section.
- **Coupe pochoir** (`.stencil`) : une fente horizontale fine dans les très grands titres (une par ligne). Elle se
  referme au survol des panneaux d'accueil. À réserver aux titres d'affichage.
- **Cadre du logo** : se trace autour du premier écran au chargement ; reprend la forme des blocs importants
  (contact, encart « Bientôt »).
- **Univers Sourcing** (`data-theme="nuit"`) : nuit indigo, chaleur du carton kraft, tôle ondulée de conteneur.
  Sérieux, puissant, chaleureux.
- **Univers Entreprises** (`data-theme="lumiere"`) : blanc, lilas, orchidée ; objets mis en scène façon fiche
  produit (lumineux, premium).
- **Groupe** (`data-theme="brume"`) : papier froid légèrement lilas.
- **Mouvement** : une seule séquence orchestrée au chargement (cadre qui se trace, fente du pochoir qui se referme,
  textes qui montent) ; ensuite, seulement ce qui répond à l'utilisateur (survol, défilement).
- **À éviter** (déjà écarté volontairement) : étiquettes en capitales au-dessus des titres, numérotation 01/02/03
  hors vraie séquence, mot isolé en italique ou en couleur dans un titre, flèches « → » collées aux boutons,
  cartes identiques avec ombre grise, violet « startup IA » en aplat.

### Palette (`app/globals.css`, `@theme`)

| Jeton | Valeur | Usage |
|---|---|---|
| `indigo` | `#34259E` | début du dégradé des lettres ; accent Sourcing sur fond clair |
| `indigo-vif` | `#3A2AB0` | début du dégradé du cadre ; sélecteur Sourcing |
| `orchidee` | `#A86DC9` | fin du dégradé des lettres |
| `orchidee-vif` | `#B06CD6` | fin du dégradé du cadre |
| `orchidee-encre` | `#7A3FA8` | accent Entreprises lisible (AA sur blanc : 6,8:1) |
| `rose` | `#E8B9D8` | touches Entreprises |
| `nuit` | `#130E37` | fond sombre (Sourcing, chiffres, pied de page) |
| `nuit-haute` / `nuit-basse` | `#1D1652` / `#0C0826` | surfaces sombres |
| `encre` | `#1B1639` | texte sur fond clair |
| `ardoise` | `#59547A` | texte secondaire clair (6,5:1 sur brume) |
| `voile` | `#BCB6DB` | texte secondaire sombre (9,5:1 sur nuit) |
| `brume` | `#F6F4FA` | fond clair du groupe |
| `lilas` | `#EEE8F8` | surface claire Entreprises |
| `kraft` / `kraft-clair` / `kraft-fonce` | `#C9A274` / `#E6CFAC` / `#8A6A43` | chaleur Sourcing (sur fond sombre uniquement) |

Variables sémantiques par thème (`[data-theme]`) : `--bg`, `--surface`, `--fg`, `--fg-muted`, `--line`,
`--accent`, `--accent-contrast`, `--accent-ink`, `--focus`. Utilitaires Tailwind : `bg-tint`, `text-tint-ink`,
`text-fg`, `text-fg-muted`, `border-line`…

### Typographies (`lib/fonts.ts`, via `next/font`)

- **Bodoni Moda** (titres) : didone à fort contraste, la plus proche du logo (serif à empattements filiformes et
  déliés très fins). Axe optique `opsz` : les déliés s'affinent automatiquement dans les très grands titres.
  C'est elle qui porte la coupe « pochoir ».
- **Archivo** (texte courant) : grotesque robuste, sobre, très lisible ; l'association didone + grotesque est celle
  de la presse de mode et de l'affiche. Son axe de largeur `wdth` donne les étiquettes étroites façon marquage
  logistique (`.tag-mark`, `wdth 72`) sans charger de troisième police.
- Échelle (utilitaires `type-*`, **ne pas utiliser** `text-small` etc., qui entrent en conflit avec la fusion de
  classes) : `type-micro` 13 px · `type-small` 15 px · `type-body` 17 px · `type-lead` 18→22 px ·
  `type-display-s` 26→38 px · `type-display-m` 36→68 px · `type-display-l` 44→104 px · `type-display-xl` 56→184 px.
- Typographie française : espaces insécables avant `? ! ; :` et dans « 9 h », « 48 h », « 20 ans » (déjà dans
  `messages/fr.json`, à conserver).

### Espacements, rayons, ombres

- `--gutter` (marges latérales fluides), `--section-y` (rythme vertical des sections), conteneur `.container-bsa`
  (max 1440 px), grille 12 colonnes en desktop.
- Rayons : `rounded-xs` 2 px (boutons), `sm` 4 px, `md` 8 px. Le logo est un rectangle net : pas d'arrondis marqués.
- Ombres teintées indigo : `shadow-objet`, `shadow-flottant`, `shadow-panneau`.
- Courbes : `--ease-porte` (ouverture de porte), `--ease-sortie`, `--ease-ressort`.

## 4. Composants

| Composant | Rôle |
|---|---|
| `components/ui/button.tsx` | Bouton shadcn adapté : `solid` (accent de l'univers), `frame` (cadre du logo), `ghost`, `inverse` ; tailles `sm` `md` `lg` |
| `components/ui/section-heading.tsx` | Titre de section (filet en dégradé + Bodoni + chapeau) |
| `components/layout/site-header.tsx` | En-tête fixe : logo, sélecteur d'univers, navigation, FR/EN, devis ; thème selon l'univers |
| `components/layout/universe-switch.tsx` | Sélecteur [Sourcing \| Entreprises], toujours visible |
| `components/layout/mobile-menu.tsx` | Menu plein écran (< 1024 px), adapté du composant 21st.dev « Immersive Full Screen Navigation » |
| `components/layout/site-footer.tsx` | Pied de page complet |
| `components/layout/whatsapp-button.tsx` | Bouton WhatsApp flottant |
| `components/home/*` | Sections de l'accueil |
| `components/universe/coming-soon-hero.tsx` | Premier écran provisoire des univers |
| `components/visuals/*` | Visuels SVG d'attente (`ContainerWall`, `CartonStack`, `BrandedObjects`) + globe (`ProductionGlobe`, adapté du composant 21st.dev « COBE Globe ») |
| `components/motion/*` | Lenis, chargeur GSAP, `ScrollWords`, `DoorReveal`, `Odometer`/`DrumWord`, `Marquee` |

**21st.dev** : l'offre gratuite limite à **2 récupérations de code par jour**. Session 1 : globe COBE et menu plein
écran récupérés et adaptés. Les autres composants repérés (« Mechanical Odometer », « Scroll word reveal »,
« Infinite Marquee ») ont été réécrits dans le même esprit. Pour les sessions suivantes : en récupérer 2 par jour,
ou passer à l'offre payante.

## 5. Structure des dossiers

```
app/
  [locale]/            layout racine (html, polices, en-tête, pied, WhatsApp), pages FR/EN
    page.tsx           accueil
    sourcing/          univers Sourcing
    entreprises/       univers Entreprises (/en/business)
    mentions-legales/  (/en/legal-notice)
    not-found.tsx      404 localisée ; [...rest]/ envoie toute URL inconnue vers la 404
  global-not-found.tsx 404 hors routes
  globals.css          design system (jetons, thèmes, utilitaires)
  sitemap.ts robots.ts manifest.ts icon.svg apple-icon.png favicon.ico
brand/logo-bsa/        sources du logo (LISEZMOI.txt) — ne pas modifier
components/            ui/, layout/, home/, universe/, visuals/, motion/
docs/images-a-generer.md  emplacements d'images + prompts
i18n/                  routing.ts, navigation.ts, request.ts
lib/                   site.ts (coordonnées, URL, indexation), seo.ts, fonts.ts, universe.ts, utils.ts
messages/              fr.json, en.json (tous les textes)
proxy.ts               middleware next-intl (Next 16)
public/brand/          logos SVG (+ sprite.svg avec le symbole des lettres)
```

## 6. Conventions de code

- TypeScript strict, zéro erreur `tsc`, `eslint` et console. Vérifier avec `npx tsc --noEmit && npm run lint`.
- **Tous les textes dans `messages/fr.json` et `messages/en.json`**, jamais en dur dans les composants
  (exception : contenus `TODO-RAPHY` provisoires).
- Composants serveur par défaut ; `"use client"` seulement pour l'interactivité. Les composants client reçoivent
  les namespaces `common`, `header`, `menu` (voir `CLIENT_NAMESPACES` dans le layout) ; sinon passer les textes en props.
- Liens internes : `Link` / `getPathname` de `@/i18n/navigation` avec les chemins internes (`/entreprises`), jamais
  les chemins traduits.
- Chaque section déclare son ambiance avec `data-theme`. Les couleurs passent par les variables sémantiques.
- Animations : CSS d'abord ; Motion pour l'interface ; GSAP uniquement pour le défilement (import dynamique).
  Toujours prévoir l'état final sans JavaScript et le mouvement réduit.
- Accessibilité : AA minimum (contrastes calculés dans la palette), navigation clavier, `aria-*`, lien
  d'évitement « Aller au contenu », focus visible (`--focus`).
- Images : chaque emplacement a un `data-image-slot` documenté dans `docs/images-a-generer.md`.
- Commits : messages clairs en français (`feat:`, `fix:`, `docs:`, `chore:`), identité git locale
  `bscompp <364440106+bscompp@users.noreply.github.com>`. Pousser à la fin de chaque grande étape.

## 7. Commandes

```bash
npm run dev      # http://localhost:3000
npm run build    # build de production (toutes les pages sont statiques)
npm run lint
npx tsc --noEmit
```

## 8. Ne pas toucher (tant qu'une session dédiée ne l'a pas prévu)

Le domaine `bsa-company.com`, ses DNS, le site actuel et les e-mails. Le nouveau site ne tourne que sur l'URL Vercel.

## 9. TODO-RAPHY (informations à fournir)

- [ ] Numéro **WhatsApp** au format international (`lib/site.ts` → `whatsapp`). En attendant, le bouton mène au contact.
- [ ] URL exacte de la page **LinkedIn** « BSA Company » (`lib/site.ts` → `linkedin`, actuellement une recherche LinkedIn).
- [ ] **Mentions légales** : raison sociale, forme juridique, capital, siège, RCS, TVA, directeur de la publication,
      adresse de l'hébergeur à vérifier (`app/[locale]/mentions-legales/page.tsx`).
- [ ] **Politique de confidentialité / RGPD** (le lien du pied de page pointe pour l'instant vers les mentions légales).
- [ ] Univers Entreprises : **délai de livraison** et **quantités minimales** (non communiqués, ne pas inventer).
- [ ] Nom de marque éventuel de l'activité Entreprises.
- [ ] Fichiers officiels des logos **Apple** et **Samsung** (cités seulement par écrit pour l'instant).
- [ ] Images IA à générer (`docs/images-a-generer.md`).
- [ ] Liste des **salons** et **actualités** (structure prévue côté Sourcing).

## 10. État à la fin de la session 1 (3 décembre 2026)

- Fait : accueil complet FR/EN, en-tête et menu mobile, pied de page, WhatsApp, pages univers « Bientôt »,
  mentions légales (gabarit), 404, SEO de base. Captures : `docs/captures/`.
- Lighthouse (URL Vercel, mobile, médiane de 3 mesures sur l'accueil) : **performance 94**, accessibilité 100,
  bonnes pratiques 100, SEO 69. Desktop : 100 / 100 / 100 / 69.
  Le SEO à 69 vient **uniquement** du `noindex` volontaire de la prévisualisation ; avec l'indexation ouverte
  (`SITE_INDEXABLE=true`, même code), SEO = 100. Pages `/sourcing`, `/entreprises`, `/en` : performance 95–96.
- LCP réellement observé ≈ FCP (< 0,2 s) ; le LCP simulé par Lighthouse (2,7–3,2 s) est surtout dû au poids des
  polices et du JavaScript initial sur 4G lente. Pistes si besoin : alléger Bodoni Moda (axe `opsz` = 88 Ko),
  réduire le JavaScript client.

## 11. Plan des prochaines sessions

1. **Univers Sourcing** (`/sourcing`) — structure inspirée d'all-aboutbrands.com (sans copier) : proposition de
   valeur, parcours par rayons (épicerie, DPH), « comment ça marche » en 4 étapes (vraie séquence : numérotation
   justifiée), devis sans compte, WhatsApp partout, FAQ, salons, actualités, mises en situation du logo
   (camions, conteneurs, cartons).
2. **Univers Entreprises** (`/entreprises`, `/en/business`) — les trois pôles, mise en valeur produit façon Apple,
   configurateur 3D **« Votre logo partout »** (react-three-fiber : l'utilisateur dépose son logo et le voit sur
   mug, gourde, doudoune, housse…), Apple et Samsung (logos officiels).
3. **Formulaires de devis + Supabase** — un formulaire par univers, sans compte, remplaçant les liens `mailto:`
   (`components/home/contact-section.tsx`, boutons « Demander un devis »), notifications e-mail, protection anti-spam.
4. **Mentions légales et RGPD** — pages complètes, politique de confidentialité, bandeau cookies seulement si un
   outil de mesure est ajouté.
5. **Migration du domaine** — brancher `bsa-company.com` sur Vercel, définir `NEXT_PUBLIC_SITE_URL`, vérifier que
   l'indexation s'ouvre (robots, `noindex` retiré automatiquement), **redirections 301** des anciennes URL du site
   actuel vers les nouvelles (inventaire à faire), Search Console, sitemap.
