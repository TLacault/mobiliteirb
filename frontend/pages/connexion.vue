<template>
  <AuthScene :step="opening ? 'leaving' : 'idle'">
    <!-- La session vit dans le navigateur : le HTML généré ne peut pas savoir quoi afficher -->
    <ClientOnly>
      <div v-if="!isAuthenticated">
        <h1 class="rise"><span class="whole">Connectez-vous</span> à {{ BRAND }}</h1>
        <p class="rise" style="--i: 1">
          Votre identifiant CAS suffit. Votre espace se crée tout seul à la première connexion.
        </p>

        <p v-if="reason" class="reason rise" style="--i: 2" role="status">
          <component :is="reason.icon" :size="20" aria-hidden="true" />{{ reason.text }}
        </p>

        <!-- Une ligne par moyen de connexion -->
        <div class="methods rise" style="--i: 2">
          <button type="button" class="pill pill-main" :aria-disabled="opening" @click="open">
            {{ opening ? "Ouverture d’EirbConnect" : "Continuer avec EirbConnect" }}
            <span v-if="opening" class="wake-line" aria-hidden="true" />
            <ArrowRight v-else :size="19" aria-hidden="true" />
          </button>
          <!-- Absent de la version en ligne : le serveur refuse cette route hors développement -->
          <button v-if="isDev" type="button" class="pill pill-soft" @click="enterAsDemo">Compte de démonstration</button>
        </div>
        <div role="status">
          <p v-if="slow" class="slow">
            EirbConnect met du temps à répondre. Vérifiez votre réseau ou le VPN de l’école, puis réessayez.
          </p>
        </div>

        <ul class="facts rise" style="--i: 3">
          <li>
            <KeyRound :size="20" aria-hidden="true" />
            Votre mot de passe reste chez EirbConnect, {{ BRAND }} ne le voit jamais.
          </li>
          <li>
            <IdCard :size="20" aria-hidden="true" />
            EirbConnect nous transmet votre nom, votre e-mail et votre école.
          </li>
        </ul>
      </div>

      <div v-else class="profile">
        <span class="avatar rise" aria-hidden="true">{{ initials }}</span>
        <h1 class="rise" style="--i: 1">{{ displayName }}</h1>
        <dl class="rise" style="--i: 2">
          <div v-for="row in rows" :key="row.label" :class="{ wide: row.wide }">
            <dt>{{ row.label }}</dt>
            <dd>{{ row.value }}</dd>
          </div>
        </dl>
        <div class="actions rise" style="--i: 3">
          <NuxtLink to="/dashboard" class="pill pill-main">
            Mes mobilités <ArrowRight :size="19" aria-hidden="true" />
          </NuxtLink>
          <button type="button" class="pill pill-soft" @click="logout">Se déconnecter</button>
        </div>
      </div>
    </ClientOnly>
  </AuthScene>
</template>

<script setup>
import { ArrowRight, Clock, IdCard, KeyRound, Lock } from "lucide-vue-next";
import { BRAND } from "~/utils/brand";

const { user, isAuthenticated, displayName, initials, login, loginDev, logout } = useAuth();
const route = useRoute();

// Pourquoi on arrive ici : posé par le middleware auth et par authFetch
const REASONS = {
  acces: { icon: Lock, text: "Cette page demande d’être connecté. Vous y reviendrez juste après." },
  session: { icon: Clock, text: "Votre session a expiré. Reconnectez-vous pour reprendre là où vous étiez." },
};
const reason = computed(() => REASONS[route.query.raison]);

const rows = computed(() => {
  const u = user.value ?? {};
  return [
    { label: "École", value: u.ecole },
    { label: "Diplôme", value: u.diplome },
    { label: "Identifiant CAS", value: u.preferred_username },
    { label: "E-mail", value: u.email, wide: true },
  ]
    .map((row) => ({ ...row, value: [row.value].flat().filter(Boolean).join(", ") }))
    .filter((row) => row.value);
});

const isDev = import.meta.dev;
const enterAsDemo = async () => {
  await loginDev();
  navigateTo(sessionStorage.getItem("redirect_after_login") || "/dashboard");
  sessionStorage.removeItem("redirect_after_login");
};

const opening = ref(false);
const slow = ref(false);
let timers = [];

const reset = () => {
  timers.forEach(clearTimeout);
  timers = [];
  opening.value = false;
};

// Le globe plonge sur Bordeaux, puis on part. Au bout de 9 s sans réponse, on rend le bouton.
const open = () => {
  if (opening.value) return;
  opening.value = true;
  slow.value = false;
  timers = [
    setTimeout(login, matchMedia(MOTION_OK).matches ? 750 : 0),
    setTimeout(() => {
      reset();
      slow.value = true;
    }, 9000),
  ];
};

// Retour arrière depuis EirbConnect : la page revient telle qu’on l’a quittée
const onShow = (event) => event.persisted && reset();
onMounted(() => addEventListener("pageshow", onShow));
onBeforeUnmount(() => {
  removeEventListener("pageshow", onShow);
  reset();
});

useHead({ title: "Connexion" });
</script>

<style scoped>
.whole {
  white-space: nowrap;
}

.methods {
  display: grid;
  gap: 0.75rem;
  margin-top: 1.75rem;

  & .pill {
    position: relative;
    height: 3.6rem;
    overflow: hidden;
  }
  & .wake-line {
    position: absolute;
    inset: auto 0 0;
    border-radius: 0;
  }
}

.reason {
  display: flex;
  gap: 0.75rem;
  margin-top: 1.5rem;
  padding: 0.9rem 1rem;
  border-radius: var(--r-inner);
  background: rgb(11 107 70 / 0.09);
  font-weight: 500;
  line-height: 1.45;

  & + .methods {
    margin-top: 1rem;
  }
  & svg {
    flex: none;
    margin-top: 0.1rem;
    color: var(--leaf);
  }
}

.slow {
  margin-top: 1rem;
  line-height: 1.5;
}

.facts {
  display: grid;
  gap: 0.85rem;
  margin-top: 1.9rem;
  color: var(--ink-soft);
  font-size: 0.95rem;
  line-height: 1.5;
  list-style: none;

  & li {
    display: flex;
    gap: 0.75rem;
  }
  & svg {
    flex: none;
    margin-top: 0.1rem;
    color: var(--leaf);
  }
}

/* ---------- Profil ---------- */
.avatar {
  display: grid;
  place-items: center;
  width: 4.5rem;
  height: 4.5rem;
  margin-bottom: 1.4rem;
  border-radius: 50%;
  background: var(--leaf);
  color: #fff;
  font-size: 1.55rem;
  font-weight: 650;
  letter-spacing: -0.02em;
}

dl {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.35rem 1.5rem;
  margin-top: 1.75rem;
}
.wide {
  grid-column: 1 / -1;
}
dt {
  color: var(--ink-soft);
  font-size: 0.9rem;
}
dd {
  margin-top: 0.2rem;
  font-size: 1.08rem;
  font-weight: 600;
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 2.1rem;

  & .pill {
    flex: 1 1 auto;
    padding-inline: 1.1rem;
  }
}
</style>
