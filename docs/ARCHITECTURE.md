# Architecture

Sillage calcule le CO₂ d'une mobilité étudiante. Une **mobilité** contient des **trajets** (aller, retour, week-end), et chaque trajet contient des **étapes** (un départ, une arrivée, un transport). Le poids total est la somme des étapes des trajets comptés.

```mermaid
flowchart LR
  subgraph Navigateur
    UI["Nuxt 4 / Vue 3<br/>frontend/"]
  end
  UI -->|"/api/v1, jeton Bearer"| API["Express 4 + Prisma 5<br/>backend/"]
  UI -.->|connexion| CAS["EirbConnect<br/>(Keycloak de l'école)"]
  API -->|"code contre jeton, clés publiques"| CAS
  API --> DB[("PostgreSQL 15<br/>+ PostGIS")]
  API --> G["Google<br/>Places, Geocoding, Routes"]
  API --> ADEME["ADEME<br/>Impact CO2"]
```

Le navigateur ne parle qu'à notre API et à EirbConnect. Aucune clé Google ne quitte le serveur.

## Lancer le projet

Il faut Docker et Make.

```bash
make install   # première fois : crée .env, construit les images
make up        # lance tout
make seed      # comptes et mobilités de démonstration (demo et demo-*)
make test      # tests de l'API
```

| Service | Adresse |
|---|---|
| Site | http://localhost:8080 |
| API | http://localhost:3001 |
| Documentation de l'API | http://localhost:3001/api/docs |
| Prisma Studio | http://localhost:5555 |
| PostgreSQL | `localhost`, port `DB_PORT` du `.env` |

En local, la page de connexion propose un « Compte de démonstration » : pas besoin d'identifiant de l'école.

Le code est monté dans les conteneurs, les deux serveurs se rechargent à l'enregistrement. Seule exception, une nouvelle dépendance npm : `docker compose build` puis `docker compose up -d -V`.

### Variables

Le modèle est dans [`.env.example`](../.env.example). Les secrets restent dans des fichiers `.env` ignorés par git.

| Variable | Où | Rôle |
|---|---|---|
| `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `DB_PORT` | `.env` | Base locale |
| `GMAPS_API_KEY` | `backend/.env` | Places, Geocoding et Routes |
| `IMPACT_CO2_API_KEY` | `backend/.env` | Facultative : l'API ADEME répond aussi sans clé |
| `EIRB_CONNECT_CLIENT_ID`, `EIRB_CONNECT_CLIENT_SECRET` | `backend/.env` | Connexion avec l'école |
| `DEV_LOGIN_SECRET` | `docker-compose.yml` | Compte de démonstration. **Jamais en production** |
| `NUXT_DEV_PROXY_TARGET` | `docker-compose.yml` | Où Vite envoie `/api` en développement |

## Backend

```
backend/
  index.js            démarre le serveur
  app.js              assemble les routes
  openapi.js          la documentation servie sur /api/docs
  routes/             une route = lire la demande, vérifier les droits, répondre
    auth.js           échange du code EirbConnect, renouvellement, compte de test
    places.js         recherche de lieux, comparaison des transports entre deux lieux
    mobilities.js     lire, créer, modifier, copier, exporter
    trips.js steps.js les trajets et leurs étapes
    explore.js        les mobilités partagées
  lib/
    modes.js          le catalogue des transports, seule source côté serveur
    estimate.js       distance, durée et CO₂ (voir CALCULS_DISTANCE_CO2.md)
    mobility.js       droits, totaux et forme unique d'une mobilité
    token.js          vérification des jetons (voir AUTHENTIFICATION.md)
    http.js           erreurs et validation des saisies
  exports/            csv.js, pdf.js et leurs polices
  prisma/             schema.prisma, seed.js
  test/api.test.js    npm test
