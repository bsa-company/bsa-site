# Images du site BSA Company (sessions 2 bis et 3)

Le site est noir, blanc et gris : **la couleur vient des photos** (et des logos de marques). Les 18 photos livrées le
3 décembre 2026 sont **toutes intégrées** (session 2 bis, 4 décembre 2026), ainsi que les 8 photos de produits du
configurateur (session 3, partie D). Les emplacements sans photo affichent
toujours un fond uni (gris 100 `#F2F2F0` ou anthracite `#161616`), un grain très léger et une icône liée au sujet
(règle A2 de CLAUDE.md) : le composant `<Media>` reste en place pour les emplacements futurs.

## Comment brancher ou remplacer une image

1. Optimiser l'original (PNG/JPEG, jamais modifié) :
   `node scripts/optimize-images.mjs <dossier-des-originaux>` — WebP qualité 82, sRGB, largeur maximale 2400 px
   (16:9) ou 1600 px (4:5 et carrés), jamais d'agrandissement, échec au-delà de 400 Ko. Les noms de fichiers source
   attendus et les destinations sont dans le script (`MAP`).
2. Ou déposer directement le fichier WebP **exactement** au chemin indiqué ci-dessous (dans `public/`).
3. Redéployer. `<Media>` (`components/visuals/media.tsx`) détecte le fichier au build (`lib/media.ts`) et l'affiche avec
   `next/image` (`sizes` réglés, `placeholder="blur"` généré automatiquement). Les premiers écrans à double cadrage
   (16:9 / 4:5) passent par `components/visuals/art-directed-media.tsx` (`<picture>`, préchargement par requête média).

Dans le HTML, chaque emplacement porte `data-image-slot="…"` (colonne « Emplacement »).

## Règles communes

- **Format** : WebP qualité 82, sRGB. Recadrage en `object-fit: cover` partout ; respecter les zones utiles.
- **Style** : lumière nette, rendu haut de gamme, aucun visage, aucun filigrane.
- **Marques réelles** : les photos des rayons montrent **volontairement** de vrais produits de marque, à la demande de
  la direction (les marques citées dans `docs/marques.md`). L'univers Entreprises utilise une marque fictive
  (« NOVA ») pour illustrer la personnalisation.
- **Logo BSA** : les générateurs déforment les logos. Générer une zone vierge, puis incruster le vrai logo depuis
  `brand/bsa-company-2026/png/bsa-company-blanc.png` (fond sombre) ou `bsa-company-noir.png` (fond clair), en
  respectant la charte (marge de 2 jambages, version « petite taille » sous 60 px de haut).
  **Photos du camion au nouveau logo** (session 11, 18 décembre 2026) : les 3 photos qui portaient l'ancien logo
  (« BSA » au pochoir dans un cadre) sont remplacées par les versions de BSA où seul le logo de la remorque change
  (`~/Desktop/bsa-images/nouveau-logo/`, logo BSA Company blanc). Mêmes fichiers servis, cadrages et dimensions :
  | Fichier | Format | Où elle s'affiche |
  |---|---|---|
  | `public/images/accueil/sourcing.webp` | WebP 1122 × 1402 (4:5), 76 Ko | Premier écran de l'accueil, panneau Sourcing (toutes tailles) ; premier écran de /sourcing sous 1024 px |
  | `public/images/sourcing/hero.webp` | WebP 1672 × 941 (16:9), 78 Ko | Premier écran de /sourcing dès 1024 px |
  | `public/images/commun/camion-gros-plan.webp` | WebP 1672 × 941 (16:9), 103 Ko | Bloc d'appel final (voile noir 75 %) de l'accueil, de /sourcing et de /entreprises |

  Les fichiers livrés étaient plus petits (980 × 1225 et 1456 × 819, WebP sous une extension .png) : ils ont été
  agrandis aux dimensions ci-dessus (Lanczos, recadrage de 1 px au plus) dans un dossier temporaire, puis passés par
  `node scripts/optimize-images.mjs` (WebP qualité 82) ; les originaux ne sont pas modifiés. Miniatures floues
  régénérées au build (`lib/media.ts`). Plus aucune image de `public/images/` ne montre l'ancien logo.
- **Textes alternatifs** : FR et EN, descriptifs, dans `messages/*.json` → `images.*`.

---

## A. Premiers écrans

