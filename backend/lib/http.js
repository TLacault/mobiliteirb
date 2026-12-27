/** Erreur prévue : `message` est affiché tel quel à l'utilisateur. */
class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const notFound = () => new HttpError(404, "not_found", "Cette mobilité n’existe pas ou n’est plus partagée.");
const badRequest = (message) => new HttpError(400, "invalid", message);

/** Express 4 ignore les promesses rejetées : on les passe au gestionnaire d'erreurs. */
const handle = (fn) => (req, res, next) => fn(req, res, next).catch(next);

const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  const known = err instanceof HttpError;
  const status = err.status || 500;
  if (!known && status >= 500) console.error(`${req.method} ${req.path}`, err);
  res.status(status).json({
    error: known ? err.code : status < 500 ? "invalid" : "server",
    message: known
      ? err.message
      : status < 500 // corps illisible ou trop gros, refusé par Express
        ? "Requête illisible."
        : "Le serveur a rencontré un problème. Réessayez dans un instant.",
  });
};

/** Texte saisi : absent → undefined, trop long ou d'un autre type → 400. */
function text(value, field, max = 120) {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") throw badRequest(`${field} : texte attendu.`);
  const clean = value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim();
  if (clean.length > max) throw badRequest(`${field} : ${max} caractères au maximum.`);
  return clean;
}

function required(value, field, max) {
  const clean = text(value, field, max);
  if (!clean) throw badRequest(`${field} : ce champ est requis.`);
  return clean;
}

function number(value, field, max) {
  if (value === undefined || value === null || value === "") return undefined;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > max) throw badRequest(`${field} : nombre entre 0 et ${max} attendu.`);
  return n;
}

function bool(value, field) {
  if (value === undefined) return undefined;
  if (typeof value !== "boolean") throw badRequest(`${field} : vrai ou faux attendu.`);
  return value;
}

/** `max` requêtes par minute et par compte. `skip` : une méthode qui ne compte pas. */
// ponytail: compteur en mémoire, suffisant tant qu'il n'y a qu'un seul backend.
function limited(max, skip) {
  const hits = new Map();
  let end = 0;
  return (req, res, next) => {
    if (req.method === skip) return next();
    if (Date.now() > end) {
      hits.clear();
      end = Date.now() + 60_000;
    }
    const count = (hits.get(req.user.id) ?? 0) + 1;
    hits.set(req.user.id, count);
    next(count > max ? new HttpError(429, "too_many", "Trop de demandes d’un coup. Réessayez dans une minute.") : undefined);
  };
}

module.exports = { HttpError, notFound, badRequest, handle, errorHandler, limited, text, required, number, bool };
