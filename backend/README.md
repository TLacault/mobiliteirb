# API

Express 4, Prisma 5, PostgreSQL. L'organisation du code, les routes et le modèle de données sont dans [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md). Le détail de chaque route est servi par l'API elle-même : http://localhost:3001/api/docs.

Tout se lance depuis la racine du dépôt :

```bash
make up      # l'API répond sur http://localhost:3001
make test    # 16 tests, Google et l'ADEME sont simulés
make seed    # comptes de démonstration, avec de vraies distances (demande GMAPS_API_KEY)
```

Pour essayer une route à la main, en local :

```bash
TOKEN=$(curl -s -X POST localhost:3001/api/v1/auth/dev -H 'Content-Type: application/json' -d '{"login":"demo"}' | jq -r .access_token)
curl -s "localhost:3001/api/v1/compare?from=Bordeaux&to=Lyon" -H "Authorization: Bearer $TOKEN" | jq
```

À lire aussi : [le calcul du CO₂](../docs/CALCULS_DISTANCE_CO2.md) et [l'authentification](../docs/AUTHENTIFICATION.md).
