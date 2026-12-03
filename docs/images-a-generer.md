# Images à générer — site BSA Company

Le site n'utilise encore **aucune photo**. Chaque emplacement est occupé par un visuel SVG dessiné dans le code
(paroi de conteneur, cartons sur palette, objets personnalisés). Ce fichier liste, pour chaque emplacement :
le fichier attendu, où il va, et un prompt prêt à coller dans un générateur d'images IA (en anglais).

Dans le code, chaque emplacement porte un attribut `data-image-slot="…"` : c'est l'identifiant utilisé ci-dessous.

## Règles communes (à respecter pour toutes les images)

- **Format de livraison** : WebP (qualité 80), ou PNG/JPEG haute définition que l'on convertira. Profil sRGB.
- **Pas de texte inventé** dans l'image, pas de logo de marque réelle (ni Apple, ni Samsung, ni enseigne).
- **Logo BSA** : les générateurs déforment presque toujours les logos. Méthode conseillée :
  1. générer l'image avec une **zone vierge** (panneau, carton, flanc de conteneur) à l'endroit du logo ;
  2. **incruster ensuite le vrai logo** en retouche (Photoshop, Figma, Affinity) à partir de
     `brand/logo-bsa/png/logo-bsa-blanc-2048.png` (sur fond sombre) ou `logo-bsa-2048.png` (sur fond clair),
     en suivant la perspective et la texture (peinture au pochoir, impression sur carton…).
  Si le générateur accepte une image de référence, fournir `logo-bsa-blanc-2048.png`.
- **Logo générique côté Entreprises** : un pictogramme simple (un rond barré + deux traits, comme dans les visuels SVG
  actuels). Jamais le logo d'une vraie entreprise.
- **Palette** : indigo profond `#130E37` → `#34259E`, orchidée `#A86DC9`, lilas `#EEE8F8`, carton kraft `#C9A274`.
  Univers Sourcing : nuit indigo + lumière chaude. Univers Entreprises : lumineux, blanc, lilas, rose poudré.
- **Style** : photographie réaliste, éditoriale, haut de gamme. Pas de rendu « 3D plastique », pas de foule,
  pas de visages identifiables.
- **Zones de sécurité** : les images sont recadrées (`object-fit: cover`) selon l'écran. Garder le sujet
  principal dans les 60 % centraux, sauf indication contraire.

---

## 1. Accueil — premier écran, panneau Sourcing

| | |
|---|---|
| Identifiant | `accueil-hero-sourcing` |
| Fichier | `public/images/accueil/hero-sourcing.webp` |
| Ratio / taille | 5:6 portrait, **2000 × 2400 px** |
| Page / section | `/` et `/en` — premier écran, panneau gauche « Sourcing » (empilé en haut sur mobile) |
| Mise en situation | **Conteneur maritime** marqué BSA |
| Recadrage | Le texte occupe le **tiers inférieur gauche** : garder cette zone sombre et calme. Logo sur le **haut** de l'image. |

**Prompt**

```
Close-up editorial photograph of the side of a deep indigo-blue steel shipping container at night in a European port,
vertical corrugated steel ribs filling the frame, door locking bars on the right edge, a large blank rectangular
area painted on the upper left of the container for a stencil logo, subtle paint wear and salt marks,
warm amber dock light coming from the lower left and grazing the corrugations, cool violet ambient light from the top right,
shallow depth of field, cinematic, high-end corporate logistics photography, deep shadows in the lower third,
color palette deep indigo #130E37 to #34259E with warm kraft highlights #C9A274, no people, no text, no other logos,
shot on medium format, 85mm, ultra detailed, 5:6 portrait
```

Après génération : incruster le logo BSA (version blanche, légèrement crème) dans la zone vierge, aspect « peint au pochoir ».

---

## 2. Accueil — premier écran, panneau Entreprises

