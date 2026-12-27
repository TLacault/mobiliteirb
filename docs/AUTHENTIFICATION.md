# Authentification

La connexion passe par EirbConnect, le Keycloak de l'école (`https://connect.vpn.eirb.fr/realms/eirb`), avec le protocole OpenID Connect. Sillage ne voit jamais le mot de passe.

```mermaid
sequenceDiagram
  participant N as Navigateur
  participant E as EirbConnect
  participant A as API
  N->>N: tire un state au hasard, le garde dans sessionStorage
  N->>E: /auth?client_id&redirect_uri&state
  E->>N: retour sur /auth/callback?code&state
  N->>N: compare le state
  N->>A: POST /auth/callback {code, redirectUri}
  A->>E: échange le code avec le secret du client
  E->>A: jetons
  A->>A: vérifie la signature, crée le compte au besoin
  A->>N: access_token, refresh_token, id_token, user
```

## Vérification des jetons

Chaque appel passe par `authenticate` (`backend/routes/auth.js`), qui demande à `backend/lib/token.js` de vérifier :

- la signature RS256, avec les clés publiques de l'école (relues quand une clé inconnue arrive, une fois par minute au plus) ;
- l'émetteur (`iss`), le client (`azp` ou `aud`) et la date d'expiration.

## Session côté navigateur

| Clé | Contenu |
|---|---|
| `localStorage.access_token` | Envoyé à chaque appel |
| `localStorage.refresh_token` | Renouvelle le précédent quand il expire |
| `localStorage.id_token` | Demandé par EirbConnect pour se déconnecter sans page de confirmation |
| `sessionStorage.redirect_after_login` | La page demandée avant la connexion |

`plugins/auth.client.ts` restaure la session au chargement. `middleware/auth.ts` protège les pages de l'application et renvoie vers `/connexion?raison=session` (session expirée) ou `?raison=acces` (jamais connecté) : la page adapte son message.

Quand le jeton expire, un seul renouvellement part, même si plusieurs appels échouent ensemble (`utils/authFetch.js`). Si l'école refuse (400 ou 401), la session se ferme. Si elle ne répond pas (503), la session est gardée et la page propose de réessayer.

## Compte de démonstration

`POST /auth/dev` n'existe que si `DEV_LOGIN_SECRET` est défini **et** que `FRONTEND_URL` n'est pas en https. Le secret est écrit dans `docker-compose.yml`, qui sert au développement. Ne l'ajoutez jamais à `docker-compose.prod.yml`.

## Si Sillage s'ouvre au-delà de l'école

Le compte en base (`users`) est séparé de la façon de se connecter. Pour ajouter une inscription classique ou une autre école :

1. un second émetteur accepté dans `token.js` (un service comme Supabase Auth ou un Keycloak à nous) ;
2. une colonne `provider` à côté de `cas_login`, uniques à deux ;
3. un second bouton sur `/connexion`.

Les routes et les droits ne changent pas : ils ne connaissent que `req.user.id`.
