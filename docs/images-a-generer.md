# Images à générer — site BSA Company (session 2)

Le site est noir, blanc et gris : **la couleur viendra des photos** (et des logos de marques). En attendant, chaque
emplacement affiche un fond uni (gris 100 `#F2F2F0` ou anthracite `#161616`), un grain très léger et une icône liée
au sujet, **au ratio exact de la future photo** (règle A2 de CLAUDE.md).

## Comment brancher une image (aucun code à écrire)

1. Déposer le fichier **exactement** au chemin indiqué ci-dessous (dans `public/`).
2. Redéployer. Le composant `<Media>` (`components/visuals/media.tsx`) détecte le fichier au moment du build
   (`lib/media.ts`), l'affiche avec `next/image` (`sizes` réglés, `placeholder="blur"` généré automatiquement) et
   ajoute le voile noir dégradé (0 % en haut → 65 % en bas) là où du texte blanc passe sur la photo.

Dans le HTML, chaque emplacement porte `data-image-slot="…"` (identifiant de la colonne « Emplacement »).

## Règles communes

- **Format** : WebP qualité 80 (ou PNG/JPEG HD à convertir), sRGB, aux dimensions indiquées.
- **Style** : produits **génériques** photographiés en studio, **lumière nette** (douce et précise, ombres propres),
  **fond uni coloré propre au rayon**, cadrage centré, rendu haut de gamme et appétissant.
- **Aucun packaging de marque réelle**, aucun logo réel, aucun texte lisible, aucun visage, aucun filigrane.
  Les vraies marques n'apparaissent que par leurs logos officiels (bandeau des marques, `docs/marques.md`).
- **Logo BSA** : les générateurs déforment les logos. Générer une **zone vierge** (flanc de remorque, carton), puis
  incruster le vrai logo en retouche depuis `brand/logo-bsa/png/logo-bsa-blanc-2048.png` (fond sombre) ou
  `logo-bsa-noir-2048.png` (fond clair).
- **Recadrage** : toutes les images sont affichées en `object-fit: cover`. Respecter les zones utiles indiquées.

---

## A. Premier écran de /sourcing

