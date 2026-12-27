# Site

Nuxt 4 et Vue 3, sans bibliothèque de composants. Le globe utilise `globe.gl`, l'accueil `gsap` et `lenis`.

Depuis la racine du dépôt, `make up` lance tout : le site répond sur http://localhost:8080 et se recharge à l'enregistrement.

- Une nouvelle dépendance demande `docker compose build frontend` puis `docker compose up -d -V frontend`.
- La version en ligne est statique : `pnpm run generate`, puis nginx (voir `Dockerfile` et `nginx.conf`).
- Les pages connectées chargent leurs données avec `utils/api.js`, jamais avec `useFetch`.

Les écrans, les couleurs et les règles de mouvement sont dans [docs/INTERFACE.md](../docs/INTERFACE.md). L'organisation des dossiers est dans [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md).
