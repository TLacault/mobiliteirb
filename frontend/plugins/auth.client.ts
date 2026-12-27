/**
 * Plugin d'initialisation de l'authentification (client-side uniquement)
 *
 * Les plugins Nuxt s'exécutent AVANT les middlewares de route.
 * Cela garantit que checkAuth() restaure la session depuis localStorage
 * avant que le middleware 'auth' ne vérifie isAuthenticated.
 */
export default defineNuxtPlugin(async () => {
  const { checkAuth } = useAuth();
  // checkAuth efface une session morte : le middleware doit savoir qu’elle a existé
  useState("had_session", () => false).value = !!localStorage.getItem("access_token");
  await checkAuth();

  if (sessionStorage.getItem("just_logged_out")) {
    sessionStorage.removeItem("just_logged_out");
    // Le composant de notification doit être hydraté avant d’afficher quoi que ce soit
    const { notify } = useNotification();
    onNuxtReady(() => notify("success", "Vous êtes déconnecté."));
  }
});