| Emplacement | Fichier | Ratio · dimensions | Où |
|---|---|---|---|
| `sourcing-hero` | `public/images/sourcing/hero.webp` | 16:9 · **2880 × 1620 px** | `/sourcing`, `/en/sourcing`, premier écran pleine largeur (100svh moins l'en-tête, 640 à 880 px de haut). |

Zones utiles : texte blanc sur les **55 % de gauche** (garder cette zone sombre et calme), carte de chiffres en bas à
droite, sujet principal au **centre-droit**. En mobile (390 px), l'image est recadrée en hauteur au centre : le sujet
doit rester lisible dans le tiers central.

**Prompt**
```
Cinematic wide photograph of the open rear doors of a white semi-trailer truck (or an open 40-foot shipping
container) at a modern logistics dock at dusk, the cargo space packed to the ceiling with neatly stacked kraft
cardboard boxes on wooden pallets, a few unbranded grocery and household products visible (plain bottles, jars,
cans and packs with blank labels), a blank flat panel on the trailer side for a logo, crisp clean light from the dock
lamps, deep calm shadows on the left half of the frame for text overlay, subject on the centre-right, realistic,
premium B2B photography, no readable text, no real brand logos, no people's faces, 16:9
```
Après génération : incruster le logo BSA (blanc) sur le flanc de la remorque et sur 2 ou 3 cartons.

---

## B. Rayons — une image par rayon

**Une seule image par rayon**, utilisée à trois endroits : la carte de la grille des rayons (1:1, 4:5 en mobile, accueil
et `/sourcing`), et le premier écran de la page du rayon (bande large d'environ 2,7:1 en desktop, 4:5 en mobile).

Zones utiles : **produits disposés en frise horizontale au centre de l'image**, avec beaucoup de fond uni au-dessus et
au-dessous ; aucun élément important dans les 15 % du bas (titre blanc posé dessus, sous le voile).

| Emplacement | Fichier | Ratio · dimensions | Fond uni du rayon |
|---|---|---|---|
| `rayon-salee` | `public/images/rayons/epicerie-salee.webp` | 1:1 · **2400 × 2400 px** | rouge tomate |
| `rayon-sucree` | `public/images/rayons/epicerie-sucree.webp` | 1:1 · 2400 × 2400 | rose vif |
| `rayon-boissons` | `public/images/rayons/boissons.webp` | 1:1 · 2400 × 2400 | bleu cyan |
| `rayon-aperitif` | `public/images/rayons/aperitif.webp` | 1:1 · 2400 × 2400 | orange |
| `rayon-cafe` | `public/images/rayons/cafe-the.webp` | 1:1 · 2400 × 2400 | brun caramel |
| `rayon-hygiene` | `public/images/rayons/hygiene.webp` | 1:1 · 2400 × 2400 | turquoise |
| `rayon-beaute` | `public/images/rayons/beaute.webp` | 1:1 · 2400 × 2400 | rose poudré |
| `rayon-entretien` | `public/images/rayons/entretien.webp` | 1:1 · 2400 × 2400 | vert |
| `rayon-mdd` | `public/images/rayons/mdd.webp` | 1:1 · 2400 × 2400 | jaune |
| `rayon-oneshot` | `public/images/rayons/one-shot.webp` | 1:1 · 2400 × 2400 | rouge vif |

Base commune à ajouter à chaque prompt (`{COLOUR}` = fond du tableau) :
```
studio product photography, generic unbranded products with blank labels arranged in a horizontal row across
the middle of the frame, seamless plain {COLOUR} background filling the top and bottom of the image, crisp clean
studio light with soft precise shadows, premium commercial look, no readable text, no real brand logos,
no packaging from real brands, square 1:1, ultra detailed
```

| Rayon | Sujet (à combiner avec la base) |
|---|---|
| Épicerie salée | jars of tomato sauce, packs of dry pasta, a bowl of rice, canned vegetables, a bottle of olive oil, a few peppercorns and basil leaves |
| Épicerie sucrée | biscuit packs, chocolate bars, jars of jam and spread, breakfast cereal boxes, a few cookies and sugar cubes |
| Boissons | glass and plastic bottles of water, juice and soft drinks with blank labels, cans, a few ice cubes and water droplets |
| Apéritif | bowls of crisps, olives, peanuts and pretzels, snack bags with blank labels |
| Café et thé | coffee bags and capsules, whole coffee beans, tea boxes, a steaming cup on a small wooden block |
| Hygiène | shower gel, shampoo and soap bottles in white and pastel tones, toothbrushes, cotton, water droplets |
| Beauté | skincare jars, serum bottles with droppers, lipstick-like tubes, compact powders, a few petals |
| Entretien | detergent bottles, washing-up liquid, sponges, spray bottles, folded cleaning cloths, a few soap bubbles |
| MDD | a coherent family of private-label products across categories (jar, bottle, pack, box) sharing one identical blank white label design |
| One Shot | a stack of kraft cardboard boxes, one open with an assortment of mixed generic products, a few blank price tags |

Pour MDD et One Shot, des **cartons BSA** peuvent apparaître : prévoir une face vierge pour incruster le logo.

---

## C. Univers Entreprises (pages à construire en session 3)

| Emplacement | Fichier | Ratio · dimensions | Où |
|---|---|---|---|
| `entreprises-logo` | `public/images/entreprises/pole-logo.webp` | 4:3 · **2000 × 1500 px** | Accueil, carte du pôle « Votre logo partout » |
| `entreprises-supplies` | `public/images/entreprises/pole-fournitures.webp` | 4:3 · 2000 × 1500 | Accueil, carte « Fournitures et consommables » |
| `entreprises-tech` | `public/images/entreprises/pole-tech.webp` | 4:3 · 2000 × 1500 | Accueil, carte « Apple et Samsung » |
| `entreprises-hero` | `public/images/entreprises/hero.webp` | 16:9 · **2880 × 1620 px** | `/entreprises`, `/en/business`, premier écran |

**Prompt — Votre logo partout**
```
Studio photograph on a seamless warm orange background, crisp clean light, a neat flat-lay of corporate
merchandise all printed with the same small generic placeholder logo: white ceramic mug, matte insulated bottle,
navy puffer jacket, felt laptop sleeve, mouse mat, cotton t-shirt, premium commercial look, no readable text,
no real brand logos, 4:3
```
**Prompt — Fournitures et consommables**
```
Studio photograph on a seamless warm caramel background, crisp clean light, an office coffee station: coffee bags
and capsules with blank labels, paper cups, sugar sticks, notebooks, pens and office supplies neatly arranged,
premium commercial look, no readable text, no real brand logos, 4:3
```
**Prompt — Tech**
```
Studio photograph on a seamless graphite background, crisp clean light, a recent laptop, a smartphone, a wireless
earbuds case, chargers and braided cables arranged with precision, devices seen from angles where no manufacturer
logo is visible, sleek premium tech mood, no readable text, no logos, 4:3
```
**Prompt — Entreprises (premier écran)**
```
Wide bright photograph of a modern company lounge: an employee welcome kit laid out on a long wooden table —
mugs, bottles, puffer jackets, laptop sleeves and notebooks with one generic placeholder logo, laptops and
smartphones with no manufacturer logo visible, soft daylight, plants, calm left half of the frame for text,
realistic, premium, no readable text, no real brand logos, 16:9
```
Les logos officiels Apple et Samsung seront ajoutés à part, à partir des fichiers fournis par les marques.

---

## D. Plus utilisés depuis la session 2

- `accueil-hero-sourcing`, `accueil-hero-entreprises` (premier écran de l'accueil) : la partie B1 impose deux
  panneaux **unis** (noir et gris 100, avec grain). Ces deux photos ne sont plus prévues. *À confirmer par BSA.*
- `menu-sourcing`, `menu-entreprises` (menu mobile) : le menu mobile est désormais un accordéon sans image.

## E. Déjà fournis

| Fichier | Usage |
|---|---|
| `public/og-image.png` (1200 × 630, noir et blanc) | Image de partage sur toutes les pages |
| `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`, `public/android-chrome-*.png` | Icônes (noir sur blanc) |
| `public/brands/*` | Logos des marques (voir `docs/marques.md`) |
