<template>
  <div class="mobility">
    <div v-if="failed" class="lost rise">
      <h1>{{ failed.title }}</h1>
      <p class="soft">{{ failed.text }}</p>
      <div class="row">
        <button v-if="failed.retry" type="button" class="pill pill-main" @click="refresh">Réessayer</button>
        <NuxtLink to="/dashboard" class="pill" :class="failed.retry ? 'pill-soft' : 'pill-main'">Voir mes mobilités</NuxtLink>
      </div>
    </div>

    <div v-else-if="!mobility" role="status">
      <span class="sr">Chargement de la mobilité</span>
      <div class="skeleton" style="height: 2.6rem; width: 75%" />
      <div class="skeleton" style="height: 1.2rem; width: 45%; margin-top: 0.8rem" />
      <div class="skeleton" style="height: 24rem; margin-top: 2rem; border-radius: 28px" />
    </div>

    <template v-else>
      <header class="rise">
        <div class="top">
          <h1>
            <AppInlineText v-if="mobility.canEdit" :value="mobility.name" label="Nom de la mobilité" @save="rename" />
            <template v-else>{{ mobility.name }}</template>
          </h1>
          <div class="tools">
            <AppMenu v-if="mobility.canEdit" title="Partager" :icon="mobility.isPublic ? Globe2 : Lock" wide>
              <h2>Partage</h2>
              <AppSwitch :model-value="mobility.isPublic" @update:model-value="(isPublic) => update({ isPublic })">
                Visible dans Explorer
              </AppSwitch>
              <AppUnfold :open="mobility.isPublic">
                <AppSwitch :model-value="mobility.isAnonymous" @update:model-value="(isAnonymous) => update({ isAnonymous })">
                  Masquer mon identifiant
                </AppSwitch>
              </AppUnfold>
              <p class="soft small">
                {{ mobility.isPublic ? "Les autres élèves voient les étapes et le bilan. Personne ne peut les modifier." : "Vous seul voyez cette mobilité." }}
              </p>
            </AppMenu>
            <AppMenu title="Actions sur la mobilité">
              <button type="button" @click="exportFile(mobility.id, 'pdf')"><FileText :size="18" aria-hidden="true" />Télécharger le PDF</button>
              <button type="button" @click="exportFile(mobility.id, 'csv')"><Table2 :size="18" aria-hidden="true" />Télécharger le CSV</button>
              <template v-if="mobility.canEdit">
                <button type="button" @click="duplicate(mobility.id)"><Copy :size="18" aria-hidden="true" />Dupliquer</button>
                <AppConfirmButton @confirm="destroy" />
              </template>
            </AppMenu>
          </div>
        </div>

        <component
          :is="mobility.canEdit ? 'button' : 'p'"
          class="path"
          v-bind="mobility.canEdit ? { type: 'button', 'aria-expanded': moving } : {}"
          @click="mobility.canEdit && (moving = !moving)"
        >
          {{ city(mobility.from) }} <ArrowRight :size="16" aria-label="vers" /> {{ city(mobility.to) }}, {{ mobility.year }}
          <Pencil v-if="mobility.canEdit" :size="15" aria-label="Modifier" />
        </component>
        <AppUnfold v-if="mobility.canEdit" :open="moving">
          <div class="slab move">
            <AppRouteFields v-model:from="route_.from" v-model:to="route_.to" v-model:year="route_.year" />
          </div>
        </AppUnfold>

        <div class="figures num">
          <p class="weight">{{ formatKg(shown) }}</p>
          <p class="soft">
            {{ formatKm(mobility.totals.distance) }} et {{ formatTime(mobility.totals.time) }} de trajet,
            en {{ count(mobility.totals.steps, "étape") }}
          </p>
        </div>
      </header>

      <div v-if="!mobility.canEdit" class="borrowed slab rise">
        <p>
          <b>{{ mobility.author ? `Partagée par ${mobility.author}` : "Partagée anonymement" }}</b>
          <span class="soft">Copiez-la pour l’adapter à votre départ.</span>
        </p>
        <button type="button" class="pill pill-main" @click="duplicate(mobility.id)">Copier chez moi</button>
      </div>

      <div class="tabs rise" style="--i: 1">
        <nav aria-label="Vues de la mobilité" :class="{ second: route.path.endsWith('synthese') }">
          <NuxtLink :to="`/mobilite/${mobility.id}/trajets`">Trajets</NuxtLink>
          <NuxtLink :to="`/mobilite/${mobility.id}/synthese`">Synthèse</NuxtLink>
        </nav>
        <p class="saved soft" role="status">
          <Transition name="pop" mode="out-in"><span v-if="label" :key="label" :class="status">{{ label }}</span></Transition>
        </p>
      </div>

      <NuxtPage />
    </template>
  </div>
