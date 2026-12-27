const { Router } = require("express");
const prisma = require("../lib/prisma");
const { HttpError, badRequest, handle, required } = require("../lib/http");
const { ISSUER, CLIENT_ID, verify, signDev, devSecret } = require("../lib/token");

const router = Router();

/** Compte en base correspondant au jeton, créé à la première connexion. */
async function accountFor({ preferred_username: casLogin, email }) {
  const user = await prisma.user.findUnique({ where: { casLogin } });
  if (user && (!email || email === user.email)) return user;
  return prisma.user.upsert({ where: { casLogin }, update: { email }, create: { casLogin, email } });
}

/** Toutes les routes sauf /auth passent par ici : req.user est le compte en base. */
const authenticate = handle(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization ?? "").split(" ");
  if (scheme !== "Bearer" || !token) throw new HttpError(401, "unauthorized", "Connectez-vous pour continuer.");
  req.user = await accountFor(await verify(token));
  next();
});

async function askTokens(params) {
  const res = await fetch(`${ISSUER}/protocol/openid-connect/token`, {
    method: "POST",
    signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({
      client_id: CLIENT_ID,
      client_secret: process.env.EIRB_CONNECT_CLIENT_SECRET ?? "",
      ...params,
    }),
  }).catch(() => null);
  if (!res || res.status >= 500) throw new HttpError(503, "auth_unavailable", "EirbConnect ne répond pas. Réessayez dans un instant.");
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    console.error("EirbConnect", res.status, data.error); // « unauthorized_client » : secret absent ou faux
    throw new HttpError(401, "token_exchange_failed", "EirbConnect a refusé la connexion. Recommencez.");
  }
  return data;
}

router.post(
  "/callback",
  handle(async (req, res) => {
    const code = required(req.body?.code, "Code", 2000);
    const redirect_uri = required(req.body?.redirectUri, "Adresse de retour", 500);
    const tokens = await askTokens({ grant_type: "authorization_code", code, redirect_uri });
    const claims = await verify(tokens.access_token);
    const user = await accountFor(claims);
    res.json({
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      id_token: tokens.id_token, // demandé par EirbConnect pour se déconnecter sans confirmation
      expires_in: tokens.expires_in,
      user: {
        sub: claims.sub,
        preferred_username: user.casLogin,
        email: user.email,
        name: claims.name,
        given_name: claims.given_name,
        family_name: claims.family_name,
        dbId: user.id,
        role: user.role,
      },
    });
  }),
);

router.post(
  "/refresh",
  handle(async (req, res) => {
    const refresh_token = required(req.body?.refreshToken, "Jeton", 5000);
    const { access_token, refresh_token: next, expires_in } = await askTokens({ grant_type: "refresh_token", refresh_token });
    res.json({ access_token, refresh_token: next, expires_in });
  }),
);

// Compte de test : développement local uniquement (voir DEV_LOGIN_SECRET dans docker-compose.yml)
router.post(
  "/dev",
  handle(async (req, res) => {
    if (!devSecret()) throw new HttpError(404, "not_found", "Cette adresse n’existe pas.");
    const login = req.body?.login ?? "demo";
    if (!/^[a-z0-9.-]{1,40}$/.test(login)) throw badRequest("Identifiant de test invalide.");
    const access_token = signDev({ preferred_username: login });
    const user = await accountFor({ preferred_username: login });
    res.json({ access_token, user: { preferred_username: login, given_name: "Compte de test", dbId: user.id, role: user.role } });
  }),
);

module.exports = { router, authenticate };
