# Images à générer — site BSA Company (DA « distribution B2B », session 1 bis)

Le nouveau style repose sur les **photos** : ce sont elles qui apportent la couleur (le reste du site est noir,
blanc et gris). En attendant les images IA, chaque emplacement affiche un aplat de couleur vive avec un léger
dégradé, **au format exact** de la future photo.

Dans le code, chaque emplacement porte `data-image-slot="…"` (composant `components/visuals/photo-slot.tsx`).
Pour brancher une image : déposer le fichier au chemin indiqué, puis passer `src` au `PhotoSlot` correspondant
(les chemins sont déjà notés dans `lib/rayons.ts`).

## Règles communes

- **Livraison** : WebP qualité 80 (ou PNG/JPEG HD à convertir), sRGB, aux dimensions indiquées.
- **Aucun packaging de marque réelle**, aucun logo de marque réelle (ni Apple, ni Samsung, ni enseigne) :
  uniquement des produits **génériques** (étiquettes unies, sans texte lisible) ou des **cartons BSA**.
  Les vraies marques n'apparaîtront que par leurs logos officiels, dans le bandeau des marques.
- **Logo BSA** : les générateurs déforment les logos. Générer avec une **zone vierge** (flanc de remorque, carton,
  étiquette), puis **incruster le vrai logo** en retouche depuis `brand/logo-bsa/png/logo-bsa-noir-2048.png`
  (fond clair) ou `logo-bsa-blanc-2048.png` (fond sombre). Si le générateur accepte une image de référence, la fournir.
- **Style des rayons** : photo de studio, produits mis en scène sur un **fond coloré vif et uni**, lumière
  **dramatique** (contraste fort, ombres nettes), cadrage serré, haut de gamme, appétissant.
- **Sans texte** dans l'image, sans visage identifiable, sans filigrane.
- **Recadrage** : toutes les images sont affichées en `object-fit: cover`. Garder le sujet dans les 70 % centraux.
  Les vignettes de rayon sont aussi recadrées en bandeau large dans le méga-menu : sujet bien centré.

---

## A. Premiers écrans de l'accueil (2 panneaux)

Le texte est posé sur la **moitié gauche** de chaque panneau, sous un voile sombre : garder cette zone calme ;
le sujet principal à **droite**. Le panneau s'élargit au survol : prévoir de la matière sur les bords.

| Identifiant | Fichier | Format | Emplacement |
|---|---|---|---|
| `accueil-hero-sourcing` | `public/images/accueil/hero-sourcing.webp` | 1:1 · **2400 × 2400 px** | `/` et `/en`, premier écran, panneau « Sourcing » (gauche en desktop, haut en mobile). Réutilisée dans le menu mobile (`menu-sourcing`). |
| `accueil-hero-entreprises` | `public/images/accueil/hero-entreprises.webp` | 1:1 · **2400 × 2400 px** | `/` et `/en`, premier écran, panneau « Entreprises ». Réutilisée dans le menu mobile (`menu-entreprises`). |

**Prompt — Sourcing**
```
Editorial wide-angle photograph of the open rear doors of a white semi-trailer truck (or a 40-foot shipping
container) at a modern logistics dock at golden hour, the cargo space packed to the ceiling with neatly stacked
kraft cardboard boxes on wooden pallets and colourful unbranded grocery and household products (plain bottles,
jars, cans and packs with blank labels), a forklift slightly out of focus on the right, warm low sun light
raking across the boxes, deep shadows on the left side of the frame for text overlay, a blank flat panel on the
trailer side for a logo, realistic, premium B2B photography, no readable text, no real brand logos, no people's
faces, square 1:1
```
Après génération : incruster le logo BSA (blanc) sur le flanc de la remorque et sur 2 ou 3 cartons.

