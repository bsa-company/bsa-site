# Fausse plateforme BSA (tests seulement)

Imite la porte `/site/v1` de la plateforme BSA pour tester le lot 2 (route `/api/demande`, lecture du catalogue, fiches,
configurateur branché, `/api/revalidate`) sans la vraie plateforme. **Jamais déployée.** Elle importe tels quels le
contrat et la signature du site (`lib/bsa/contract.ts`, `lib/bsa/signature.ts`).

## Lancer

```bash
export BSA_SITE_SECRET=$(openssl rand -hex 32)   # secret de TEST, jamais celui de la vraie plateforme
node --experimental-strip-types tests/mock-plateforme/server.mjs
# puis le site branché dessus :
BSA_API_URL=http://localhost:4010 BSA_SITE_SECRET=$BSA_SITE_SECRET npm run build && npm start
```

| Variable | Rôle |
|---|---|
| `BSA_SITE_SECRET` | obligatoire, 64 caractères hexadécimaux (le même que celui donné au site) |
| `MOCK_PORT` | port, 4010 par défaut. **Le faux Apps Script (`tests/apps-script/mock-server.mjs`) utilise aussi `MOCK_PORT` et 4010** : pour lancer les deux, donner un port à chacun sur sa propre ligne de commande |
| `MOCK_PUBLIC_URL` | début de l'adresse des photos (défaut `http://localhost:<port>`) |
| `MOCK_CHIFFRES=1` | prix, minimum et délai **fictifs** sur BSA-G-001 et BSA-G-005 (tests des prix, du tableau, du JSON-LD Product) ; sinon tout est `null`, comme sur la vraie plateforme |
| `SITE_REVALIDATE_URL` | adresse `/api/revalidate` du site (ex. `http://localhost:3000/api/revalidate`), appelée après `POST /__mock/catalogue` |

Auto-test : `node --experimental-strip-types tests/mock-plateforme/selftest.mjs` (lance son propre serveur, ports 4091 à 4094).

## Routes du contrat (signées)

- `POST /site/v1/logos` : octets bruts, 10 Mo au plus (413), type lu dans les premiers octets : PNG, JPEG, WEBP, SVG,
  PDF, PostScript / EPS (sinon 415) → `201 {"ok":true,"data":{"key":"<sha1>.<ext>"}}`.
- `POST /site/v1/demandes` : JSON de 64 Ko au plus (413), validé par `SiteRequest` (400 + `errors`), `logoKey` inconnue →
  erreur sur `logoKey`, même `id` + même e-mail + même type → 202 sans doublon, même `id` sinon → 409, 12 demandes par
  24 h pour une adresse → 429.
- `GET /site/v1/catalogue` : `ETag`, `If-None-Match` → 304.
- `GET /health` (non signée), `GET /m/<sha1>.webp` (photos, `Access-Control-Allow-Origin: *`).

Signature absente, fausse, datée de plus de 5 minutes, ou corps différent de son empreinte → `401 « Signature refusée. »`.

## Faux catalogue (`catalogue.mjs`)

| Réf. | Slug | Famille | printZone |
|---|---|---|---|
| BSA-G-001 | mug-blanc | au-quotidien | cylinder |
| BSA-G-002 | gourde-noire | au-quotidien | cylinder |
| BSA-G-003 | housse-ordinateur-grise | au-quotidien | quad |
| BSA-G-004 | tapis-de-souris-noir | au-quotidien | quad (sans matière ni format) |
| BSA-G-009 | carnet-a5 | au-quotidien | sans photo ni zone (pas de carte) |
| BSA-G-005 | t-shirt-blanc | sacs-et-textile | rectangle |
| BSA-G-006 | sweat-a-capuche-noir | sacs-et-textile | rectangle |
| BSA-G-007 | tote-bag-ecru | sacs-et-textile | rectangle (sans marquage) |
| BSA-G-008 | doudoune-noire | sacs-et-textile | rectangle |

Photos : celles du configurateur, en 4 tailles (hd = photo d'origine, 900, 480, 160 px). `count` d'une famille = ses
objets publiés, celui sans photo compris (au-quotidien : 5). `nameEn` est `null` pour la moitié des objets.

## Routes de contrôle (non signées)

```bash
# Les n prochains appels d'une route répondent un statut (429 : "motif" adresse | site | visiteur ; 400 : "errors" facultatif)
curl -X POST localhost:4010/__mock/prochaine -d '{"route":"/site/v1/demandes","status":429,"motif":"visiteur"}'
curl -X POST localhost:4010/__mock/prochaine -d '{"route":"/site/v1/demandes","status":503,"fois":3}'
curl -X POST localhost:4010/__mock/prochaine -d '{"route":"/site/v1/demandes","attente":9000}'   # plus que les 8 s du site
curl -X POST localhost:4010/__mock/prochaine -d '{"route":"/site/v1/logos","coupure":true}'      # connexion fermée
# Tout répond 503 (ou coupe, avec "coupure":true) pendant n secondes
curl -X POST localhost:4010/__mock/arret -d '{"secondes":60}'
# Catalogue modifié (updatedAt et ETag changent), puis appel signé de SITE_REVALIDATE_URL
curl -X POST localhost:4010/__mock/catalogue -d '{"retirer":"BSA-G-003"}'
curl -X POST localhost:4010/__mock/catalogue -d '{"renommer":{"ref":"BSA-G-001","name":"Mug blanc 33 cl"}}'
curl -X POST localhost:4010/__mock/catalogue -d '{"remettre":true}'
# Ce qui a été reçu (demandes complètes, logos, signatures, x-bsa-visitor-ip, réponses du site), puis remise à zéro
curl localhost:4010/__mock/journal
curl -X POST localhost:4010/__mock/reset
```
