/** Description de l'API, servie sur /api/docs. Une ligne par route : [méthode, chemin, rôle, corps ou paramètres]. */
const { MODES } = require("./lib/modes");

const mode = { type: "string", enum: Object.keys(MODES) };
const str = { type: "string" };
const num = { type: "number" };
const flag = { type: "boolean" };

const ROUTES = [
  ["post", "/auth/callback", "Échange le code EirbConnect contre une session", { code: str, redirectUri: str }, "Auth"],
  ["post", "/auth/refresh", "Renouvelle la session", { refreshToken: str }, "Auth"],
  ["post", "/auth/dev", "Compte de test, en local seulement", { login: str }, "Auth"],
  ["get", "/places", "Suggestions de lieux", { q: str }, "Calcul"],
  ["get", "/compare", "Tous les modes crédibles entre deux lieux, du plus léger au plus lourd", { from: str, to: str }, "Calcul"],
  ["get", "/mobilities", "Mes mobilités", null, "Mobilités"],
  ["post", "/mobilities", "Crée une mobilité et son premier trajet", { from: str, to: str, year: num, name: str, mode, roundTrip: flag }, "Mobilités"],
  ["get", "/mobilities/{id}", "Une mobilité à soi ou partagée", null, "Mobilités"],
  ["patch", "/mobilities/{id}", "Modifie les informations", { name: str, from: str, to: str, year: num, isPublic: flag, isAnonymous: flag }, "Mobilités"],
  ["delete", "/mobilities/{id}", "Supprime la mobilité et ses trajets", null, "Mobilités"],
  ["post", "/mobilities/{id}/duplicate", "Copie en privé une mobilité à soi ou partagée", null, "Mobilités"],
  ["get", "/mobilities/{id}/export", "Rapport PDF ou tableau CSV", { format: { type: "string", enum: ["pdf", "csv"] } }, "Mobilités"],
  ["post", "/mobilities/{id}/trips", "Ajoute un trajet vide, copié, ou retourné", { name: str, copyOf: str, reverse: flag }, "Trajets"],
  ["patch", "/trips/{id}", "Nom, prise en compte, ordre des étapes", { name: str, counted: flag, order: { type: "array", items: str } }, "Trajets"],
  ["delete", "/trips/{id}", "Supprime un trajet", null, "Trajets"],
  ["post", "/trips/{id}/steps", "Ajoute une étape et calcule son CO2", { from: str, to: str, mode, notes: str }, "Étapes"],
  ["patch", "/steps/{id}", "Modifie une étape. distance et time : saisie à la main ; manual=false : recalcul", { from: str, to: str, mode, distance: num, time: num, manual: flag, notes: str }, "Étapes"],
  ["delete", "/steps/{id}", "Supprime une étape", null, "Étapes"],
  ["get", "/explore", "Mobilités partagées et destinations", { q: str, place: str, mode, maxCarbon: num, year: num, sort: { type: "string", enum: ["recent", "light", "heavy"] }, page: num }, "Explorer"],
];

const paths = {};
for (const [method, path, summary, fields, tag] of ROUTES) {
  const query = method === "get" && fields;
  paths[path] ??= {};
  paths[path][method] = {
    tags: [tag],
    summary,
    security: tag === "Auth" ? [] : [{ jeton: [] }],
    parameters: [
      ...(path.includes("{id}") ? [{ name: "id", in: "path", required: true, schema: str }] : []),
      ...(query ? Object.entries(fields).map(([name, schema]) => ({ name, in: "query", schema })) : []),
    ],
    ...(!query && fields && {
      requestBody: { content: { "application/json": { schema: { type: "object", properties: fields } } } },
    }),
    responses: { 200: { description: "OK" }, 400: { description: "{ error, message }" }, 401: { description: "Session absente ou expirée" } },
  };
}

module.exports = {
  openapi: "3.0.3",
  info: { title: "API Sillage", version: "2.0.0", description: "Les écritures sur un trajet ou une étape renvoient la mobilité complète." },
  servers: [{ url: "/api/v1" }],
  components: { securitySchemes: { jeton: { type: "http", scheme: "bearer", bearerFormat: "JWT" } } },
  paths,
};