**Prompt — Entreprises**
```
Bright premium photograph of a modern open-plan office desk by a large window, a curated set of corporate
merchandise all bearing the same small generic placeholder company logo (a simple circle with a diagonal line):
a white ceramic coffee mug, a matte insulated water bottle, a navy puffer jacket draped on a designer chair,
a felt laptop sleeve, and a recent smartphone lying face down (no manufacturer logo visible), soft natural
daylight, plants and light wood, calm left side of the frame for text overlay, objects on the right half,
realistic, Apple-style product clarity, no readable text, no real brand logos, square 1:1
```

---

## B. Rayons (Sourcing)

Utilisés dans la grille de l'accueil (vignettes carrées), le méga-menu « Sourcing » et le menu mobile.

| Identifiant | Fichier | Format | Fond conseillé |
|---|---|---|---|
| `rayon-salee` | `public/images/rayons/epicerie-salee.webp` | 1:1 · **1600 × 1600 px** | rouge tomate |
| `rayon-sucree` | `public/images/rayons/epicerie-sucree.webp` | 1:1 · 1600 × 1600 | rose vif |
| `rayon-boissons` | `public/images/rayons/boissons.webp` | 1:1 · 1600 × 1600 | bleu ciel / cyan |
| `rayon-aperitif` | `public/images/rayons/aperitif.webp` | 1:1 · 1600 × 1600 | orange |
| `rayon-cafe` | `public/images/rayons/cafe-the.webp` | 1:1 · 1600 × 1600 | brun chaud |
| `rayon-hygiene` | `public/images/rayons/hygiene.webp` | 1:1 · 1600 × 1600 | turquoise |
| `rayon-beaute` | `public/images/rayons/beaute.webp` | 1:1 · 1600 × 1600 | rose poudré |
| `rayon-entretien` | `public/images/rayons/entretien.webp` | 1:1 · 1600 × 1600 | vert |
| `rayon-mdd` | `public/images/rayons/mdd.webp` | 1:1 · 1600 × 1600 | jaune |
| `rayon-oneshot` | `public/images/rayons/one-shot.webp` | 1:1 · 1600 × 1600 | rouge vif |

Base commune à ajouter à chaque prompt :
```
studio product photography, products arranged on a seamless vivid {COLOUR} background, dramatic directional
light with crisp shadows, high contrast, glossy premium commercial look, generic unbranded packaging with blank
labels, no readable text, no real brand logos, centred composition, square 1:1, ultra detailed
```

| Rayon | Sujet (à combiner avec la base, `{COLOUR}` = fond conseillé) |
|---|---|
| Épicerie salée | jars of tomato sauce, packs of dry pasta, a bowl of rice, canned vegetables, olive oil bottle, scattered peppercorns and basil leaves |
| Épicerie sucrée | biscuit packs, chocolate bars, jars of jam and spread, breakfast cereal boxes, a few cookies and sugar cubes flying |
| Boissons | glass and plastic bottles of water, juice and soft drinks with blank labels, cans, ice cubes and water splash frozen mid-air |
| Apéritif | bowls of crisps, olives, peanuts and pretzels, snack bags with blank labels, a few crisps flying, festive mood |
| Café et thé | coffee bags and capsules, whole beans spilling, tea boxes, a steaming cup on a wooden block, warm spotlight from above |
| Hygiène | shower gel, shampoo and soap bottles in white and pastel, cotton, toothbrushes, water droplets, clean fresh mood |
| Beauté | skincare jars, serum bottles with droppers, lipstick-like tubes, compact powders, soft petals, elegant glossy look |
| Entretien | detergent bottles, dishwashing liquid, sponges, spray bottles, colourful cleaning cloths, soap bubbles in the air |
| MDD (marques de distributeur) | a neat range of identical-design private-label products across categories (jar, bottle, pack, box) sharing one blank white label design, showing a coherent store-brand family |
| One Shot | a stack of kraft cardboard boxes, one open with an assortment of mixed products spilling out, a few blank price tags, sense of a limited, one-off deal |

Pour MDD et One Shot, des **cartons BSA** peuvent apparaître : prévoir une face vierge pour incruster le logo.

