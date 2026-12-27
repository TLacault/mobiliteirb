<template>
  <AuthScene :step="name ? 'arrived' : 'leaving'">
    <div v-if="problem" key="problem" class="state" role="alert">
      <h1 class="rise">{{ problem.title }}</h1>
      <p class="rise" style="--i: 1">{{ problem.text }}</p>
      <NuxtLink to="/connexion" replace class="pill pill-main rise" style="--i: 2">
        Revenir à la connexion <ArrowRight :size="19" aria-hidden="true" />
      </NuxtLink>
    </div>
    <div v-else class="state" role="status">
      <template v-if="name">
        <h1 class="rise">Bonjour {{ name }}</h1>
        <p class="rise" style="--i: 1">
          {{ target === "/dashboard" ? "Votre dashboard s’ouvre." : "Vous retrouvez votre page." }}
        </p>
      </template>
      <template v-else>
        <h1 class="rise">Connexion en cours</h1>
        <p class="rise" style="--i: 1">EirbConnect confirme votre identité.</p>
      </template>
      <span class="wake-line" aria-hidden="true" />
    </div>
  </AuthScene>
</template>

<script setup>
import { ArrowRight } from "lucide-vue-next";
import { BRAND } from "~/utils/brand";

const { user, isAuthenticated, displayName, handleCallback } = useAuth();
const route = useRoute();

const PROBLEMS = {
  access_denied: {
    title: "Connexion annulée",
    text: "Vous avez quitté EirbConnect avant la fin. Rien n’a été enregistré.",
  },
  expired: {
    title: "Ce lien a expiré",
    text: "Un lien de connexion ne sert qu’une fois. Relancez la connexion pour en obtenir un nouveau.",
  },
  missing_cas_login: {
    title: "Identifiant introuvable",
    text: `EirbConnect n’a pas transmis votre identifiant CAS. Réessayez, et prévenez l’équipe ${BRAND} si cela continue.`,
  },
  network: {
    title: `${BRAND} ne répond pas`,
    text: "Vérifiez votre connexion internet, puis réessayez.",
  },
  school: {
    title: "EirbConnect a refusé la connexion",
    text: `Réessayez dans un instant. Si cela continue, prévenez l’équipe ${BRAND}.`,
  },
  server: {
    title: "La connexion a échoué",
    text: "Le problème vient de notre serveur. Réessayez dans un instant.",
  },
};

const problem = ref(null);
const name = ref("");
const target = ref("/dashboard");
let timer;

// replace : le retour arrière ne doit pas rejouer un code déjà utilisé
const leave = () => {
  sessionStorage.removeItem("redirect_after_login");
  return navigateTo(target.value, { replace: true });
};

onMounted(async () => {
  const { code, state, error } = route.query;
  target.value = sessionStorage.getItem("redirect_after_login") || target.value;
  try {
    if (error) throw { kind: error === "access_denied" ? error : "school" };
    await handleCallback(String(code || ""), String(state || ""));
  } catch (err) {
    // Page rechargée juste après la connexion : le lien a servi, la session est bonne
    if (err?.kind === "expired" && isAuthenticated.value) return leave();
    console.error("Connexion refusée :", err);
    problem.value = PROBLEMS[err?.kind] ?? PROBLEMS.server;
    return;
  }

  name.value = user.value.given_name || displayName.value;
  timer = setTimeout(leave, matchMedia(MOTION_OK).matches ? 1700 : 900);
});
onBeforeUnmount(() => clearTimeout(timer));

useHead({ title: "Connexion en cours" });
</script>

<style scoped>
.state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  justify-content: center;
  min-height: 12rem;
}
.pill {
  margin-top: 1.9rem;
}
.wake-line {
  margin-top: 2.1rem;
}
</style>