```

Trois règles tiennent l'ensemble :

1. **Une seule forme.** Toute écriture sur un trajet ou une étape renvoie la mobilité entière, totaux compris. L'écran remplace ce qu'il avait, il ne recalcule rien.
2. **Les erreurs se lisent.** Chaque échec prévu répond `{ error, message }`, et `message` est une phrase en français que l'interface affiche telle quelle.
3. **Les droits sont dans la requête.** On cherche « la mobilité 12 de cet utilisateur », jamais « la mobilité 12 » puis à qui elle est. La mobilité privée d'un autre répond 404, comme si elle n'existait pas.

### Routes

Toutes sous `/api/v1`, toutes avec un jeton sauf `/auth/*`. Le détail des champs est sur `/api/docs`.

| Route | Rôle |
|---|---|
| `POST /auth/callback`, `/auth/refresh` | Connexion EirbConnect |
| `POST /auth/dev` | Compte de test, en local seulement |
| `GET /places?q=` | Villes, gares, aéroports, universités |
| `GET /compare?from=&to=` | Tous les transports crédibles, du plus léger au plus lourd |
| `GET POST /mobilities` | Mes mobilités, en créer une |
| `GET PATCH DELETE /mobilities/:id` | Une mobilité |
| `POST /mobilities/:id/duplicate` | Copier la mienne ou une mobilité partagée |
| `GET /mobilities/:id/export?format=pdf\|csv` | Le rapport |
| `POST /mobilities/:id/trips` | Ajouter un trajet, ou en copier un (`copyOf`, `reverse`) |
| `PATCH DELETE /trips/:id`, `POST /trips/:id/steps` | Un trajet, ses étapes |
| `PATCH DELETE /steps/:id` | Une étape |
| `GET /explore` | Mobilités partagées, filtres et destinations |

Limites : 20 mobilités par compte, 30 trajets par mobilité, 30 étapes par trajet.

Par minute et par compte : 120 recherches de lieux, 30 comparaisons, 120 écritures. Au-delà, l'API répond 429. Ces appels coûtent de l'argent chez Google.

### Données

```mermaid
erDiagram
  USERS ||--o{ MOBILITIES : possede
  MOBILITIES ||--o{ TRIPS : contient
  TRIPS ||--o{ STEPS : contient
  USERS { uuid id PK
    string cas_login UK
    string email
    string role }
  MOBILITIES { uuid id PK
    string name
    date year
    string start
    string end
    bool is_public
    bool is_anonymous }
  TRIPS { uuid id PK
    string name
    bool is_selected "compté dans le total"
    int position }
  STEPS { uuid id PK
    int sequence_order
    string label_start
    string label_end
    string transport_mode
    float distance "km"
    int time "minutes"
    float carbon "kg CO2e"
    json metadata "notes, manual, error" }
  PLACES { string label PK
    float lat
    float lng }
```

`places` garde les coordonnées des lieux déjà cherchés : la carte n'interroge pas Google à chaque affichage.

`steps.point_start` et `steps.point_end` (PostGIS) existent encore mais ne servent plus. Les supprimer demande une vraie migration, parce que `prisma db push` refuse de jeter des données.

## Frontend

```
frontend/
  pages/              index (accueil), connexion, auth/callback, dashboard, recherche,
                      mobilite/[uuid] avec deux vues : trajets et synthese
  layouts/app.vue     le globe et la colonne de contenu, communs aux écrans connectés
  components/
    Globe.client.vue  le globe, partagé par l'accueil, la connexion et l'application
    app/              les pièces de l'application
    landing/          les sections de l'accueil
  composables/
    useMobility.js    la mobilité ouverte, la liste, et la file des écritures
    useScene.js       ce que le globe montre
    useAuth.ts        la session
  utils/api.js        tous les appels à l'API
  utils/modes.js      nom, icône et couleur de chaque transport
  src/assets/         reset.css, brand.css (identité), app.css (application)
```

- **Le globe ne se recharge jamais.** Il vit dans `layouts/app.vue`. Chaque page décrit sa scène avec `setScene()` et le globe vole de l'une à l'autre.
- **Les écritures partent une par une.** `save()` dans `useMobility.js` les met en file, donc la dernière réponse reçue est toujours la plus récente.
- **La production est statique.** `nuxt generate` produit des fichiers servis par nginx, sans serveur Node. Le contenu d'un compte se charge donc dans le navigateur, avec `utils/api.js` et jamais avec `useFetch`. Les écrans de l'application ne sont pas préparés à l'avance (`routeRules` dans `nuxt.config.ts`), et le globe attend la fin du démarrage (`onNuxtReady` dans `layouts/app.vue`) : monté plus tôt, il casse la page en production, mais pas en développement.

L'identité visuelle et les écrans sont décrits dans [INTERFACE.md](INTERFACE.md).

## Production

```mermaid
flowchart LR
  P[Push sur main] --> A[GitHub Actions] --> R[registry.eirb.fr] --> T[Portainer]
  U((Visiteur)) -->|HTTPS| X["Proxy Eirbware<br/>mobilit.eirb.fr"] -->|port 10077| N["nginx<br/>fichiers + /api"] --> B["backend:3000"] --> D[(PostgreSQL)]
```

Le backend applique le schéma au démarrage (`prisma db push`), puis se lance. Si une modification du schéma devait effacer des données, la commande refuse et le conteneur s'arrête : c'est voulu.

Variables à définir dans Portainer : `DB_PASSWORD`, `EIRB_CLIENT_ID`, `EIRB_CLIENT_SECRET`, `GMAPS_API_KEY`, `IMPACT_CO2_API_KEY`.

## Quand ça casse

| Symptôme | Cause probable |
|---|---|
| « La recherche de lieux ne répond pas » | `GMAPS_API_KEY` absente, ou l'API Places n'est pas activée sur la clé |
| « EirbConnect a refusé la connexion » | `EIRB_CONNECT_CLIENT_SECRET` absent ou faux : les logs du backend affichent la raison |
| 502 sur `mobilit.eirb.fr` | Le conteneur backend est arrêté : lire ses logs dans Portainer |
| « Failed to resolve component » en développement | Un composant a été créé pendant que Vite tournait : `docker compose restart frontend` |
