# Logos des marques — « Les marques que nous proposons »

Liste validée par la direction de BSA (session 2, 3 décembre 2026) : 22 marques que BSA a déjà proposées et vendues.
Formulation obligatoire sur le site : **« Les marques que nous proposons »** (EN : « Brands we supply »).
**Jamais** « partenaires », « distributeur officiel » ou « agréé ». Aucun logo n'a été pris sur all-aboutbrands.com.

- Fichiers : `public/brands/` · données et équilibrage optique : `lib/brands.ts` · affichage : `components/brands/`.
- Traitement appliqué à chaque fichier : nettoyage de sécurité (suppression de `script`, `foreignObject`, métadonnées,
  attributs `on*`, liens externes), `viewBox` recadré au plus près du dessin, compactage des espaces.
  **Aucune modification du dessin, des couleurs ni des proportions.**
- Lipton (SVG à image matricielle intégrée) a été exporté en PNG à 3 × la taille d'affichage. Haribo : depuis la
  session 5, SVG vectoriel tiré du fichier Commons (lettres, liseré blanc et reflets ; les deux ombres matricielles,
  174 Ko, sont retirées). Ariel : PNG refait en session 5 depuis le fichier 350 × 350 du site (recadré, 127 × 132).

## Versions monochromes (session 5)

Le bandeau et les pages rayons affichent une **version monochrome `#1A1A1A`** de chaque logo
(`public/brands/mono/<clé>.svg`), à 0,7 d'opacité ; le logo d'origine en couleurs apparaît au survol (desktop,
souris), et n'est jamais téléchargé en mobile. Le filtre `grayscale()` est abandonné : il transformait les logos à
pastille (Lipton, Nivea, LU) en pavés gris.

