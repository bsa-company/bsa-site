# Configurateur « Votre logo partout » — captures de la session 12

Serveur de développement local, Chromium (sauf mention), logo de test : `bsa-company-couleur.svg` rendu en PNG de 1 000 px.

- `secours-avant/`, `secours-apres/` : mode secours (pas de variable BSA_*, les 8 objets), FR et EN, 1440 et 375 px,
  vide (logo NOVA), avec le logo, pack complet. Seuls changent le fil d'Ariane (« Votre logo partout » rétabli), la
  phrase de confidentialité, le chapeau du pack (« Vos 8 objets… ») et le bouton « Recevoir ce pack en PDF à vos
  couleurs » (sous le premier écran) : l'aperçu est identique au pixel près.
- `catalogue/` : mode catalogue, avec la fausse plateforme locale (tests/mock-plateforme/, 8 objets avec photo et zone
  d'impression, 2 familles) : mêmes états, pack groupé par famille ; aperçus WebKit « iPhone 15 » (mug : cylindre,
  tote bag : rectangle, housse : quad) ; images téléchargées (mug, housse).
