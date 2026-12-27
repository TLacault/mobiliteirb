/**
 * Auth utilities: token refresh and authenticated fetch wrapper
 */

export const API_BASE = "/api/v1";

export function clearClientAuthState() {
  localStorage.removeItem("access_token");
  localStorage.removeItem("refresh_token");
  localStorage.removeItem("id_token");
  localStorage.removeItem("user");
  localStorage.removeItem("last_mobility");
}

/**
 * Tente de rafraîchir l'access token via le refresh token.
 * Renvoie le nouveau token, ou null si la session est finie.
 * Une panne passagère lève une erreur : elle ne déconnecte personne.
 */
async function tryRefreshToken() {
  const refreshToken = localStorage.getItem("refresh_token");
  if (!refreshToken) return null;

  try {
    const data = await $fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      body: { refreshToken },
    });
    localStorage.setItem("access_token", data.access_token);
    if (data.refresh_token) {
      localStorage.setItem("refresh_token", data.refresh_token);
    }
    return data.access_token;
  } catch (err) {
    if (![400, 401].includes(err?.response?.status)) throw err;
    clearClientAuthState();
    return null;
  }
}

// Plusieurs requêtes refusées en même temps partagent un seul renouvellement
let refreshing = null;
export const refreshOnce = () => (refreshing ??= tryRefreshToken().finally(() => (refreshing = null)));

/**
 * Wrapper authentifié autour de $fetch.
 * Envoie le Bearer token et relance la requête une fois après un 401
 * (refresh automatique du token).
 * @param {string} url
 * @param {object} options - options $fetch
 */
export const authenticatedFetch = async (url, options) => (await authenticatedFetch.raw(url, options))._data;

/** Même chose, avec la réponse complète (en-têtes compris). */
authenticatedFetch.raw = async (url, options = {}) => {
  const token = localStorage.getItem("access_token");

  const makeRequest = (t) =>
    $fetch.raw(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        ...(t ? { Authorization: `Bearer ${t}` } : {}),
      },
    });

  try {
    return await makeRequest(token);
  } catch (err) {
    // Sur 401, essayer de rafraîchir le token et relancer une fois
    if (err?.response?.status === 401) {
      const newToken = await refreshOnce();
      if (!newToken) {
        clearClientAuthState();
        if (typeof window !== "undefined") {
          sessionStorage.setItem(
            "redirect_after_login",
            location.pathname + location.search,
          );
          window.location.href = `/connexion?raison=${token ? "session" : "acces"}`;
        }
        throw err;
      }
      return await makeRequest(newToken);
    }
    throw err;
  }
};