</template>

<script setup>
import { ArrowRight, Copy, FileText, Globe2, Lock, Pencil, Table2 } from "lucide-vue-next";
import { api, messageOf } from "~/utils/api";
import { city, count, formatKg, formatKm, formatTime } from "~/utils/format";

definePageMeta({ layout: "app", middleware: "auth", key: (route) => route.params.uuid });

const route = useRoute();
const id = route.params.uuid;
const { mobility, status, load, save, duplicate, remove, exportFile } = useMobility();
const failed = ref(null);
useHead({ title: () => mobility.value?.name ?? "Mobilité" });

if (import.meta.client && mobility.value?.id !== id) mobility.value = null;
async function refresh() {
  failed.value = null;
  try {
    await load(id);
  } catch (err) {
    failed.value =
      err?.response?.status === 404
        ? { title: "Cette mobilité n’est pas accessible", text: "Elle a été supprimée, ou son auteur ne la partage plus." }
        : { title: "La mobilité n’a pas pu être chargée", text: messageOf(err), retry: true };
  }
}
onMounted(refresh);

const update = (patch) => save(() => api.updateMobility(id, patch));
async function rename(name, undo) {
  if (!(await update({ name }))) undo();
}
async function destroy() {
  if (await remove(id)) navigateTo("/dashboard");
}

// Départ, arrivée, année : enregistrés dès qu’ils changent
const moving = ref(false);
const route_ = reactive({ from: "", to: "", year: 0 });
watch(mobility, (m) => m && Object.assign(route_, { from: m.from, to: m.to, year: m.year }), { immediate: true });
watch(route_, ({ from, to, year }) => {
  const m = mobility.value;
  if (m && (from !== m.from || to !== m.to || year !== m.year)) update({ from, to, year });
});

const shown = useCountTo(() => mobility.value?.totals.carbon ?? 0);
const label = computed(() => ({ saving: "Enregistrement", saved: "Enregistré", error: "Non enregistré" })[status.value]);
</script>

<style scoped>
.mobility {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.3rem;
}
.lost {
  & p {
    margin-top: 0.7rem;
  }
  & .row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.7rem;
    margin-top: 1.4rem;
  }
}
header {
  position: relative;
  z-index: 4;
}
.top {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}
h1 {
  flex: 1;
  min-width: 0;
}
.tools {
  position: relative;
  display: flex;
  gap: 0.3rem;

  & :deep(.round-btn) {
    background: #fff;
    box-shadow: 0 1px 3px rgb(var(--shadow) / 0.1);
  }
  & h2 {
    margin-bottom: 0.4rem;
  }
}
.small {
  margin-top: 0.5rem;
  font-size: 0.92rem;
}
.path {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 0.45rem;
  max-width: calc(100% + 1.4rem);
  min-height: 2.5rem;
  margin: 0.2rem 0 0 -0.7rem;
  padding: 0 0.7rem;
  border-radius: 999px;
  color: var(--ink-soft);
  font-weight: 500;
  text-align: left;
  overflow-wrap: anywhere;
  transition: background-color 0.2s, color 0.2s;
}
@media (hover: hover) {
  button.path:hover {
    background: rgb(11 107 70 / 0.08);
    color: var(--ink);
  }
}
.move {
  margin: 0.3rem 0 0.6rem;
  padding: 0.7rem;
}
.figures {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.1rem 1rem;
  margin-top: 0.5rem;
}
.weight {
  font-size: clamp(2.6rem, 4.4vw, 3.7rem);
  font-weight: 650;
  letter-spacing: -0.055em;
  line-height: 1.1;
  color: var(--leaf);
}
.borrowed {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem 1rem;
  padding: 1rem 1.1rem 1rem 1.4rem;

  & span {
    display: block;
  }
}

.tabs {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;

  & nav {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    padding: 0.25rem;
    border-radius: 999px;
    background: #dbefe4;

    &::before {
      content: "";
      position: absolute;
      inset: 0.25rem 50% 0.25rem 0.25rem;
      border-radius: 999px;
      background: #fff;
      box-shadow: 0 1px 3px rgb(var(--shadow) / 0.16);
      transition: transform 0.4s var(--ease-out);
    }
    &.second::before {
      transform: translateX(100%);
    }
  }
  & a {
    position: relative;
    display: grid;
    place-items: center;
    min-height: 2.5rem;
    padding: 0 1.4rem;
    border-radius: 999px;
    color: var(--ink-soft);
    font-weight: 600;
    text-decoration: none;
    transition: color 0.2s;

    &.router-link-active {
      color: var(--ink);
    }
  }
}
.saved {
  font-size: 0.92rem;

  & span {
    display: block;
  }
  & .error {
    color: #b3261e;
  }
}
</style>
