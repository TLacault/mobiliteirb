import { API_BASE, clearClientAuthState, refreshOnce } from "~/utils/authFetch";

export const useAuth = () => {
  // Configuration OpenID EirbConnect
  const OPENID_CONFIG = {
    serverUrl: "https://connect.vpn.eirb.fr/realms/eirb",
    clientId: "mobilit",
    redirectUri:
      typeof window !== "undefined"
        ? `${window.location.origin}/auth/callback`
        : "http://localhost:8080/auth/callback",
  };

  // État de l'utilisateur (réactif)
  // @ts-ignore
  const user = useState<any>("user", () => null);
  // @ts-ignore
  const isAuthenticated = computed(() => !!user.value);

  // Une session reconstruite depuis le token n'a ni prénom ni nom : on montre l'identifiant
  const displayName = computed(
    () =>
      [user.value?.given_name, user.value?.family_name].filter(Boolean).join(" ") ||
      user.value?.preferred_username ||
      "Mon compte",
  );
  const initials = computed(() =>
    (
      [user.value?.given_name?.[0], user.value?.family_name?.[0]].filter(Boolean).join("") ||
      displayName.value[0]
    ).toUpperCase(),
  );

  const clearLocalAuth = () => {
    clearClientAuthState();
    user.value = null;
  };

  const decodeJwtPayload = (token: string): any | null => {
    try {
      const parts = token.split(".");
      if (parts.length !== 3) return null;
      const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
      return JSON.parse(atob(padded));
    } catch {
      return null;
    }
  };

  const isTokenUsable = (token: string, minValiditySeconds = 30): boolean => {
    const payload = decodeJwtPayload(token);
    if (!payload || !payload.exp) return false;
    const now = Math.floor(Date.now() / 1000);
    return now < payload.exp - minValiditySeconds;
  };

  /**
   * Initie le flux d'authentification OAuth2/OpenID
   * Redirige l'utilisateur vers la page de connexion EirbConnect
   */
  const login = () => {
    // Générer un state aléatoire pour la sécurité CSRF
    const state = generateRandomString(32);
    sessionStorage.setItem("oauth_state", state);

    // Construire l'URL d'autorisation
    const authUrl = new URL(
      `${OPENID_CONFIG.serverUrl}/protocol/openid-connect/auth`,
    );
    authUrl.searchParams.append("client_id", OPENID_CONFIG.clientId);
    authUrl.searchParams.append("redirect_uri", OPENID_CONFIG.redirectUri);
    authUrl.searchParams.append("response_type", "code");
    authUrl.searchParams.append("scope", "openid profile email");
    authUrl.searchParams.append("state", state);

    // Rediriger vers EirbConnect
    window.location.href = authUrl.toString();
  };

  /** Entre avec un compte de démonstration. La route n'existe qu'en développement. */
  const loginDev = async (name = "demo") => {
    const data: any = await $fetch(`${API_BASE}/auth/dev`, { method: "POST", body: { login: name } });
    localStorage.setItem("access_token", data.access_token);
    localStorage.setItem("user", JSON.stringify(data.user));
    user.value = data.user;
  };

  /**
   * Traite le callback OAuth après la redirection depuis EirbConnect.
   * En cas d'échec, lève une erreur dont `kind` dit la cause à la page de callback.
   */
  const handleCallback = async (code: string, state: string) => {
    const fail = (kind: string, message: string = kind) =>
      Object.assign(new Error(message), { kind });

    // Vérifier le state pour prévenir les attaques CSRF (il ne sert qu'une fois)
    const savedState = sessionStorage.getItem("oauth_state");
    sessionStorage.removeItem("oauth_state");
    if (!code || !state || state !== savedState) throw fail("expired");

    // Échanger le code contre un token via notre backend
    // Cela évite les problèmes CORS et garde le client_secret sécurisé
    const response = await fetch(`${API_BASE}/auth/callback`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        code: code,
        redirectUri: OPENID_CONFIG.redirectUri,
      }),
    }).catch(() => {
      throw fail("network");
    });

    if (!response.ok) {
      const { error, message } = await response.json().catch(() => ({}));
      const school = ["token_exchange_failed", "userinfo_failed"].includes(error);
      throw fail(school ? "school" : error || "server", message);
    }

    const data = await response.json();

    // Stocker les tokens
    localStorage.setItem("access_token", data.access_token);
    if (data.refresh_token) {
      localStorage.setItem("refresh_token", data.refresh_token);
    }
    if (data.id_token) localStorage.setItem("id_token", data.id_token);

    // Stocker les informations utilisateur
    user.value = data.user;
    localStorage.setItem("user", JSON.stringify(data.user));

    return data;
  };

  /**
   * Déconnexion de l'utilisateur, ici puis chez EirbConnect
   */
  const logout = () => {
    const logoutUrl = new URL(
      `${OPENID_CONFIG.serverUrl}/protocol/openid-connect/logout`,
    );
    logoutUrl.searchParams.append("client_id", OPENID_CONFIG.clientId);
    logoutUrl.searchParams.append(
      "post_logout_redirect_uri",
      `${window.location.origin}/`,
    );
    // Avec id_token_hint, EirbConnect déconnecte sans page de confirmation
    const idToken = localStorage.getItem("id_token");
    if (idToken) logoutUrl.searchParams.append("id_token_hint", idToken);

    clearLocalAuth();
    // Lu au retour par le plugin auth, qui confirme la déconnexion
    sessionStorage.setItem("just_logged_out", "1");

    window.location.href = logoutUrl.toString();
  };

  /**
   * Vérifie si l'utilisateur est déjà authentifié au chargement
   */
  const checkAuth = async () => {
    const token = localStorage.getItem("access_token");
    const savedUser = localStorage.getItem("user");

    if (!token) {
      clearLocalAuth();
      return false;
    }

    if (savedUser) {
      try {
        user.value = JSON.parse(savedUser);
      } catch (error) {
        console.error("Error parsing saved user:", error);
        clearLocalAuth();
        return false;
      }
    }

    // Token encore valide
    if (isTokenUsable(token)) {
      if (!user.value) {
        const payload = decodeJwtPayload(token);
        if (payload) {
          user.value = {
            preferred_username: payload.preferred_username || "",
            email: payload.email || null,
          };
          localStorage.setItem("user", JSON.stringify(user.value));
        }
      }
      return !!user.value;
    }

    // Token expiré: tenter refresh pour éviter faux état connecté
    let refreshed;
    try {
      refreshed = await refreshOnce();
    } catch {
      return !!user.value; // le serveur ne répond pas : on garde la session, l'écran dira ce qui bloque
    }
    if (!refreshed || !isTokenUsable(refreshed)) {
      clearLocalAuth();
      return false;
    }

    // Si user absent mais token valide, reconstruire un profil minimal
    if (!user.value) {
      const payload = decodeJwtPayload(refreshed);
      if (payload) {
        user.value = {
          preferred_username: payload.preferred_username || "",
          email: payload.email || null,
        };
        localStorage.setItem("user", JSON.stringify(user.value));
      }
    }

    return !!user.value;
  };

  /**
   * Génère une chaîne aléatoire pour le state OAuth
   */
  const generateRandomString = (length: number): string => {
    const charset =
      "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    let result = "";
    const values = new Uint8Array(length);
    crypto.getRandomValues(values);
    for (let i = 0; i < length; i++) {
      result += charset[values[i] % charset.length];
    }
    return result;
  };

  return {
    user,
    isAuthenticated,
    displayName,
    initials,
    login,
    loginDev,
    logout,
    handleCallback,
    checkAuth,
  };
};
