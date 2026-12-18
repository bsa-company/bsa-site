# Formulaires du site → Google Sheet : mise en place

Ce qu'on obtient : chaque formulaire envoyé sur le site (devis Sourcing, inscription One Shot, et depuis la session 12
le formulaire unique de la partie Entreprises : devis, catalogue à vos couleurs, échantillons, rappel, objet sur mesure,
dossier fournisseur, accès à l'espace client, question) ajoute une ligne dans un Google Sheet du compte
**contact@bsa-company.com**. Le logo joint à une demande Entreprises est rangé dans un dossier Google Drive privé, et un
e-mail d'alerte part vers contact@.

Onglets du Google Sheet « Demandes site BSA » :

| Onglet | Rempli par |
|---|---|
| Devis Sourcing | formulaire de devis de /sourcing et des pages rayons |
| One Shot | inscription aux opportunités One Shot |
| Demandes Entreprises | formulaire unique de la partie Entreprises (session 12) : une colonne « Type » (Devis, Catalogue à vos couleurs, Échantillons, Rappel, Objet sur mesure, Dossier fournisseur, Accès à l'espace client, Question) et une colonne « Identifiant » |
| Devis Entreprises | ancien devis Entreprises (jusqu'à la session 11) : gardé pour l'historique, plus écrit par le site |

Dans « Demandes Entreprises », une demande envoyée deux fois (même « Identifiant », par exemple après « Réessayer ») ne
donne qu'**une** ligne et **un** e-mail. L'alerte d'une demande Entreprises a pour objet
« Demande du site · {type} · {société} · {début de l'identifiant} », contient toutes les réponses puis
« Données complètes : » (la demande au format JSON), et le logo en pièce jointe s'il fait 3 Mo au plus (il est aussi
rangé dans Drive, lien dans la colonne « Logo (lien Drive) »).

**Tant que ces étapes ne sont pas faites, rien n'est cassé** : les formulaires ouvrent un e-mail pré-rempli, comme avant.

Durée : 15 minutes environ. Il faut : un ordinateur, le mot de passe de contact@bsa-company.com, l'accès à Vercel.

> **Le secret** : une longue valeur aléatoire déjà générée, qui prouve au script que la demande vient bien du site.
> Elle se trouve **sur l'ordinateur d'Acher**, dans le fichier `bsa-site/.env.local`, sur la ligne qui commence par
> `APPS_SCRIPT_SECRET=` : c'est tout ce qui suit le signe `=`. Elle n'est **jamais** écrite dans le dépôt GitHub (il est
> public). Ne la collez nulle part ailleurs que dans les deux endroits indiqués (étapes 3 et 6).

---

## 1. Créer le Google Sheet sur contact@

1. Ouvrez https://sheets.google.com.
2. Vérifiez en haut à droite que vous êtes bien connecté avec **contact@bsa-company.com** (cliquez sur l'avatar pour
   changer de compte si besoin).
3. Cliquez sur **Vide** (« Feuille de calcul vierge »). Inutile de lui donner un nom : le script l'appellera
   « Demandes site BSA ».

## 2. Coller le script

1. Dans le menu du Google Sheet, cliquez sur **Extensions** → **Apps Script**. Un nouvel onglet s'ouvre.
2. En haut à gauche, cliquez sur **Projet sans titre** et renommez-le **Formulaires site BSA**, puis **Renommer**.
3. Dans l'éditeur, sélectionnez tout le texte du fichier `Code.gs` (Cmd + A sur Mac, Ctrl + A sur PC) et supprimez-le.
4. Ouvrez https://github.com/bsa-company/bsa-site/blob/main/apps-script/Code.gs et cliquez sur l'icône
   **Copy raw file** (deux carrés superposés, en haut à droite du code).
5. Revenez dans l'éditeur Apps Script et collez (Cmd + V / Ctrl + V).
6. Cliquez sur l'icône **Enregistrer le projet** (disquette) au-dessus du code.

## 3. Renseigner les propriétés du script

1. Dans la barre de gauche, cliquez sur la roue dentée **Paramètres du projet**.
2. Descendez jusqu'à **Propriétés du script** et cliquez sur **Ajouter une propriété du script**.
3. Propriété : `SECRET` — Valeur : le secret (voir l'encadré en haut de cette page).
4. Cliquez de nouveau sur **Ajouter une propriété du script**.
5. Propriété : `SHEET_ID` — Valeur : l'identifiant du Google Sheet, c'est-à-dire la partie de son adresse située entre
   `/d/` et `/edit` (exemple : `https://docs.google.com/spreadsheets/d/`**`1AbC…xyz`**`/edit`). Si vous l'oubliez, l'étape 4
   la remplit toute seule.
6. Cliquez sur **Enregistrer les propriétés du script**.

## 4. Lancer `initialiser()` et autoriser

1. Dans la barre de gauche, cliquez sur **Éditeur** (l'icône `< >`).
2. Au-dessus du code, dans la liste déroulante des fonctions (à droite du bouton **Déboguer**), choisissez
   **initialiser**.
3. Cliquez sur **Exécuter**.
4. Une fenêtre « Autorisation requise » s'ouvre : cliquez sur **Examiner les autorisations**.
5. Choisissez le compte **contact@bsa-company.com**.
6. Si Google affiche « Google n'a pas validé cette application » : cliquez sur **Paramètres avancés**, puis sur
   **Accéder à Formulaires site BSA (non sécurisé)**. (C'est normal : le script est le vôtre, il n'est pas publié sur
   une boutique.)
7. Cliquez sur **Autoriser**.
8. En bas, le « Journal d'exécution » affiche « Classeur prêt » et « Dossier des logos ». Revenez sur l'onglet du
   Google Sheet : il s'appelle maintenant « Demandes site BSA » et contient 4 onglets (Devis Sourcing, Devis
   Entreprises, One Shot, Demandes Entreprises). Le dossier « Logos devis site BSA » est apparu dans Google Drive.

## 5. Déployer le script en application web

1. Revenez sur l'onglet Apps Script et cliquez sur le bouton bleu **Déployer** (en haut à droite), puis
   **Nouveau déploiement**.
2. À côté de « Sélectionner le type », cliquez sur la roue dentée, puis sur **Application Web**.
3. Description : `Formulaires du site`.
4. Exécuter en tant que : **Moi (contact@bsa-company.com)**.
5. Qui a accès : **Tout le monde**. (Sans le secret, le script refuse toute demande : personne d'autre ne peut écrire
   dans le Sheet.)
6. Cliquez sur **Déployer** (si Google redemande l'autorisation, refaites 4.4 à 4.7).
7. Sous « Application Web », cliquez sur **Copier** à côté de l'URL (elle se termine par `/exec`). Gardez-la pour
   l'étape 6.
8. Vérification : collez cette URL dans un nouvel onglet. La page doit afficher
   `{"ok":true,"service":"Formulaires du site BSA",…}`.

## 6. Ajouter les deux variables sur Vercel, puis redéployer

1. Ouvrez https://vercel.com, équipe **BSA**, projet **bsa-site**.
2. Cliquez sur **Settings** (en haut), puis **Environment Variables** (à gauche).
3. Key : `APPS_SCRIPT_URL` — Value : l'URL copiée à l'étape 5.7 — Environments : cochez **Production** et
   **Preview** — activez **Sensitive** — cliquez sur **Save**.
4. Key : `APPS_SCRIPT_SECRET` — Value : le secret (le même qu'à l'étape 3.3) — mêmes cases — **Sensitive** — **Save**.
5. Cliquez sur **Deployments** (en haut), puis sur les **…** à droite du premier déploiement de la liste, puis
   **Redeploy**, puis **Redeploy** dans la fenêtre. Attendez que l'état passe à **Ready** (environ 2 minutes).

## 7. Faire un test réel

1. Ouvrez https://www.bsa-company.com/sourcing, descendez jusqu'au formulaire de devis.
2. Remplissez-le avec vos propres coordonnées et le message « Test », puis cliquez sur **Envoyer ma demande**.
3. Attendez 3 à 6 secondes : « Merci, votre demande est bien envoyée. » s'affiche.
4. Vérifiez le Google Sheet : une ligne est apparue en bas de l'onglet **Devis Sourcing**.
5. Vérifiez la boîte contact@ : un e-mail « [Site] Devis Sourcing – … » est arrivé. Cliquez sur **Répondre** : le
   destinataire est l'adresse saisie dans le formulaire.
6. Recommencez sur https://www.bsa-company.com/entreprises (formulaire « Votre demande », type « Un devis », joignez
   un logo) : une ligne apparaît dans l'onglet **Demandes Entreprises**, le lien du logo s'affiche dans la colonne
   « Logo (lien Drive) » et dans l'e-mail « Demande du site · Devis · … », qui a le logo en pièce jointe.
7. Recommencez avec le bloc noir « Opportunités One Shot » de la page /sourcing.
8. Supprimez les lignes de test dans le Sheet : clic droit sur le numéro de la ligne → **Supprimer la ligne**.

---

## Changer de destinataire des alertes

Par défaut, les alertes partent vers contact@bsa-company.com.

1. Apps Script → **Paramètres du projet** → **Propriétés du script** → **Ajouter une propriété du script**.
2. Propriété : `DESTINATAIRE` — Valeur : l'adresse voulue (plusieurs adresses : séparées par des virgules).
3. **Enregistrer les propriétés du script**. C'est immédiat, rien à redéployer.

Pour revenir à contact@ : supprimez la propriété `DESTINATAIRE` (icône corbeille).

## Mettre à jour le script déjà en ligne (session 12 : onglet « Demandes Entreprises »)

Le script est déjà en service : on remplace son code et on publie une **nouvelle version du même déploiement**.
L'adresse du script (`APPS_SCRIPT_URL`) ne change pas : rien à faire sur Vercel.

1. Ouvrez le Google Sheet « Demandes site BSA » avec le compte **contact@bsa-company.com**, puis **Extensions** →
   **Apps Script**.
2. Remplacez tout le code de `Code.gs` par la nouvelle version (étapes 2.3 à 2.6), puis **Enregistrer le projet**.
3. Choisissez la fonction **initialiser** dans la liste déroulante et cliquez sur **Exécuter** : elle crée l'onglet
   « Demandes Entreprises » (les onglets et les lignes existants ne sont pas touchés ; sans risque si on la relance).
   Si Google demande une autorisation, refaites 4.4 à 4.7.
4. **Déployer** → **Gérer les déploiements** → crayon **Modifier** (sur le déploiement existant) → Version :
   **Nouvelle version** → **Déployer**. Ne créez **pas** un « Nouveau déploiement » (autre adresse).
5. Vérification : ouvrez l'adresse du script dans un nouvel onglet : elle affiche toujours `{"ok":true,…}`.

Les formulaires Devis Sourcing et One Shot continuent d'écrire dans leurs onglets, exactement comme avant.

## Redéployer le script après une modification de `Code.gs`

1. Collez le nouveau code dans l'éditeur (étapes 2.3 à 2.6).
2. **Déployer** → **Gérer les déploiements**.
3. Cliquez sur le crayon **Modifier** (en haut à droite).
4. Version : choisissez **Nouvelle version**.
5. Cliquez sur **Déployer**.

L'URL ne change pas : rien à faire sur Vercel. **Ne créez pas un « Nouveau déploiement »** : il aurait une autre URL
(il faudrait alors modifier `APPS_SCRIPT_URL` sur Vercel et redéployer le site).

## Changer le secret

1. Générez une nouvelle valeur longue et aléatoire (au moins 32 caractères).
2. Remplacez-la dans les Propriétés du script (`SECRET`) **et** sur Vercel (`APPS_SCRIPT_SECRET`), puis redéployez le
   site (étape 6.5). Entre les deux, les envois échouent : faites-le à un moment calme.

## Si les envois échouent

Le visiteur voit « L'envoi n'a pas fonctionné… » avec l'e-mail et le téléphone de BSA, et ses réponses restent dans le
formulaire. Pour trouver la cause :

1. **Ouvrez l'URL du script** (celle de `APPS_SCRIPT_URL`) dans une fenêtre de navigation privée.
   - Elle affiche `{"ok":true,…}` : le script est joignable, passez au point 2.
   - Une page de connexion Google s'affiche : l'accès n'est pas « Tout le monde ». Refaites l'étape 5 (ou
     **Gérer les déploiements** → **Modifier** → Qui a accès : **Tout le monde**).
   - « Fonction de script introuvable : doGet » : l'ancien code est encore déployé. Suivez « Redéployer le script ».
2. **Regardez les journaux Vercel** : projet bsa-site → **Logs**, recherchez `formulaires`.
   - `Apps Script a refusé la demande : 200 secret` : le secret n'est pas le même des deux côtés (étapes 3.3 et 6.4).
     Le plus souvent, c'est la propriété du script : son nom doit être exactement `SECRET`, et sa valeur les
     caractères qui suivent `APPS_SCRIPT_SECRET=`, sans espace, guillemets ni retour à la ligne. Cliquez ensuite sur
     **Enregistrer les propriétés du script**. La correction compte tout de suite, sans redéployer ni le script ni le
     site. Redéployez le site (étape 6.5) seulement si vous avez changé la valeur sur Vercel.
   - `… Autorisation requise …` (page HTML) : relancez `initialiser()` dans l'éditeur et acceptez les autorisations.
   - `délai dépassé` : Google a mis plus de 12 secondes à répondre. Cas rare ; si cela se répète, regardez le point 3.
3. **Regardez les exécutions du script** : Apps Script → icône **Exécutions** (liste, à gauche) → les lignes en rouge
   donnent l'erreur exacte de `doPost`.
4. **Les lignes arrivent mais pas les e-mails** : quota d'envoi atteint (100 e-mails par jour pour un compte Gmail
   gratuit, 1 500 pour Google Workspace). Les demandes restent enregistrées dans le Sheet.
5. **Pour revenir tout de suite à l'e-mail pré-rempli** : sur Vercel, supprimez `APPS_SCRIPT_URL` et redéployez le site.

Diagnostic sans passer par le site : dans l'éditeur, choisissez la fonction **testerEnvoi** et cliquez sur
**Exécuter** : une ligne de test s'ajoute dans l'onglet One Shot et un e-mail part (supprimez la ligne ensuite).

---

## Pour les développeurs

- Code : `app/api/formulaires/route.ts` (route Node, validation zod, anti-spam : devis Sourcing et One Shot),
  `app/api/demande/route.ts` (formulaire unique Entreprises, session 12 : envoie au script le formulaire `demande`, avec
  `fields` — colonnes de l'onglet « Demandes Entreprises » —, `objet`, `corps` et `logo`), `lib/formulaires/` (envoi,
  contrôle des fichiers, transfert du logo du configurateur par IndexedDB), `lib/devis/submit.ts`, `apps-script/Code.gs`
  (script, sans secret ; dédoublonnage des demandes sur la colonne « Identifiant », sous verrou, avant
  l'enregistrement du logo).
- Le mode serveur est actif quand `APPS_SCRIPT_URL` **et** `APPS_SCRIPT_SECRET` sont définis **au moment du build**
  (d'où le redéploiement de l'étape 6). La route renvoie aussi `fallback` si elles manquent à l'exécution.
- Anti-spam : champ piège `website` (rempli → « succès » sans rien enregistrer), 3 s au minimum entre l'affichage et
  l'envoi (le navigateur attend, la route vérifie), secret obligatoire côté script, apostrophe devant toute valeur qui
  commence par `=`, `+`, `-` ou `@`.
- Tests :
  ```bash
  npm run test:apps-script                       # Code.gs en Node, services Google simulés
  npm run mock:apps-script                       # faux Apps Script sur http://localhost:4010/exec
                                                 # (GET /__state : onglets et e-mails ; GET /__journal : corps reçus)
  APPS_SCRIPT_URL=http://localhost:4010/exec APPS_SCRIPT_SECRET=secret-de-test-assez-long-0123456789 \
    npm run build && npx next start -p 3100       # site en mode serveur
  npm run dev                                    # site en mode de secours (sans APPS_SCRIPT_URL), port 3000
  PLAYWRIGHT=<dossier node_modules contenant playwright> node tests/e2e/formulaires.mjs
  ```