---

## C. Pôles de l'univers Entreprises

Utilisés dans les cartes de l'accueil (4:3) et le méga-menu « Entreprises » (bandeau large).

| Identifiant | Fichier | Format | Sujet |
|---|---|---|---|
| `entreprises-logo` | `public/images/entreprises/pole-logo.webp` | 4:3 · **2000 × 1500 px** | Objets personnalisés |
| `entreprises-supplies` | `public/images/entreprises/pole-fournitures.webp` | 4:3 · 2000 × 1500 | Café et fournitures |
| `entreprises-tech` | `public/images/entreprises/pole-tech.webp` | 4:3 · 2000 × 1500 | Matériel tech |

**Prompt — Votre logo partout**
```
Studio photograph on a vivid warm orange seamless background, dramatic light, a flat-lay of corporate
merchandise all printed with the same small generic placeholder logo: white ceramic mug, matte insulated bottle,
navy puffer jacket, felt laptop sleeve, mouse mat, cotton t-shirt, premium commercial look, no readable text,
no real brand logos, 4:3
```

**Prompt — Fournitures et consommables**
```
Studio photograph on a warm brown seamless background, dramatic spotlight, an office coffee station: coffee bags
and capsules with blank labels, paper cups, sugar sticks, notebooks, pens and office supplies neatly arranged,
premium commercial look, no readable text, no real brand logos, 4:3
```

**Prompt — Tech**
```
Studio photograph on a dark graphite seamless background, dramatic rim light, a recent laptop, a smartphone,
wireless earbuds case, chargers and braided cables arranged with precision, devices seen from angles where no
manufacturer logo is visible, sleek premium tech mood, no readable text, no logos, 4:3
```
Les logos officiels Apple et Samsung seront ajoutés à part, à partir des fichiers fournis par les marques.

---

## D. Pages univers (premiers écrans)

| Identifiant | Fichier | Format | Emplacement |
|---|---|---|---|
| `sourcing-hero` | `public/images/sourcing/hero.webp` (+ `hero-mobile.webp` 4:5, 1600 × 2000) | 16:9 · **2880 × 1620 px** | `/sourcing`, `/en/sourcing` |
| `entreprises-hero` | `public/images/entreprises/hero.webp` (+ `hero-mobile.webp` 4:5) | 16:9 · **2880 × 1620 px** | `/entreprises`, `/en/business` |

Texte sur la **moitié gauche** (zone sombre), carte de chiffres en bas à droite : sujet au centre-droit.

**Prompt — Sourcing (page)**
```
Cinematic wide photograph of a logistics yard at dusk: a white semi-trailer with its side panel blank for a logo,
open rear doors revealing pallets of kraft cartons and unbranded grocery products, stacks of shipping containers
behind, warm dock lights, wet asphalt reflections, left third of the frame dark and quiet for text, realistic,
premium B2B photography, no readable text, no real brand logos, 16:9
```

**Prompt — Entreprises (page)**
```
Wide bright photograph of a modern company lounge: employees' welcome kit laid out on a long wooden table —
branded mugs, bottles, puffer jackets, laptop sleeves and notebooks with one generic placeholder logo, laptops
and smartphones (no manufacturer logo visible), soft daylight, plants, calm left side for text, realistic,
premium, no readable text, no real brand logos, 16:9
```

---

## E. Déjà fournis

| Fichier | Usage |
|---|---|
| `public/og-image.png` (1200 × 630, noir et blanc) | Image de partage sur toutes les pages |
| `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`, `public/android-chrome-*.png` | Icônes (noir sur blanc) |

## F. À fournir (pas des images IA)

- **Logos officiels des marques distribuées** (SVG de préférence) pour le bandeau sous le premier écran
  (`components/home/facts-band.tsx`, actuellement les arguments de BSA en attendant). TODO-RAPHY.
- **Logos officiels Apple et Samsung** (revendeur). TODO-RAPHY.