| Emplacement | Fichier | Source livrée | Ratio · taille | Où | État |
|---|---|---|---|---|---|
| `accueil-sourcing` | `public/images/accueil/sourcing.webp` | `bsa-sourcing-accueil-4x5.png` | 4:5 · 1122 × 1402 | Accueil, panneau Sourcing ; `/sourcing` sous 1024 px | **intégrée** (nouveau logo, session 11) |
| `accueil-entreprises` | `public/images/accueil/entreprises.webp` | `bsa-entreprises-accueil-4x5.png` | 4:5 · 1122 × 1402 | Accueil, panneau Entreprises ; `/entreprises` sous 1280 px | **intégrée** |
| `sourcing-hero` | `public/images/sourcing/hero.webp` | `bsa-sourcing-hero-16x9.png` | 16:9 · 1672 × 941 | `/sourcing`, à partir de 1024 px | **intégrée** (nouveau logo, session 11) |
| `entreprises-hero` | `public/images/entreprises/hero.webp` | `bsa-entreprises-hero-16x9.png` | 16:9 · 1672 × 941 | `/entreprises`, à partir de 1280 px | **intégrée** |
| `cta-camion` | `public/images/commun/camion-gros-plan.webp` | `bsa-camion-gros-plan-16x9.png` | 16:9 · 1672 × 941 | Fond du bloc d'appel final (accueil, `/sourcing`, `/entreprises`), voile noir 75 % | **intégrée** (nouveau logo, session 11) |

Zones utiles et traitements :
- **Panneaux de l'accueil (4:5)** : texte en haut (blanc dans le ciel, voile noir 55 % → 0 % au milieu ; noir sur le
  mur, voile blanc 40 % → 0 %), sujet (camion BSA, produits NOVA) dans la moitié basse. Le mur clair n'occupe que les
  45 % du haut de la photo Entreprises : la hauteur des panneaux desktop est calculée pour que le texte tienne au-dessus
  de la doudoune sans couper les produits (voir `components/home/hero-split.module.css`). Pour une future version,
  prévoir **au moins 55 % de zone libre en haut**.
- **/sourcing (16:9)** : camion à droite (à partir de 42 % de la largeur), texte blanc à gauche sur un voile noir
  horizontal 65 % → 0 % (à 60 % de la largeur).
- **/entreprises (16:9)** : produits à droite, texte noir à gauche sur la zone claire, voile blanc 40 % → 0 %.

## B. Rayons — une image carrée par rayon

Utilisée à deux endroits : la carte de la grille des rayons (288 px de haut dès 1024 px, avec un cadrage par carte dans
`rayons-grid.tsx` ; 1:1 en tablette ; 4:5 en mobile, Jouets en 5:4 ; accueil et `/sourcing`) et le
premier écran de la page du rayon (photo carrée à droite en desktop, au-dessus du texte en mobile, arrondi 16 px).
Sur les cartes : titre blanc en bas à gauche, sur un voile noir 0 % (à 45 % de la hauteur) → 60 % (bas) ; aucun
élément important dans les 20 % du bas.

| Emplacement | Fichier | Source livrée | Ratio · taille | État |
|---|---|---|---|---|
| `rayon-salee` | `public/images/rayons/epicerie-salee.webp` | `rayon-epicerie-salee.png` | 1:1 · 1254 × 1254 | **intégrée** |
| `rayon-sucree` | `public/images/rayons/epicerie-sucree.webp` | `rayon-epicerie-sucree.png` | 1:1 · 1254 × 1254 | **intégrée** |
| `rayon-boissons` | `public/images/rayons/boissons.webp` | `rayon-boissons.png` | 1:1 · 1254 × 1254 | **intégrée** |
| `rayon-aperitif` | `public/images/rayons/aperitif.webp` | `rayon-aperitif.png` | 1:1 · 1254 × 1254 | **intégrée** |
| `rayon-cafe` | `public/images/rayons/cafe-the.webp` | `rayon-cafe-the.png` | 1:1 · 1254 × 1254 | **intégrée** |
| `rayon-hygiene` | `public/images/rayons/hygiene.webp` | `rayon-hygiene.png` | 1:1 · 1254 × 1254 | **intégrée** |
| `rayon-beaute` | `public/images/rayons/beaute.webp` | `rayon-beaute.png` | 1:1 · 1254 × 1254 | **intégrée** |
| `rayon-entretien` | `public/images/rayons/entretien.webp` | `rayon-entretien.png` | 1:1 · 1254 × 1254 | **intégrée** |
| `rayon-jouets` | `public/images/rayons/jouets.webp` | `rayon-jouets.png` | 1:1 · 1254 × 1254 | **intégrée** (session 15, 151 Ko) |
| `rayon-jouets-marques` | `public/images/rayons/jouets-marques.webp` | `rayon-jouets-marques.png` | 1:1 · 1254 × 1254 | **intégrée** (session 15, 265 Ko) : page Jouets seulement, partie « Les grandes marques de jouets » |
| `rayon-mdd` | `public/images/rayons/mdd.webp` | `rayon-mdd.png` | 1:1 · 1254 × 1254 | **intégrée** |
| `rayon-oneshot` | `public/images/rayons/one-shot.webp` | `rayon-one-shot.png` | 1:1 · 1254 × 1254 | **intégrée** |

