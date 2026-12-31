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
6. Ajoutez de même `DESTINATAIRE_COMMANDES` (adresse qui reçoit les alertes de commande) et `DESTINATAIRE_TEST` (adresse
   qui reçoit les mails de test et tous ceux des données DEMO).
7. Cliquez sur **Enregistrer les propriétés du script**.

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
4. Vérifiez le Sheet : une ligne dans **Commandes**, une par produit dans **Lignes**.
5. Ouvrez le même lien dans deux fenêtres et cliquez sur **Commander** en même temps : deux numéros
   différents. C'est l'essai du verrou, impossible à faire sans le vrai Google.

## F. Plus tard, avant la mise en ligne

1. Sur Vercel, projet **bsa-site** → **Settings** → **Environment Variables** : ajoutez `OFFRES_SCRIPT_URL` et
   `OFFRES_SCRIPT_SECRET`, `OFFRES_GESTION_HASH`, `OFFRES_SESSION_SECRET` (**Production** et **Preview**, **Sensitive**), puis redéployez.
2. Dans l'éditeur Apps Script, exécutez **supprimerDemo** : seules les données « DEMO » sont effacées.

## Modifier le script ensuite

Collez le nouveau code, **Enregistrer le projet**, puis **Déployer** → **Gérer les déploiements** → crayon **Modifier** →
Version : **Nouvelle version** → **Déployer**. Jamais « Nouveau déploiement » : l'adresse changerait.


## G. Passer du jour 1 au jour 2 (script déjà installé)

L'adresse du script ne change pas et rien n'est effacé du Sheet. Suivez cet ordre.

1. Terminal : `cd ~/bsa-site && git checkout machine-offres && git pull && npm install`
2. Terminal, copiez le code : `pbcopy < ~/bsa-site/apps-script/offres/Code.gs`
3. Ouvrez https://script.google.com avec **contact@bsa-company.com**, puis le projet **Offres magasins BSA**.
4. Cliquez dans le code, Cmd + A, Cmd + V, puis **Enregistrer le projet** (disquette).
5. Roue dentée **Paramètres du projet** → **Modifier les propriétés du script** → **Ajouter une propriété du script** :
   - `DESTINATAIRE_TEST` : votre adresse, pour les essais ;
   - `DESTINATAIRE_COMMANDES` : l'adresse qui reçoit les vraies commandes.

   Ne touchez pas à `SECRET` ni aux autres propriétés. Cliquez sur **Enregistrer les propriétés du script**.
6. **Éditeur** (icône `< >`), fonction **initialiser**, **Exécuter**. Les nouvelles colonnes sont ajoutées à la fin des onglets.
7. Google demande une nouvelle autorisation : envoyer des e-mails en votre nom. **Examiner les autorisations**, compte
   **contact@bsa-company.com**, **Paramètres avancés** si besoin, **Autoriser**. Si le journal ne finit pas par « Classeur
   prêt », exécutez **initialiser** encore une fois.
8. **Déployer** → **Gérer les déploiements** → crayon **Modifier** → Version : **Nouvelle version** → **Déployer**.
   Jamais « Nouveau déploiement » : l'adresse changerait.
