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
Rayons validés : Épicerie salée, Épicerie sucrée, Boissons, Apéritif, Café et thé, Hygiène, Beauté, Entretien,
MDD, One Shot (`lib/rayons.ts`).

**Entreprises** (nouvelle activité, pas encore de nom de marque) : équipement des entreprises.
Trois pôles : personnalisation de tout le matériel au logo de l'entreprise ; fournitures et consommables de bureau
(café…) livrés selon la consommation ; tech (revendeur Apple et Samsung).
Cibles : DRH, office managers, services achats, services généraux.

### Chiffres validés (les SEULS autorisés)

- Sourcing : 20+ ans d'expérience · des centaines d'usines partenaires · **des dizaines de pays de production,
  surtout la France, l'Espagne et le Portugal** · des centaines d'enseignes et de clients servis · devis sous 48 h.
- Entreprises : des dizaines de produits personnalisables · des milliers de salariés déjà équipés.

**N'inventer jamais** de nom de client, témoignage, chiffre, logo partenaire ou certification, et ne jamais
**déduire** un chiffre (ex. compter les pays cités). Ce qui manque reste en `TODO-RAPHY` (voir §9).

### Coordonnées publiques

09 70 70 95 26 (+33 9 70 70 95 26 en anglais) · contact@bsa-company.com · du lundi au vendredi, 9 h – 19 h ·
LinkedIn « BSA Company ». Centralisées dans `lib/site.ts`.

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
  | Entreprises | `/entreprises` | `/en/business` |
  | Mentions légales | `/mentions-legales` | `/en/legal-notice` |

  La langue est lue via `next/root-params` dans `i18n/request.ts`. Pas de détection de langue ni de cookie.
  Les clés de `pathnames` sont les dossiers de `app/[locale]/`.
- **Animations** : CSS pour l'essentiel (survol des vignettes, panneaux du premier écran, bandeau défilant,
  méga-menus) ; Motion pour le menu mobile (chargé à la demande) ; Lenis pour le défilement fluide ;
  GSAP + ScrollTrigger restent disponibles (`components/motion/gsap.ts`, import dynamique) pour la narration au
  défilement des pages univers. `prefers-reduced-motion` toujours respecté.
- **Globe** : cobe 2 (WebGL, noir et gris), chargé seulement quand il entre dans l'écran.
- **Hébergement** : Vercel, équipe « BSA » (`bsa-5ac2`), projet `bsa-site`, offre gratuite, fonctions à Paris
  (`cdg1`, `vercel.json`). Chaque push sur `main` déploie. URL : https://bsa-site-rho.vercel.app
- **SEO** : `lib/seo.ts` (`pageMetadata()`), `app/sitemap.ts`, `app/robots.ts`, `app/manifest.ts`, hreflang
  FR/EN/x-default. **Indexation coupée** tant que le site n'est pas servi depuis `bsa-company.com`
  (`isIndexable` dans `lib/site.ts`) ; forçable avec `SITE_INDEXABLE=true`.

## 3. Direction artistique (session 1 bis — remplace la DA « pochoir » de la session 1)

**Pourquoi ce changement** : le patron de BSA veut un site visuellement aligné sur les grands sites de
distribution B2B, et en particulier sur le site de référence étudié en session 1 bis (fiche détaillée,
captures et mesures : `docs/reference-all-aboutbrands.md` et `docs/captures/reference/`, **non versionnés**, car
le dépôt est public). La DA éditoriale précédente (didone « pochoir », fonds indigo, violet) est abandonnée.

**Principes**
- Fonds **blanc cassé** et **gris chauds très clairs**, encre **noire**, titres en **grotesque épaisse**,
  boutons principaux **noirs**, cartes **arrondies**, et une place énorme pour les **photos**.
- **Aucun violet, aucun indigo.** Palette noir / blanc / gris. **La couleur vient uniquement des photos**
  (et, en attendant les images IA, des aplats colorés des emplacements photo).
- Structure « site de distribution » : barre d'annonce noire, en-tête collant (logo, sélecteur d'univers à la
  place d'une barre de recherche, bouton contour + bouton noir), 2e ligne de menu avec méga-menus et pastilles,
  premiers écrans photo avec voile sombre, sur-titre à trait, très gros titre, deux boutons (blanc plein + contour),
  lignes cochées, carte de chiffres ; grilles de vignettes photo ; étapes ; FAQ ; bloc d'appel final sombre ;
  pied de page sombre.
- Le **système à deux univers** reste : sélecteur [Sourcing | Entreprises] dans l'en-tête (toujours visible,
  2e ligne collante en mobile) et premier écran de l'accueil en **deux panneaux photo** (le panneau survolé
  s'élargit et révèle sa carte de chiffres).
