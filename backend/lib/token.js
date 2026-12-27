/**
 * Vérification des jetons EirbConnect (Keycloak, RS256) avec les clés publiques de l'école.
 * Sans cette vérification, n'importe qui peut écrire un jeton au nom de quelqu'un d'autre.
 */
const crypto = require("node:crypto");
const { HttpError } = require("./http");

const ISSUER = process.env.EIRB_CONNECT_SERVER_URL || "https://connect.vpn.eirb.fr/realms/eirb";
const CLIENT_ID = process.env.EIRB_CONNECT_CLIENT_ID || "mobilit";

// Compte de test local. Défini dans docker-compose.yml uniquement, et refusé dès que le site est en https.
const devSecret = () =>
  (process.env.FRONTEND_URL ?? "").startsWith("https") ? null : process.env.DEV_LOGIN_SECRET || null;

const unauthorized = (code, message) => new HttpError(401, code, message);
const json = (part) => JSON.parse(Buffer.from(part, "base64url").toString("utf8"));

let keys = new Map();
let fetchedAt = 0;
let pending = null;

async function loadKeys() {
  const res = await fetch(`${ISSUER}/protocol/openid-connect/certs`, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`certs ${res.status}`);
  const { keys: list } = await res.json();
  keys = new Map(
    list
      .filter((jwk) => jwk.kty === "RSA" && jwk.use !== "enc")
      .map((jwk) => [jwk.kid, crypto.createPublicKey({ key: jwk, format: "jwk" })]),
  );
}

async function publicKey(kid) {
  // Clé inconnue : l'école a peut-être changé les siennes. Une relecture par minute au plus.
  if (!keys.has(kid) && Date.now() - fetchedAt > 60_000) {
    pending ??= loadKeys()
      .then(() => (fetchedAt = Date.now()))
      .finally(() => (pending = null));
    try {
      await pending;
    } catch (err) {
      console.error("Clés EirbConnect injoignables :", err.message);
      throw new HttpError(503, "auth_unavailable", "EirbConnect ne répond pas, votre session ne peut pas être vérifiée. Réessayez dans un instant.");
    }
  }
  return keys.get(kid);
}

/** Renvoie le contenu du jeton, ou lève une 401. */
async function verify(token) {
  const parts = token.split(".");
  let header, payload;
  try {
    if (parts.length !== 3) throw new Error();
    header = json(parts[0]);
    payload = json(parts[1]);
  } catch {
    throw unauthorized("unauthorized", "Jeton illisible.");
  }

  const data = Buffer.from(`${parts[0]}.${parts[1]}`);
  const signature = Buffer.from(parts[2], "base64url");
  const secret = devSecret();
  let valid = false;

  if (header.alg === "RS256") {
    const key = await publicKey(header.kid);
    valid =
      !!key &&
      crypto.verify("RSA-SHA256", data, key, signature) &&
      payload.iss === ISSUER &&
      (payload.azp === CLIENT_ID || [payload.aud].flat().includes(CLIENT_ID));
  } else if (header.alg === "HS256" && secret) {
    const expected = crypto.createHmac("sha256", secret).update(data).digest();
    valid = payload.iss === "dev" && signature.length === expected.length && crypto.timingSafeEqual(signature, expected);
  }
  if (!valid) throw unauthorized("unauthorized", "Jeton refusé.");
  if (!(payload.exp > Date.now() / 1000)) throw unauthorized("token_expired", "Votre session a expiré.");
  if (!payload.preferred_username) throw unauthorized("unauthorized", "Identifiant absent du jeton.");
  return payload;
}

function signDev(claims, seconds = 12 * 3600) {
  const part = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const body = `${part({ alg: "HS256", typ: "JWT" })}.${part({ iss: "dev", exp: Math.floor(Date.now() / 1000) + seconds, ...claims })}`;
  return `${body}.${crypto.createHmac("sha256", devSecret()).update(body).digest("base64url")}`;
}

module.exports = { ISSUER, CLIENT_ID, verify, signDev, devSecret };