9. Terminal, choisissez le mot de passe (12 caractères au minimum, rien ne s'affiche) : `npm run offres:mot-de-passe`
10. Terminal, lancez le site : `npm run dev`, puis ouvrez http://localhost:3000/gestion

Essais à faire avec les données DEMO (tous les mails arrivent à `DESTINATAIRE_TEST`, avec « [TEST] ») :

- **Recevoir un mail de test** depuis « Préparer l'envoi » ; ouvrez-le sur iPhone et sur ordinateur.
- Une commande en ligne et un bon à signer : deux mails chacun, avec le bon en pièce jointe.
- **Confirmer la commande** : un mail de plus.
- Une photo prise avec l'iPhone, ajoutée depuis l'iPhone (après la mise en ligne sur une prévisualisation Vercel).

## H. Mettre à jour le script pour la vitesse (jour 2 déjà installé)

Rien ne change dans le Sheet : ni colonne, ni propriété, ni autorisation. L'adresse reste la même.

1. Terminal : `cd ~/bsa-site && git checkout machine-offres && git pull && npm install`
2. Terminal, copiez le code : `pbcopy < ~/bsa-site/apps-script/offres/Code.gs`
3. Ouvrez https://script.google.com avec **contact@bsa-company.com**, puis le projet **Offres magasins BSA**.
4. Cliquez dans le code, Cmd + A, Cmd + V, puis **Enregistrer le projet** (disquette).
5. **Déployer** → **Gérer les déploiements** → crayon **Modifier** → Version : **Nouvelle version** → **Déployer**.
   Jamais « Nouveau déploiement » : l'adresse changerait.

Tant que ce n'est pas fait, le site marche avec l'ancien script, mais plus lentement.

Bon à savoir : une modification faite à la main dans le Sheet apparaît dans l'outil en 60 secondes au plus, sans recharger la page.
Le site garde une copie chiffrée des dernières lectures (offres, commandes, coordonnées des magasins) dans le cache de Vercel.

## I. Jour 3 : envoi aux magasins avec Brevo

À faire dans cet ordre. Tant que `OFFRES_ENVOI_REEL` ne vaut pas `oui`, aucun magasin ne peut recevoir de mail : seule
l'adresse `OFFRES_BREVO_TEST` le peut.

### I.1. Le script Google

1. Refaites les étapes 1 à 4 de la partie H (copier le nouveau `Code.gs`, le coller, enregistrer).
2. Fonction **initialiser**, **Exécuter**. Le journal finit par « Classeur prêt ». Les nouvelles colonnes sont ajoutées à la
   fin, avec quatre nouveaux onglets : Réglages, Envois, Destinataires, Lots. Rien n'est effacé.
   Aucune nouvelle autorisation n'est attendue ; si Google en demande une, arrêtez-vous et lisez-la avant d'accepter.
3. **Déployer** → **Gérer les déploiements** → crayon → **Nouvelle version** → **Déployer**.

Ne déplacez et ne renommez aucune colonne, et ne modifiez pas à la main les codes, l'onglet Destinataires ni l'onglet Lots.

### I.2. Brevo

1. **Adresse de test** : ajoutez-la dans vos contacts Brevo si elle n'y est pas. L'outil ne crée jamais de contact.
2. **Adresses IP** : Vercel n'a pas d'adresse fixe, et Brevo peut refuser une adresse inconnue. **Settings** → **Security** →
   **Authorized IPs** → « Blocking unauthorized IP addresses », ligne des clés API → **Deactivate for API** → **Deactivate
   blocking** (l'écran peut être traduit). La clé devient alors utilisable depuis n'importe où : ne la partagez jamais.

### I.3. Variables sur Vercel (projet bsa-site, Settings, Environment Variables)

Environnement **Production** seulement pour les six dernières. Cochez **Sensitive** pour les secrets.

| Variable | Rôle | Secret |
|---|---|---|
| `OFFRES_SCRIPT_URL` | Adresse du script Google des offres | oui |
| `OFFRES_SCRIPT_SECRET` | Secret partagé avec le script (propriété `SECRET`) | oui |
| `OFFRES_GESTION_HASH` | Empreinte du mot de passe de /gestion | oui |
| `OFFRES_SESSION_SECRET` | Signature de la connexion à /gestion | oui |
| `BREVO_API_KEY` | Clé Brevo | oui |
| `BREVO_LISTE_MAGASINS` | Numéro de la liste « Magasins - base complete » | non |
| `OFFRES_BREVO_TEST` | Seule adresse qui reçoit quand l'envoi est verrouillé | non |
| `OFFRES_ENVOI_DEPUIS` | Premier jour où l'envoi est permis : `2027-01-04` | non |
| `CRON_SECRET` | Protège la tâche du matin : 32 caractères au hasard (`openssl rand -hex 32`) | oui |
| `OFFRES_ENVOI_REEL` | Le verrou. **Ne la créez pas maintenant.** `oui` ouvre l'envoi, toute autre valeur le ferme | non |

Ne mettez jamais `OFFRES_STOCKAGE`, `OFFRES_BREVO` ni `OFFRES_MEMOIRE_URL` sur Vercel : elles servent aux tests.
Une variable changée n'agit qu'après un nouveau déploiement.

### I.4. Mise en ligne, envoi verrouillé

1. Script publié (I.1), Brevo réglé (I.2), variables posées **sans** `OFFRES_ENVOI_REEL` (I.3).
2. Fusionnez `machine-offres` dans `main` : le site se met en ligne.
3. https://www.bsa-company.com/gestion → **Magasins** : le bandeau dit « Mode essai ».
4. **Synchroniser**, page ouverte jusqu'au bout. Vérifiez les nombres. Quittée en route, elle reprend au même endroit.
   À la fin, elle cherche quelles adresses sont hébergées par Google (« Messageries vérifiées : X domaines sur Y »).
5. **Offres** → cochez un vrai produit → **Préparer l'envoi** → **Recevoir un mail de test**, puis **Envoyer un essai par
   Brevo**. Le mail arrive en quelques minutes à l'adresse de test, et à elle seule.
6. Dans ce mail, vérifiez l'expéditeur, le PDF joint, la désinscription, puis cliquez et passez une **commande de test**.
   Une offre sans produit DEMO suit le vrai circuit : la commande arrive à `DESTINATAIRE_COMMANDES`. Annulez-la ensuite.
7. **Envois** → ouvrez l'essai, vérifiez les chiffres, puis **Fermer l'offre**.
8. Script Google : exécutez **supprimerDemo**.

### I.5. Ouvrir le verrou

1. Attendez la fin des autres campagnes Brevo, et au plus tôt le jour écrit dans `OFFRES_ENVOI_DEPUIS`.
2. **Magasins** : synchronisez, puis choisissez les groupes sensibles (I.7). Tous sont en pause au départ.
3. Vercel : créez `OFFRES_ENVOI_REEL` = `oui` (Production), puis redéployez. Le bandeau dit « Envoi réel possible ».
4. Préparez l'offre, demandez un nouveau mail de test, commencez par un **Maximum** de 50 à 100 magasins.
5. Pour refermer : supprimez `OFFRES_ENVOI_REEL` et redéployez. Pour un envoi en cours, utilisez d'abord **Arrêter l'envoi** :
   un lot déjà programmé dans Brevo partirait sans cela.

### I.6. Pendant un envoi

- Un lot par jour ouvré, programmé à 10 h. Les tâches passent le matin (6 h et 7 h, heure universelle, à une heure près).
- Si le lot précédent a trop de rejets ou de plaintes, l'envoi s'arrête seul et un mail part à `DESTINATAIRE_TEST`. Sur un
  lot : au moins 3 rejets définitifs ET 3 % des mails (3 sur 50, 15 sur 500). Depuis le début : plus de 2 %, dès 500 mails.
- Si le lot n'est pas prêt à 9 h 45, rien ne part ce jour-là. Il part le jour ouvré suivant.
- Ne modifiez pas dans Brevo les campagnes et les listes « [Outil offres] » : l'envoi s'arrêterait.

### I.7. Groupes sensibles

Neuf groupes : Carrefour franchisés (`@franchise.carrefour.com`) ; Carrefour, autres adresses ; Proxi ; Franprix ; Leclerc, accueils
des magasins ; Leclerc, noms de personnes et autres ; Système U ; Adresses Gmail et messageries Google ; Adresses d'annuaire.

- **En pause** : aucun mail. **Petite dose** : 16 % des mails du jour, 80 au plus, tous groupes confondus (50 mails par jour : 8 ;
  100 : 16 ; 500 et plus : 80). **Actif** : aucun frein.
- Un magasin présent dans deux groupes suit le plus strict : un seul groupe en pause, et il ne reçoit rien.
- Le réglage s'applique aussi aux envois en cours, dès le lot suivant.
- Un nouveau groupe est en pause tant que vous ne l'avez pas réglé. Les autres réglages ne changent pas.
- **Leclerc, accueils des magasins** : l'enseigne est Leclerc, le domaine finit par `.leclerc`, ET l'adresse commence par accueil,
  standard, contact, magasin, direction, info ou secretariat, suivi ou non de chiffres (`accueil2@…`). Toutes les autres adresses
  Leclerc, et toutes celles des centrales régionales, sont dans **Leclerc, noms de personnes et autres**. Jamais dans les deux.
- **Adresses Gmail et messageries Google** : ne concerne ni Leclerc ni Système U, qui ont leur propre réglage. Un Franprix en
  `@gmail.com` est dans Franprix ET dans ce groupe.
- `gmail.com`, `googlemail.com` et `systeme-u.fr` sont toujours reconnus comme Google. Les autres domaines sont vérifiés par la synchronisation (leur serveur de réception, le « MX »). **Avant la première synchronisation
  qui suit cette mise à jour, ils ne sont pas encore reconnus : synchronisez avant tout envoi.**
- Si trop de vérifications échouent (plus de 30 %), la page le dit et l'ancienne liste est gardée. Synchronisez plus tard.
- Le script Google ne change pas. La liste est dans l'onglet Réglages, ligne `domainesgoogle` : ne la modifiez pas.

## J. Paiement au choix et délai de livraison par produit

**Le script d'abord, le site ensuite.** Le nouveau script marche avec l'ancien site ; l'inverse n'est pas vrai (le choix du
magasin ne serait pas enregistré). Ne le faites pas entre 5 h et 10 h un jour d'envoi. L'adresse du script ne change pas.

### J.1. Le script Google

1. Terminal, copiez le code : `cd ~/bsa-site && git show paiement-au-choix:apps-script/offres/Code.gs | pbcopy`
2. Ouvrez https://script.google.com avec **contact@bsa-company.com**, puis le projet **Offres magasins BSA**.
3. Cliquez dans le code, Cmd + A, Cmd + V, puis **Enregistrer le projet** (disquette).
4. **Déployer** → **Gérer les déploiements** → crayon **Modifier** → Version : **Nouvelle version** → **Déployer**.
   Jamais « Nouveau déploiement » : l'adresse changerait.
5. Dans la liste des fonctions au-dessus du code, choisissez **initialiser**, puis **Exécuter**. Le journal finit par « Classeur
   prêt ». Aucune nouvelle autorisation n'est attendue ; si Google en demande une, lisez-la avant d'accepter.
6. Vérifiez dans le Google Sheet : les onglets Produits, Produits des offres et Lignes finissent par « Livraison min (jours) » et
   « Livraison max (jours) ». Rien d'autre n'a changé. Une case vide vaut 7 et 10.
7. Ouvrez `/gestion` sur le site actuel : la liste des produits s'affiche comme avant.

### J.2. Le site

1. Mettez en ligne la branche `paiement-au-choix`. Aucune variable à ajouter sur Vercel.
2. Dans `/gestion`, ouvrez chaque produit dont le délai n'est pas de 7 à 10 jours, corrigez-le, puis **Enregistrer**.
3. **Préparer l'envoi** : une offre testée avant la mise en ligne doit l'être à nouveau, son mail et son PDF ont changé.
4. Une commande d'essai avec une offre DEMO : le paiement choisi est dans le mail, sur le bon et dans `/gestion`.

### J.3. Bon à savoir

- La colonne « Paiement » de l'onglet Produits reste, mais ne sert plus : ne la supprimez pas. Dans l'onglet Lignes, elle porte le
  mode choisi par le magasin.
- Une offre déjà ouverte garde ses délais, comme ses prix.
- Si la réponse se perd et que le magasin change de paiement avant de recommencer, il garde la même commande, avec le **dernier**
  paiement choisi. Les deux mails repartent avec ce paiement : le magasin et BSA peuvent donc recevoir deux mails pour le même
  numéro, le dernier est le bon. Si BSA a déjà traité la commande, rien n'est modifié et le magasin en est averti.

## K. Trois paiements, téléphone portable, fiche technique, signature

**L'ordre compte : coller le code, exécuter initialiser, PUIS déployer.** Dans le vrai Sheet, l'onglet Commandes a exactement 28
colonnes. Déployé avant `initialiser`, le nouveau script chercherait une 29e colonne qui n'existe pas, et les commandes des magasins
échoueraient. Ne le faites pas entre 5 h et 10 h un jour d'envoi. L'adresse du script ne change pas.

### K.1. Le script Google

1. Terminal, copiez le code : `cd ~/bsa-site && git show retours-raphy:apps-script/offres/Code.gs | pbcopy`
2. Ouvrez https://script.google.com avec **contact@bsa-company.com**, puis le projet **Offres magasins BSA**.
3. Cliquez dans le code, Cmd + A, Cmd + V, puis **Enregistrer le projet** (disquette). Les magasins utilisent encore l'ancienne version.
4. Dans la liste des fonctions au-dessus du code, choisissez **initialiser**, puis **Exécuter**. Le journal finit par « Classeur
   prêt ». Aucune nouvelle autorisation n'est attendue ; si Google en demande une, lisez-la avant d'accepter.
5. Vérifiez dans le Google Sheet, avant de continuer : Commandes et Magasins finissent par « Téléphone portable » ; Produits et
   Produits des offres finissent par « ID fiche technique ». Rien d'autre n'a changé. S'il manque une de ces colonnes, **arrêtez-vous** :
   ne déployez pas.
6. **Déployer** → **Gérer les déploiements** → crayon **Modifier** → Version : **Nouvelle version** → **Déployer**.
   Jamais « Nouveau déploiement » : l'adresse changerait.
7. Ouvrez `/gestion` sur le site actuel : la liste des produits et les commandes s'affichent comme avant.

### K.2. Le site

1. Mettez en ligne la branche `retours-raphy`, une fois K.1 terminée. Aucune variable à ajouter sur Vercel.
2. Dans `/gestion`, ouvrez un produit : **Fiche technique (PDF)** est sous les photos. Ajoutez un PDF, **Enregistrer**, puis **Voir**.
3. **Préparer l'envoi** : une offre testée avant la mise en ligne doit l'être à nouveau, son mail et son PDF ont changé.
   **Recevoir un mail de test**, et regardez la signature et le lien de la fiche sur un téléphone.
4. Une commande d'essai avec une offre DEMO : trois paiements, le portable obligatoire ; les deux numéros sont dans le mail à BSA, sur le
   bon et dans `/gestion`.

### K.3. Bon à savoir

- Les commandes à 45 ou 60 jours restent affichées. Un magasin qui avait choisi 45 ou 60 jours sans avoir envoyé sa commande doit
  choisir à nouveau.
- Le portable est retenu pour la commande suivante. La synchronisation avec Brevo n'y touche pas.
- Les fiches techniques sont dans le même dossier Drive privé que les photos. Une fiche n'est visible par un magasin que si un produit ou
  une offre la cite. Une offre déjà ouverte garde sa fiche, même si vous la remplacez ensuite dans le produit.
- La pièce jointe reste sous 3,7 Mo : les fiches les plus lourdes en sortent, l'onglet PDF le dit, et leur lien reste dans le mail.
- **Revenir en arrière** : l'ancien script marche avec les nouvelles colonnes. Ne les supprimez pas.

## L. Deux groupes Leclerc

**Le script Google ne change pas**, et il n'y a aucune variable à ajouter sur Vercel. Ne mettez pas en ligne entre 5 h et 10 h un jour
d'envoi.

1. Mettez en ligne la branche `groupe-leclerc`.
2. Ouvrez **Magasins**. « Leclerc, accueils des magasins », « Leclerc, noms de personnes et autres », « Système U » et « Adresses Gmail et
   messageries Google » sont tous **en pause**, même si vous les aviez réglés autrement avant : leur contenu a changé. Les autres
   groupes gardent leur réglage.
3. Comparez les nombres de magasins des deux groupes Leclerc, et cherchez quelques adresses dans **Chercher un magasin** : le groupe est
   écrit sous chacune.
4. Pour ouvrir les accueils : « Leclerc, accueils des magasins » sur **Petite dose**. Laissez les trois autres en pause.
5. **Préparer l'envoi** : une enseigne dont tous les magasins sont en pause affiche « En pause » au lieu de « 0 ».

Un envoi déjà en cours suit ces réglages dès le lot suivant : ses magasins Leclerc, Système U et Google attendent. S'il ne reste qu'eux,
l'envoi se termine sans les contacter. Faites donc l'étape 4 avant le prochain lot si vous voulez qu'il continue vers les accueils.