- **Logo** : `public/brand/logo-bsa-noir.svg` sur fond clair, `logo-bsa-blanc.svg` sur fond sombre.
  Ne jamais modifier les fichiers du logo (`brand/logo-bsa/` = sources). Favicon, icônes et image de partage
  ont été régénérés en noir et blanc à partir du logo noir (mêmes noms de fichiers).
- Pas de recherche factice : BSA n'a pas de catalogue en ligne, d'où le sélecteur d'univers à la place.

### Palette (`app/globals.css`, `@theme`)

| Jeton | Valeur | Usage |
|---|---|---|
| `encre` | `#0E0F12` | texte, boutons noirs, barre d'annonce, sections et blocs sombres |
| `encre-2` | `#4E5460` | texte secondaire (7,4:1 sur papier) |
| `encre-3` | `#6B707B` | texte tertiaire, **jamais sur fond gris** (4,3:1) |
| `papier` | `#FCFCFB` | fond de page |
| `blanc` | `#FFFFFF` | cartes |
| `gris` | `#EFEFEA` | sections grises, pastilles, bandes |
| `trait` / `trait-fort` | `#DCDBD3` / `#C6C5BC` | filets et bordures / bordures des boutons contour |
| `nuit` / `nuit-2` | `#0B0C0F` / `#17181D` | pied de page / surfaces sombres |

Ambiances par section : `data-theme="clair" | "gris" | "sombre"` (variables `--bg`, `--fg`, `--fg-muted`,
`--line`, `--line-strong`, `--focus` ; utilitaires `text-fg`, `text-fg-muted`, `border-line`…).
Couleurs des emplacements photo : `lib/rayons.ts` (`tone`), vives, jamais violettes.

### Typographies (`lib/fonts.ts`)

- **Bricolage Grotesque** (titres, 800 ; 700 pour les titres de carte), variable avec axe optique `opsz`.
- **IBM Plex Sans** (texte, boutons, étiquettes ; 400 et 600 seulement, pour la performance).
- Classes : `title-xl` (42 → 78 px, −0,025 em), `title-l` (26 → 38 px), `title-m` (22 → 30 px), `title-s` (19 px),
  `eyebrow` (12 px, capitales, +0,1 em, trait de 26 px). Tailles de texte : `type-micro` 12,5 · `type-small` 14,5 ·
  `type-body` 16 · `type-lead` 18 px. Ne pas utiliser `text-small`, etc. (conflit avec la fusion de classes).
- Typographie française : espace insécable avant `? ! ; :` et dans « 9 h », « 48 h », « 20 ans »
  (U+00A0 : l'espace fine U+202F n'existe pas dans ces polices).

### Formes, ombres, grille

- Conteneur `.container-bsa` : max 1440 px, marges 22 → 28 px. Sections : `--section-y`.
- Arrondis : boutons `rounded-md` 10 px · pastilles `rounded-sm` 8 px · carte de chiffres `rounded-lg` 14 px ·
  vignettes `rounded-xl` 16 px · cartes d'étapes `rounded-2xl` 20 px · grands blocs `rounded-3xl` 24 px.
- Ombres : `shadow-menu` (méga-menus), `shadow-carte` (survol des cartes), `shadow-flottant` (WhatsApp).
- Survol des cartes : montée de 4 px + ombre + zoom de la photo (`--ease-carte`).

## 4. Composants

| Composant | Rôle |
|---|---|
| `components/ui/button.tsx` | Variantes `noir`, `contour`, `blanc`, `contourBlanc` ; tailles `sm` `md` `lg` |
| `components/ui/section-head.tsx` | Sur-titre + titre + chapeau + lien « Voir tout → » |
| `components/visuals/photo-slot.tsx` | Emplacement photo (aplat coloré ou `next/image` dès que `src` existe) |
| `components/layout/announcement-bar.tsx` | Barre d'annonce noire (3 arguments ; un à la fois en mobile) |
| `components/layout/site-header.tsx` | En-tête collant + 2e ligne de menu + méga-menus (`mega-menu.tsx`) |
| `components/layout/universe-switch.tsx` | Sélecteur [Sourcing \| Entreprises] |
| `components/layout/mobile-menu.tsx` | Menu mobile, chargé à la demande |
| `components/layout/site-footer.tsx`, `whatsapp-button.tsx`, `locale-switch.tsx`, `logo.tsx` | Pied, WhatsApp, FR/EN, logo |
| `components/home/*` | Accueil : `hero-split`, `facts-band`, `rayons-grid`, `entreprises-poles`, `how-it-works`, `group-section`, `why-bsa`, `faq-section`, `final-cta` |
| `components/universe/coming-soon-hero.tsx` | Premier écran des pages univers |
| `components/visuals/production-globe.tsx` | Globe (adapté du composant 21st.dev « COBE Globe ») |

**21st.dev** : l'offre gratuite limite à 2 récupérations de code par jour (globe COBE et menu plein écran
récupérés en session 1).

