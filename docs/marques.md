# Logos des marques — « Les marques que nous proposons »

Liste validée par la direction de BSA (session 2, 3 décembre 2026) : 22 marques que BSA a déjà proposées et vendues.
Formulation obligatoire sur le site : **« Les marques que nous proposons »** (EN : « Brands we supply »).
**Jamais** « partenaires », « distributeur officiel » ou « agréé ». Aucun logo n'a été pris sur all-aboutbrands.com.

- Fichiers : `public/brands/` · données et équilibrage optique : `lib/brands.ts` · affichage : `components/brands/`.
- Traitement appliqué à chaque fichier : nettoyage de sécurité (suppression de `script`, `foreignObject`, métadonnées,
  attributs `on*`, liens externes), `viewBox` recadré au plus près du dessin, compactage des espaces.
  **Aucune modification du dessin, des couleurs ni des proportions.**
- Les SVG qui contenaient une image matricielle intégrée (Haribo, Lipton) ont été exportés en PNG à 3 × la taille
  d'affichage (le SVG de Haribo pesait 174 Ko).
- Date de récupération de tous les fichiers : **3 décembre 2026**.

## Sources

| Marque | Fichier | Source exacte | Notes |
|---|---|---|---|
| Barilla | `barilla.svg` | https://commons.wikimedia.org/wiki/File:Barilla_brand_logo_(2022-present).svg | Logo de marque depuis 2022 (source indiquée : barilla.com). Domaine public. |
| Heinz | `heinz.svg` | https://www.heinz.com/fr-FR — logo SVG de l'en-tête du site (`aria-label` « Heinz® Sauces and Condiments ») | Site officiel. Mot-symbole « HEINZ Est. 1869 », en noir comme sur le site. |
| Bonduelle | `bonduelle.svg` | https://commons.wikimedia.org/wiki/File:Bonduelle_Logo_Vector_2017_col.svg | Source indiquée : Bonduelle. Domaine public. |
| Nutella | `nutella.svg` | https://commons.wikimedia.org/wiki/File:Logo_Nutella.svg | Logo actuel (le fichier « Nutella logo.svg » est celui de 1964–1970, non retenu). Domaine public. |
| Ferrero | `ferrero.svg` | https://www.ferrero.com/int/en/ — logo SVG de l'en-tête du site | Site officiel (version brune). |
| Milka | `milka.svg` | https://commons.wikimedia.org/wiki/File:Milka_purple_logo18.svg | Écriture « Milka » lilas. Domaine public. |
| Lindt | `lindt.png` | https://www.lindt.fr/media/logo/websites/53/logo_FR.png (logo de l'en-tête de https://www.lindt.fr/) | **Basse définition (143 × 40 px)** : c'est le seul fichier que publie le site officiel. Brandfetch (https://brandfetch.com/lindt-spruengli.com) refuse les requêtes automatiques (403). Aucun SVG officiel sur Wikimedia Commons. **TODO-RAPHY.** |
| Haribo | `haribo.png` | https://commons.wikimedia.org/wiki/File:Haribo_Logo_2024.svg | Logo 2024 (source indiquée : haribo.com). Domaine public. Exporté en PNG 334 × 96 (image intégrée au SVG). |
| Kellogg's | `kelloggs.svg` | https://commons.wikimedia.org/wiki/File:Kellogg%27s-Logo.svg | Source indiquée : fiche investisseurs Kellogg's. Domaine public. |
| LU | `lu.svg` | https://commons.wikimedia.org/wiki/File:Lu_logo_2011.svg | Logo depuis 2011 (source indiquée : lu.fr). Domaine public. |
| Pringles | — | **Non affiché** | Voir « Manquants » ci-dessous. **TODO-RAPHY.** |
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
| Ariel | `ariel.png` | https://www.ariel.co.uk/en-gb/static/images/logo.png (logo de l'en-tête de https://www.ariel.co.uk/en-gb) | Site officiel P&G (ariel.fr présente un certificat invalide). Redimensionné à 123 × 128 px. |

## Manquants et réserves (TODO-RAPHY)

- **Pringles — non affiché.** Aucune source utilisable pour le logo **actuel** (avec la moustache, refonte de 2021) :
  - https://worldvectorlogo.com/logo/pringles : les deux fichiers proposés
    (https://cdn.worldvectorlogo.com/logos/pringles.svg et https://cdn.worldvectorlogo.com/logos/pringles-1.svg)
    sont l'**ancien** logo (Mr. P avec cheveux et nœud papillon jaune), donc non retenus ;
  - https://brandfetch.com/pringles.com : refuse les requêtes automatiques (403) ;
  - pringles.com et kellanova.com : refusent les requêtes automatiques ;
  - Wikimedia Commons : seul un PNG « sans le visage », fait par un particulier.
  → À fournir : le SVG officiel actuel (kit presse Kellanova), ou un fichier téléchargé à la main sur Brandfetch.
    Dès qu'il est déposé dans `public/brands/pringles.svg`, ajouter la ligne correspondante dans `lib/brands.ts`.
- **Lindt — basse définition** (143 × 40 px, net à l'écran standard, légèrement flou sur écran Retina) :
  à remplacer par le SVG officiel (kit presse Lindt & Sprüngli ou Brandfetch, logotype « Lindt » seul).
- **Red Bull, Dove** : mot-symbole seul ; **Colgate** : version monochrome. Acceptables en l'état (le bandeau est en
  niveaux de gris), à remplacer si BSA obtient les fichiers complets.

## Rayons (pages rayons)

Classement utilisé dans `lib/brands.ts` : Épicerie salée (Barilla, Heinz, Bonduelle) · Épicerie sucrée (Nutella, Ferrero,
Milka, Lindt, Haribo, Kellogg's, LU) · Apéritif (Lay's ; Pringles quand le logo sera fourni) · Boissons (Coca-Cola,
Red Bull) · Café et thé (Nescafé, Lipton) · Hygiène (Nivea, Dove, Colgate, Gillette) · Beauté (Garnier, Nivea, Dove) ·
Entretien (Ariel). MDD et One Shot : aucune marque affichée. **À faire valider par BSA.**