## C. Univers Entreprises — les trois pôles (accueil)

Cartes photo carrées : titre blanc en bas à gauche (même voile que les rayons), texte du pôle sous la photo.

| Emplacement | Fichier | Source livrée | Ratio · taille | État |
|---|---|---|---|---|
| `entreprises-logo` | `public/images/entreprises/pole-logo.webp` | `pole-personnalisation.png` | 1:1 · 1254 × 1254 | **intégrée** |
| `entreprises-supplies` | `public/images/entreprises/pole-fournitures.webp` | `pole-fournitures.png` | 1:1 · 1254 × 1254 | **intégrée** |
| `entreprises-tech` | `public/images/entreprises/pole-tech.webp` | `pole-tech.png` | 1:1 · 1254 × 1254 | **intégrée** |

Les mêmes photos servent au premier écran des pages pôles (`/entreprises/personnalisation`, `/fournitures`, `/tech`,
carrées à droite en desktop, au-dessus en mobile) et aux cartes 4:5 de `/entreprises`.
La photo du pôle Tech montre des produits Apple et Samsung : les **logos officiels** Apple et Samsung restent à fournir
(la page Tech n'affiche pour l'instant que du texte).

## D. Configurateur « Votre logo partout » (session 3)

8 photos de produits **vierges**, carrées, vue de face, fond `#F2F2F0`. Optimisées par
`node scripts/optimize-images.mjs ~/Desktop/bsa-images/configurateur` (WebP 82, carré exact recadré au centre si
besoin — le mug livré faisait 1268 × 1241). Utilisées par l'aperçu, les vignettes (72 px), la vue « Pack complet », la
démonstration de `/entreprises` et l'image téléchargée (PNG à la taille de la photo).

| Emplacement | Fichier | Source livrée | Taille | Ton | Emplacements d'impression |
|---|---|---|---|---|---|
| `configurateur-mug` | `public/images/configurateur/mug.webp` | `produit-mug.png` | 1241 × 1241 | clair, pâle | Face |
| `configurateur-gourde` | `public/images/configurateur/gourde.webp` | `produit-gourde.png` | 1254 × 1254 | sombre | Face |
| `configurateur-tshirt` | `public/images/configurateur/tshirt.webp` | `produit-tshirt.png` | 1254 × 1254 | clair, pâle | Cœur, Centre |
| `configurateur-sweat` | `public/images/configurateur/sweat.webp` | `produit-sweat.png` | 1254 × 1254 | sombre | Cœur, Centre |
| `configurateur-doudoune` | `public/images/configurateur/doudoune.webp` | `produit-doudoune.png` | 1254 × 1254 | sombre | Cœur |
| `configurateur-totebag` | `public/images/configurateur/totebag.webp` | `produit-totebag.png` | 1254 × 1254 | clair, pâle | Centre |
| `configurateur-housse` | `public/images/configurateur/housse.webp` | `produit-housse.png` | 1254 × 1254 | clair | Centre (perspective) |
| `configurateur-tapis` | `public/images/configurateur/tapis.webp` | `produit-tapis.png` | 1254 × 1254 | sombre | Centre, Coin (perspective) |

Zones d'impression : `lib/configurateur/produits.ts` (mesures commentées, en % de la photo). La housse (légèrement
de biais) et le tapis (vu d'en haut) ont un **plan** incliné en 3D (`perspective` en `cqw`, `rotateX`, `rotateY`,
`rotate`), ajusté par moindres carrés sur les 4 coins détectés sur la photo. **Toute nouvelle photo d'un produit
impose de remesurer sa zone** (et son plan s'il n'est pas de face). Logo d'exemple : `logo-exemple-nova.svg` (noir) et
`logo-exemple-nova-blanc.svg`, marque fictive dessinée pour le site.

## E. Plus utilisés

- `menu-sourcing`, `menu-entreprises` (menu mobile) : le menu mobile est un accordéon sans image.
- Bloc « Bientôt » de `/entreprises` : remplacé par la page complète (session 3).

## F. Autres fichiers déjà fournis

| Fichier | Usage |
|---|---|
| `public/og-image.png` (1200 × 630, noir et blanc) | Image de partage sur toutes les pages |
| `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`, `public/android-chrome-*.png` | Icônes (noir sur blanc) |
| `public/brands/*` | Logos des marques (voir `docs/marques.md`) |
| `public/images/carte-europe.svg` (+ `components/visuals/europe-map-data.ts`) | Carte de l'Europe, générée par `scripts/generate-europe-map.mjs` (Natural Earth 1:50m) |