## 5. Structure des dossiers

```
app/
  [locale]/            layout racine, accueil, sourcing/, entreprises/, mentions-legales/, not-found, [...rest]/
  global-not-found.tsx globals.css sitemap.ts robots.ts manifest.ts icon.svg apple-icon.png favicon.ico
brand/logo-bsa/        sources du logo (ne pas modifier)
components/            ui/, layout/, home/, universe/, visuals/, motion/
docs/                  images-a-generer.md, captures/ (+ reference*, non versionné)
i18n/                  routing.ts, navigation.ts, request.ts
lib/                   site.ts, seo.ts, fonts.ts, rayons.ts, universe.ts, utils.ts
messages/              fr.json, en.json (tous les textes)
proxy.ts
```

## 6. Conventions de code

- TypeScript strict, zéro erreur `tsc`, `eslint` et console : `npx tsc --noEmit && npm run lint`.
- **Tous les textes dans `messages/fr.json` et `messages/en.json`**. Composants client : namespaces
  `common`, `header`, `menu`, `rayons`, `poles` (voir `CLIENT_NAMESPACES` dans le layout).
- Composants serveur par défaut. Liens internes via `@/i18n/navigation` avec les chemins internes.
- Chaque section déclare son ambiance (`data-theme`). Pas de couleur en dur hors palette, sauf les `tone`
  des emplacements photo.
- Accessibilité : AA minimum, clavier, `aria-*`, lien d'évitement, focus visible, FAQ en `details/summary`.
- Images : chaque emplacement a un `data-image-slot` documenté dans `docs/images-a-generer.md`.
- Commits en français (`feat:`, `fix:`, `docs:`, `chore:`), identité git locale
  `bscompp <364440106+bscompp@users.noreply.github.com>`.

## 7. Commandes

```bash
npm run dev      # http://localhost:3000
npm run build    # toutes les pages sont statiques
npm run lint
npx tsc --noEmit
```

## 8. Ne pas toucher (sans session dédiée)

Le domaine `bsa-company.com`, ses DNS, le site actuel et les e-mails.

## 9. TODO-RAPHY (informations à fournir)

- [ ] Numéro **WhatsApp** (`lib/site.ts`). En attendant, le bouton mène au contact.
- [ ] URL exacte de la page **LinkedIn** « BSA Company » (`lib/site.ts`).
- [ ] **Logos officiels des marques distribuées** pour le bandeau sous le premier écran (`facts-band.tsx`) :
      la liste sera fournie dans le prompt de la session 2.
- [ ] **Logos officiels Apple et Samsung**.
- [ ] **Mentions légales** (raison sociale, forme, capital, siège, RCS, TVA, directeur de la publication, hébergeur).
- [ ] **Politique de confidentialité / RGPD**.
- [ ] Entreprises : **délai de livraison** et **quantités minimales** ; nom de marque éventuel.
- [ ] Images IA (`docs/images-a-generer.md`).
- [ ] Salons, actualités, promotions par période (sections de la référence non reprises faute de contenu).

## 10. État à la fin de la session 1 bis (3 décembre 2026)

- Les 4 étapes « Comment ça marche » sont **validées** par BSA (3 décembre 2026).
- Toute la DA refaite (accueil, pages univers, mentions légales, 404, en-tête, menus, pied de page), icônes et
  image de partage en noir et blanc. Corrections : « Des dizaines de pays de production », marquage « BSAU » supprimé
  (avec l'ancien visuel de conteneur), plus aucun chiffre déduit.
- Captures : `docs/captures/` (accueil) ; comparaison avec la référence : `docs/captures/comparaison/` (local).
- Lighthouse (URL Vercel, mobile, accueil, 3 mesures) : **performance 97**, accessibilité 100, bonnes pratiques 100,
  SEO 69 (uniquement le `noindex` volontaire de la prévisualisation ; 100 avec `SITE_INDEXABLE=true`).
  `/sourcing` 98, `/en/business` 99. Desktop : 100 / 100 / 100.

## 11. Plan des prochaines sessions

1. **Univers Sourcing** — pages rayons (une par rayon de `lib/rayons.ts`), MDD, One Shot, « comment ça marche »,
   devis sans compte, FAQ dédiée, salons et actualités (si contenus fournis), photos IA intégrées.
2. **Univers Entreprises** — les trois pôles, configurateur 3D **« Votre logo partout »** (react-three-fiber),
   Apple et Samsung (logos officiels).
3. **Formulaires de devis + Supabase** — remplacer les liens `mailto:` (accueil, pages univers), anti-spam.
4. **Mentions légales et RGPD**.
5. **Migration du domaine** — `bsa-company.com` sur Vercel, `NEXT_PUBLIC_SITE_URL`, indexation ouverte,
   **redirections 301** des anciennes URL, Search Console.
