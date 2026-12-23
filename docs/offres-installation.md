# Machine à offres : installer le Google Sheet et le script

Durée : 15 minutes environ. À faire sur l'ordinateur où se trouve le dossier `bsa-site`, avec le compte
**contact@bsa-company.com**. Le Sheet « Demandes site BSA » et son script ne sont pas concernés : n'y touchez pas.

Ne collez jamais le secret ni l'adresse du script dans un e-mail, un message ou le dépôt (il est public).

## A. Créer le script

1. Ouvrez Google Drive.
2. Vérifiez en haut à droite que le compte est bien **contact@bsa-company.com**.
3. Cliquez sur **Nouveau** → **Plus** → **Google Apps Script** (si Google le demande, **Créer un script**).
4. Cliquez sur **Projet sans titre** et tapez `Offres magasins BSA`.
5. Cliquez sur **Renommer**.
6. Dans le Terminal, copiez le code : `pbcopy < ~/bsa-site/apps-script/offres/Code.gs`
7. Dans l'éditeur, cliquez dans le code, puis Cmd + A et Cmd + V : tout l'ancien texte est remplacé.
8. Cliquez sur l'icône **Enregistrer le projet** (disquette).

## B. Donner le secret au script

1. À gauche, cliquez sur la roue dentée **Paramètres du projet**.
2. En bas, sous **Propriétés du script**, cliquez sur **Ajouter une propriété du script**.
3. Propriété : tapez `SECRET`.
4. Dans le Terminal, copiez le secret sans l'afficher :
   `grep '^OFFRES_SCRIPT_SECRET=' ~/bsa-site/.env.local | cut -d= -f2 | tr -d '\n' | pbcopy`
5. Valeur : Cmd + V.
6. Cliquez sur **Enregistrer les propriétés du script**.

## C. Créer le Google Sheet et la démonstration

1. À gauche, cliquez sur **Éditeur** (icône `< >`).
2. Dans la liste des fonctions au-dessus du code, choisissez **initialiser**.
3. Cliquez sur **Exécuter**.
4. Cliquez sur **Examiner les autorisations**.
5. Choisissez **contact@bsa-company.com**.
6. Si Google affiche « Google n'a pas validé cette application » : **Paramètres avancés**, puis
   **Accéder à Offres magasins BSA (non sécurisé)**. C'est normal, le script est le vôtre.
7. Cliquez sur **Autoriser** (cochez toutes les cases si Google en affiche).
8. Le **Journal d'exécution** affiche « Classeur prêt » : le Sheet « Offres magasins BSA » (7 onglets) et le dossier
   « Photos offres BSA » sont dans Google Drive. Laissez-les privés.
9. Dans la liste des fonctions, choisissez **creerDemo**.
10. Cliquez sur **Exécuter**.
11. Copiez le lien « Magasin 1 : http://localhost:3000/offres?… » du **Journal d'exécution**.

## D. Publier le script

1. En haut à droite, cliquez sur **Déployer** → **Nouveau déploiement**.
2. À côté de « Sélectionner le type », cliquez sur la roue dentée → **Application Web**.
3. Exécuter en tant que : **Moi (contact@bsa-company.com)**.
4. Qui a accès : **Tout le monde** (sans le secret, le script refuse toute demande).
5. Cliquez sur **Déployer**.
6. Sous « Application Web », cliquez sur **Copier** (l'adresse finit par `/exec`).

## E. Essayer en local

1. Dans le Terminal, ajoutez l'adresse copiée au fichier privé :
   `printf 'OFFRES_SCRIPT_URL=%s\n' "$(pbpaste)" >> ~/bsa-site/.env.local`
2. Lancez le site : `cd ~/bsa-site && git checkout machine-offres && npm run dev`
3. Ouvrez le lien copié à l'étape C.11 et passez une commande.
4. Vérifiez le Sheet : une ligne dans **Commandes**, une par produit dans **Lignes**, stock baissé dans **Produits**.
5. Ouvrez le même lien dans deux fenêtres et cliquez sur **Commander** en même temps : deux numéros différents, stock
   juste. C'est l'essai du verrou, impossible à faire sans le vrai Google.

## F. Plus tard, avant la mise en ligne

1. Sur Vercel, projet **bsa-site** → **Settings** → **Environment Variables** : ajoutez `OFFRES_SCRIPT_URL` et
   `OFFRES_SCRIPT_SECRET` (**Production** et **Preview**, **Sensitive**), puis redéployez.
2. Dans l'éditeur Apps Script, exécutez **supprimerDemo** : seules les données « DEMO » sont effacées.

## Modifier le script ensuite

Collez le nouveau code, **Enregistrer le projet**, puis **Déployer** → **Gérer les déploiements** → crayon **Modifier** →
Version : **Nouvelle version** → **Déployer**. Jamais « Nouveau déploiement » : l'adresse changerait.
