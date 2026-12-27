/**
 * Middleware d'authentification pour Nuxt 3
 *
 * Protège les routes qui nécessitent une authentification.
 * Si l'utilisateur n'est pas connecté, il est redirigé vers /connexion
 *
 * Usage:
 * Dans une page, ajoutez :
 * definePageMeta({
 *   middleware: 'auth'
 * })
 */
export default defineNuxtRouteMiddleware(async (to, from) => {
  // Ne pas exécuter côté serveur
  if (process.server) return;

  const { isAuthenticated, checkAuth } = useAuth();

  const hadSession = useState("had_session", () => false).value || !!localStorage.getItem("access_token");

  // Revalider la session (token expiré / refresh) pour éviter les faux positifs
  await checkAuth();

  // Vérifier si l'utilisateur est authentifié
  if (!isAuthenticated.value) {
    // Sauvegarder l'URL de destination pour y revenir après connexion
    sessionStorage.setItem("redirect_after_login", to.fullPath);

    // Rediriger vers la page de connexion, qui explique pourquoi
    return navigateTo({
      path: "/connexion",
      query: { raison: hadSession ? "session" : "acces" },
    });
  }
});