| | |
|---|---|
| Identifiant | `accueil-hero-entreprises` |
| Fichier | `public/images/accueil/hero-entreprises.webp` |
| Ratio / taille | 5:6 portrait, **2000 × 2400 px** |
| Page / section | `/` et `/en` — premier écran, panneau droit « Entreprises » (empilé en bas sur mobile) |
| Mise en situation | **Objets personnalisés** : housse d'ordinateur, mug, gourde, smartphone générique, tapis de souris |
| Recadrage | Objets dans la **moitié haute** ; le **tiers inférieur** reste un fond clair uni (le texte s'y pose). |

**Prompt**

```
Premium studio product photography in the style of a high-end tech product launch, a floating still life of branded
corporate merchandise: a lilac felt laptop sleeve with a zipper, a white ceramic mug filled with black coffee,
a matte orchid-purple insulated water bottle, a generic modern smartphone with a violet gradient screen,
and a soft pink mouse pad, each item bearing the same small generic placeholder logo (a simple circle with a diagonal
line and two short bars), seamless white-to-lilac background (#FFFFFF to #EEE8F8), soft diffused top light,
delicate contact shadows, objects grouped in the upper half of the frame, empty clean light background in the lower third,
crisp, minimal, luminous, no real brand logos, no text, 5:6 portrait
```

---

## 3. Accueil — aperçu de l'univers Sourcing

| | |
|---|---|
| Identifiant | `accueil-apercu-sourcing` |
| Fichier | `public/images/accueil/apercu-sourcing.webp` |
| Ratio / taille | 4:5 portrait, **1600 × 2000 px** |
| Page / section | `/` — section « Deux univers, un même savoir-faire », bloc Sourcing, colonne droite (sous le texte sur mobile) |
| Mise en situation | **Cartons sur palettes** marqués BSA, dans un **entrepôt** |
| Recadrage | Pile principale au centre ; l'image subit une légère parallaxe verticale (prévoir 10 % de marge en haut et en bas). |

**Prompt**

```
Editorial photograph inside a modern logistics warehouse at dusk, a neat stack of brown kraft corrugated cardboard boxes
on a wooden pallet in the foreground, clear packing tape, "this side up" arrow pictograms, two or three boxes showing
a blank area for a printed logo, a second pallet of boxes slightly out of focus in the background, high steel racks
fading into a deep indigo darkness, a single warm light from the upper left creating long soft shadows,
polished concrete floor with subtle reflections, calm and powerful atmosphere, color palette deep indigo #130E37
with warm kraft #C9A274 tones, no people, no forklift, no text, no logos, 4:5 portrait, ultra detailed
```

Après génération : incruster le logo BSA (version noire ou brun foncé, aspect « tampon encré ») sur 2 ou 3 cartons.

---

## 4. Accueil — aperçu de l'univers Entreprises

| | |
|---|---|
| Identifiant | `accueil-apercu-entreprises` |
| Fichier | `public/images/accueil/apercu-entreprises.webp` |
| Ratio / taille | 1:1, **2000 × 2000 px** |
| Page / section | `/` — section « Deux univers… », bloc Entreprises, colonne gauche |
| Mise en situation | **Doudoune, mug, gourde, housse d'ordinateur** personnalisés avec un logo générique |

**Prompt**

```
Luminous premium product still life on a seamless lilac-white background, a navy puffer jacket neatly folded with
a small generic placeholder logo embroidered on the chest, a white ceramic mug with the same placeholder logo,
a matte orchid insulated bottle and a lilac felt laptop sleeve, arranged in a balanced composition with gentle overlap,
soft wraparound studio lighting, subtle shadows, crisp textures (down jacket stitching, ceramic glaze, felt),
Apple-style minimal product photography, palette white, lilac #EEE8F8, orchid #A86DC9, deep indigo accents,
no real brand logos, no text, square 1:1
```

---

## 5. Page Sourcing — premier écran

| | |
|---|---|
| Identifiant | `sourcing-hero` |
| Fichier | `public/images/sourcing/hero.webp` (+ `hero-mobile.webp` en 4:5, **1600 × 2000 px**) |
| Ratio / taille | 16:10 paysage, **2880 × 1800 px** |
| Page / section | `/sourcing` et `/en/sourcing` — premier écran |
| Mise en situation | **Semi-remorque** marquée BSA, quai de chargement |
| Recadrage | Le texte occupe la **moitié gauche** : y garder une zone sombre. Camion et logo sur la **moitié droite**. |

**Prompt**

```
Cinematic wide photograph of a modern semi-trailer truck parked at a logistics loading dock at blue hour,
the long side of the trailer in deep indigo with a large blank panel for a logo on the right half of the frame,
loading bay doors glowing with warm amber light, light rain reflections on the asphalt, the left half of the frame
in deep shadow and fog for text overlay, powerful, serious, warm, high-end corporate photography,
color palette deep indigo #130E37 to #34259E with warm kraft-amber highlights #C9A274, no people, no text,
no other logos, 16:10 landscape, ultra detailed
```

Après génération : incruster le logo BSA (version blanche) sur le flanc de la remorque, en perspective.

---

## 6. Page Entreprises — premier écran

| | |
|---|---|
| Identifiant | `entreprises-hero` |
| Fichier | `public/images/entreprises/hero.webp` (+ `hero-mobile.webp` en 4:5, **1600 × 2000 px**) |
| Ratio / taille | 16:10 paysage, **2880 × 1800 px** |
| Page / section | `/entreprises` et `/en/business` — premier écran |
| Mise en situation | **Doudoune, housse d'ordinateur, mug, gourde** à un logo générique |
| Recadrage | Texte sur la **moitié gauche** (fond clair et uni) ; objets sur la **moitié droite**. |

**Prompt**

```
Premium studio photograph, wide composition, on the right half: a navy puffer jacket on a minimalist hanger,
a lilac felt laptop sleeve, a white coffee mug and a matte orchid insulated bottle, all bearing the same small generic
placeholder logo (simple circle with a diagonal line and two short bars), on the left half: an empty, softly lit
seamless white-to-lilac background for text, bright, airy, luminous, Apple-style product launch lighting,
soft shadows, palette white, lilac #EEE8F8, powder pink #E8B9D8, orchid #A86DC9, no real brands, no text, 16:10 landscape
```

---

## Images déjà fournies

| Fichier | Usage |
|---|---|
| `public/og-image.png` (1200 × 630) | Image de partage (Open Graph, LinkedIn, WhatsApp) sur toutes les pages |
| `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`, `public/android-chrome-*.png` | Icônes du site |

---

## À prévoir pour les prochaines sessions (pas encore d'emplacement dans le code)

Ces images serviront aux pages complètes des univers. Mêmes règles que ci-dessus.

| Identifiant prévu | Fichier | Ratio | Usage prévu | Idée de prompt (à compléter) |
|---|---|---|---|---|
| `sourcing-conteneurs-port` | `public/images/sourcing/conteneurs-port.webp` | 21:9, 3360 × 1440 | Bandeau « réseau d'usines » | Stacked indigo shipping containers in a European port at dawn, one container with a blank side for the BSA logo, warm light, cinematic, no text |
| `sourcing-rayon-epicerie` | `public/images/sourcing/rayon-epicerie.webp` | 4:5, 1600 × 2000 | Parcours par rayons : épicerie | Elegant top-down still life of unbranded grocery products (pasta, canned goods, jars) in plain kraft and white packaging, indigo background, no logos, no text |
| `sourcing-rayon-dph` | `public/images/sourcing/rayon-dph.webp` | 4:5, 1600 × 2000 | Parcours par rayons : DPH | Unbranded household and personal-care bottles (detergent, shampoo, soap) in white and lilac packaging, studio light, indigo background, no logos, no text |
| `sourcing-usine` | `public/images/sourcing/usine.webp` | 16:9, 2880 × 1620 | « Comment ça marche » | Clean modern French factory production line packing unbranded products into kraft boxes, warm light, no faces, no text |
| `entreprises-housse` | `public/images/entreprises/housse.webp` | 1:1, 2000 × 2000 | Configurateur « Votre logo partout » | Close-up of a lilac felt laptop sleeve with a blank area for a logo, studio light, white background |
| `entreprises-gourde` | `public/images/entreprises/gourde.webp` | 1:1, 2000 × 2000 | Configurateur | Matte insulated bottle, front view, blank logo area, studio light |
| `entreprises-cafe` | `public/images/entreprises/cafe.webp` | 4:3, 2400 × 1800 | Pôle fournitures et consommables | Office coffee corner with coffee beans, cups and supplies, bright and premium, unbranded, no text |
| `entreprises-tech` | `public/images/entreprises/tech.webp` | 4:3, 2400 × 1800 | Pôle tech | Generic modern laptop, smartphone, cables and chargers on a light desk, **no Apple or Samsung logos** (officiels fournis à part), no text |