- **Réserves conservées** : ce qui est blanc dans le logo (texte d'une pastille, liseré) devient **ajouré**
  (transparent), le reste devient `#1A1A1A` (`scripts/generate-brand-mono.mjs` : le dessin d'origine sert de masque
  SVG, même `viewBox`, rien n'est redessiné). Réglages : liseré jaune de Bonduelle et signature jaune de LU ajourés,
  reflets de Haribo supprimés.
- **Ariel et Lipton** (PNG uniquement) : vectorisés avec potrace (outil de développement, hors dépendances du projet).
  Ariel depuis le fichier 350 × 350 du site ; Lipton depuis le PNG 102 × 128 (le site liptonteas.com refuse les
  requêtes automatiques) : la carte, l'anneau et « Lipton » restent lisibles à 44 px, à remplacer par un SVG officiel
  si BSA l'obtient.
- **Équilibrage par surface** (`logoSize()` de `lib/brands.ts`) : hauteur = 44 × ratio^-0,4, entre 28 et 44 px,
  largeur ≤ 160 px, puis correction `weight` à l'œil sur la version monochrome. Emblèmes compacts (LU, Pringles,
  Lay's, Nivea, Lipton, Ariel) : 40 à 44 px de haut ; logotypes larges (Coca-Cola, Nescafé, Kellogg's…) : 28 à 30 px ;
  Garnier et Ferrero bornés par la largeur de 160 px.
- Contrôle : `docs/captures/session-5/marques-*.png` (bandeau 1440 et 390 px, survol, les 22 logos).
- Nouveau logo : déposer le SVG couleur dans `public/brands/`, lancer `node scripts/generate-brand-mono.mjs <clé>`,
  ajouter la marque dans `lib/brands.ts` (dimensions du `viewBox`, `mono`, `weight`).
- Date de récupération : **3 décembre 2026**, sauf Pringles et Lindt (**4 décembre 2026**, Brandfetch, téléchargés
  manuellement par BSA).

## Sources

| Marque | Fichier | Source exacte | Notes |
|---|---|---|---|
| Barilla | `barilla.svg` | https://commons.wikimedia.org/wiki/File:Barilla_brand_logo_(2022-present).svg | Logo de marque depuis 2022 (source indiquée : barilla.com). Domaine public. |
| Heinz | `heinz.svg` | https://www.heinz.com/fr-FR — logo SVG de l'en-tête du site (`aria-label` « Heinz® Sauces and Condiments ») | Site officiel. Mot-symbole « HEINZ Est. 1869 », en noir comme sur le site. |
| Bonduelle | `bonduelle.svg` | https://commons.wikimedia.org/wiki/File:Bonduelle_Logo_Vector_2017_col.svg | Source indiquée : Bonduelle. Domaine public. |
| Nutella | `nutella.svg` | https://commons.wikimedia.org/wiki/File:Logo_Nutella.svg | Logo actuel (le fichier « Nutella logo.svg » est celui de 1964–1970, non retenu). Domaine public. |
| Ferrero | `ferrero.svg` | https://www.ferrero.com/int/en/ — logo SVG de l'en-tête du site | Site officiel (version brune). |
| Milka | `milka.svg` | https://commons.wikimedia.org/wiki/File:Milka_purple_logo18.svg | Écriture « Milka » lilas. Domaine public. |
| Lindt | `lindt.svg` | **Brandfetch, téléchargé manuellement** (4 décembre 2026) — fichier d'origine `Lindt_idbAXfOA9R_0.svg` | SVG vectoriel officiel (doré `#A0803B`). Recadré sur le logotype « Lindt » et le dragon, comme le logo de l'en-tête de lindt.fr : la signature « Master Swiss Chocolatier since 1845 » et le filet ont été retirés (illisibles à 32 px de haut). Remplace l'ancien PNG de 143 × 40 px. |
| Haribo | `haribo.svg` | https://commons.wikimedia.org/wiki/File:Haribo_Logo_2024.svg | Logo 2024 (source indiquée : haribo.com). Domaine public. Tracés vectoriels du fichier, sans les deux ombres matricielles (session 5, 9 décembre 2026). |
| Kellogg's | `kelloggs.svg` | https://commons.wikimedia.org/wiki/File:Kellogg%27s-Logo.svg | Source indiquée : fiche investisseurs Kellogg's. Domaine public. |
| LU | `lu.svg` | https://commons.wikimedia.org/wiki/File:Lu_logo_2011.svg | Logo depuis 2011 (source indiquée : lu.fr). Domaine public. |
| Pringles | `pringles.svg` | **Brandfetch, téléchargé manuellement** (4 décembre 2026) — fichier d'origine `Pringles_idGuYEGBW__0.svg` | Logo **actuel** (refonte de 2021 : « Mr. P » à moustache, sans cheveux ni nœud papillon jaune, bandeau rouge « PRINGLES »). Nettoyé (métadonnées, styles en attributs) ; `viewBox` déjà au plus près du dessin. Le visage est blanc : sur le fond blanc du bandeau, seuls les sourcils, les yeux, la moustache et le bandeau ressortent (comme sur les emballages). |
| Lay's | `lays.svg` | https://commons.wikimedia.org/wiki/File:Lay%27s_2025.svg | Logo depuis octobre 2025. Domaine public. |
| Coca-Cola | `coca-cola.svg` | https://commons.wikimedia.org/wiki/File:Coca-Cola_logo.svg | Source indiquée : coca-cola.com. Domaine public. |
| Red Bull | `red-bull.svg` | https://commons.wikimedia.org/wiki/File:Logo_of_Red_bull.svg | Source indiquée : redbull.com. **Mot-symbole seul**, sans les taureaux ni le soleil (redbull.com refuse les requêtes automatiques). |
| Nescafé | `nescafe.svg` | https://commons.wikimedia.org/wiki/File:Nescaf%C3%A9_wordmark.svg | Copie du fichier officiel `LOGO-black.svg` de nescafe.com. Domaine public. |
| Lipton | `lipton.png` | https://www.liptonteas.com/fr/nos-marques/portfolio/lipton/ — symbole `#lipton` de la planche SVG du site (https://www.lipton.com/ redirige vers cette page) | Site officiel (LIPTON Teas and Infusions). Nouveau logo : le fichier Commons s'intitule « Lipton logo (2014-2026) », donc ancien. Exporté en PNG 102 × 128. |
| Garnier | `garnier.svg` | https://commons.wikimedia.org/wiki/File:Garnier_wordmark.svg | Source indiquée : garnier.com. Domaine public. |
| Nivea | `nivea.svg` | https://commons.wikimedia.org/wiki/File:NIVEA_logo_2021.svg | Source indiquée : beiersdorf.com. Domaine public. |
| Dove | `dove.svg` | https://commons.wikimedia.org/wiki/File:Dove_wordmark.svg | Source indiquée : Dove. **Mot-symbole seul** : la colombe disponible sur Commons est un redessin par un tiers (CC BY-SA), non retenue ; dove.com refuse les requêtes automatiques. |
| Colgate | `colgate.svg` | https://commons.wikimedia.org/wiki/File:Colgate_logo.svg | Mot-symbole **monochrome** (noir) ; la version blanche sur rectangle rouge n'est pas disponible en accès libre. Domaine public. |
| Gillette | `gillette.svg` | https://www.gillette.fr/fr-fr — logo SVG de l'en-tête du site (`#brandLogoIcon`) | Site officiel. |
| Ariel | `ariel.png` | https://www.ariel.co.uk/en-gb/static/images/logo.png (logo de l'en-tête de https://www.ariel.co.uk/en-gb) | Site officiel P&G (ariel.fr présente un certificat invalide). Original 350 × 350 recadré au plus près, 127 × 132 px (session 5). |

## Réserves

- **Red Bull, Dove** : mot-symbole seul ; **Colgate** : version monochrome. Acceptables en l'état (le bandeau est
  monochrome), à remplacer si BSA obtient les fichiers complets.
- Historique : Pringles (aucune source du logo actuel en accès libre) et Lindt (PNG basse définition) étaient en
  attente depuis la session 2 ; fichiers fournis par BSA le 4 décembre 2026.

## Rayons (pages rayons)

Classement utilisé dans `lib/brands.ts` : Épicerie salée (Barilla, Heinz, Bonduelle) · Épicerie sucrée (Nutella, Ferrero,
Milka, Lindt, Haribo, Kellogg's, LU) · Apéritif (Pringles, Lay's) · Boissons (Coca-Cola,
Red Bull) · Café et thé (Nescafé, Lipton) · Hygiène (Nivea, Dove, Colgate, Gillette) · Beauté (Garnier, Nivea, Dove) ·
Entretien (Ariel). MDD et One Shot : aucune marque affichée. **À faire valider par BSA.**
