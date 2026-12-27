// Toutes les requêtes vers le backend. Contrat : docs/api/ et /api/docs.
import { API_BASE, authenticatedFetch } from "~/utils/authFetch";

const call = (method) => (path, body) => authenticatedFetch(API_BASE + path, { method, body });
const get = (path, query) => authenticatedFetch(API_BASE + path, { query });
const post = call("POST");
const patch = call("PATCH");
const remove = call("DELETE");

// Même question, même réponse : pas de second aller-retour pendant la visite
const compared = new Map();
function compare(from, to) {
  const key = `${from}|${to}`;
  if (!compared.has(key)) {
    const answer = get("/compare", { from, to });
    compared.set(key, answer);
    answer.catch(() => compared.delete(key));
  }
  return compared.get(key);
}

async function download(id, format) {
  const res = await authenticatedFetch.raw(`${API_BASE}/mobilities/${id}/export`, { query: { format }, responseType: "blob" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(res._data);
  link.download = /filename="([^"]+)"/.exec(res.headers.get("content-disposition"))?.[1] ?? `mobilite.${format}`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

export const api = {
  places: (q) => get("/places", { q }),
  compare,
  download,

  mobilities: () => get("/mobilities"),
  mobility: (id) => get(`/mobilities/${id}`),
  createMobility: (body) => post("/mobilities", body),
  updateMobility: (id, body) => patch(`/mobilities/${id}`, body),
  removeMobility: (id) => remove(`/mobilities/${id}`),
  duplicateMobility: (id) => post(`/mobilities/${id}/duplicate`),

  addTrip: (mobilityId, body = {}) => post(`/mobilities/${mobilityId}/trips`, body),
  updateTrip: (id, body) => patch(`/trips/${id}`, body),
  removeTrip: (id) => remove(`/trips/${id}`),

  addStep: (tripId, body) => post(`/trips/${tripId}/steps`, body),
  updateStep: (id, body) => patch(`/steps/${id}`, body),
  removeStep: (id) => remove(`/steps/${id}`),

  explore: (query) => get("/explore", query),
};

// Le backend renvoie toujours { error, message } en français ; sans réponse, c’est le réseau
export const messageOf = (err) =>
  err?.data?.message ||
  (err?.response
    ? "Quelque chose n’a pas marché de notre côté. Réessayez dans un instant."
    : "Le serveur ne répond pas. Vérifiez votre connexion, puis réessayez.");
