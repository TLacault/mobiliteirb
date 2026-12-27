<template>
  <div class="explore">
    <header class="rise">
      <h1>Où partent les autres ?</h1>
      <p class="soft lead">Les mobilités que les élèves ont choisi de partager, avec leur poids réel. Copiez-en une pour préparer la vôtre.</p>
    </header>

    <form class="filters glass rise" style="--i: 1" role="search" @submit.prevent>
      <div class="field wide">
        <label for="q">Rechercher</label>
        <input id="q" v-model="text" type="search" maxlength="80" placeholder="Ville, pays ou nom" autocomplete="off" />
      </div>
      <div v-for="f in SELECTS" :key="f.key" class="field">
        <label :for="f.key">{{ f.label }}</label>
        <select :id="f.key" :value="filters[f.key]" @change="set(f.key, $event.target.value)">
          <option v-for="[value, name, icon] in f.options" :key="value" :value="value">
            <component :is="icon" v-if="icon" :size="18" aria-hidden="true" />{{ name }}
          </option>
        </select>
      </div>
    </form>

    <AppUnfold>
      <div v-if="pins.length > 1 || filters.place" class="places" role="group" aria-label="Destinations">
        <button
          v-for="pin in chips"
          :key="pin.place"
          type="button"
          class="chip num"
          :aria-pressed="pin.place === filters.place"
          @click="togglePlace(pin.place)"
        >
          {{ city(pin.place) }}
          <X v-if="pin.place === filters.place" :size="15" aria-hidden="true" />
          <span v-else>{{ pin.count }}</span>
        </button>
      </div>
    </AppUnfold>

    <div class="count">
      <h2 role="status">{{ heading }}</h2>
      <button v-if="active" type="button" class="quiet-btn" @click="reset">Effacer les filtres</button>
    </div>

    <div v-if="failed" class="slab empty">
      <p>{{ failed }}</p>
      <button type="button" class="pill pill-main" @click="search()">Réessayer</button>
    </div>
    <div v-else-if="!answer" class="cards" aria-hidden="true">
      <div v-for="n in 3" :key="n" class="skeleton ghost" />
    </div>
    <div v-else-if="!results.length" class="slab empty">
      <p>{{ active ? "Aucune mobilité partagée ne correspond à ces filtres." : "Personne n’a encore partagé de mobilité. La vôtre peut être la première : ouvrez-la, puis « Partager »." }}</p>
      <button v-if="active" type="button" class="pill pill-main" @click="reset">Tout afficher</button>
      <NuxtLink v-else to="/dashboard" class="pill pill-main">Voir mes mobilités</NuxtLink>
    </div>
    <template v-else>
      <TransitionGroup tag="div" name="card" class="cards" :class="{ stale: loading }">
        <AppMobilityCard
          v-for="(m, i) in results"
          :key="m.id"
          class="rise"
          :style="{ '--i': (i % 12) + 2 }"
          :mobility="m"
          :share="m.totals.carbon / heaviest"
          @mouseenter="point(m.id)"
          @mouseleave="point(null)"
          @focusin="point(m.id)"
          @focusout="point(null)"
        >
          <template v-if="m.author" #author>{{ m.author }}</template>
        </AppMobilityCard>
      </TransitionGroup>
      <button v-if="results.length < answer.total" type="button" class="pill pill-soft next" :disabled="loading" @click="next">
        Afficher la suite
      </button>
    </template>
  </div>
</template>

<script setup>
import { Route, X } from "lucide-vue-next";
import { api, messageOf } from "~/utils/api";
import { city, count } from "~/utils/format";
import { ALL_MODES } from "~/utils/modes";

definePageMeta({ layout: "app", middleware: "auth" });
useHead({ title: "Explorer" });

/* ---------- Filtres : gardés dans l’adresse, donc partageables ---------- */
const route = useRoute();
const router = useRouter();
const DEFAULTS = { q: "", place: "", mode: "", maxCarbon: "", year: "", sort: "recent" };
const filters = computed(() => ({ ...DEFAULTS, ...route.query }));
const active = computed(() => Object.keys(DEFAULTS).some((key) => key !== "sort" && filters.value[key]));
const set = (key, value) =>
  router.replace({ query: Object.fromEntries(Object.entries({ ...filters.value, [key]: value }).filter(([k, v]) => k in DEFAULTS && v && v !== DEFAULTS[k])) });
const reset = () => router.replace({ query: {} });
const togglePlace = (place) => set("place", place === filters.value.place ? "" : place);

const text = ref(filters.value.q);
let typing;
watch(text, (value) => {
  clearTimeout(typing);
  typing = setTimeout(() => value.trim() !== filters.value.q && set("q", value.trim()), 300);
});
watch(() => filters.value.q, (q) => q !== text.value.trim() && (text.value = q));

const SELECTS = computed(() => [
  { key: "mode", label: "Transport", options: [["", "Tous", Route], ...ALL_MODES.map((m) => [m.id, m.label, m.icon])] },
  { key: "maxCarbon", label: "Poids max.", options: [["", "Tous"], ["10", "10 kg"], ["50", "50 kg"], ["250", "250 kg"], ["1000", "1 t"]] },
  { key: "year", label: "Année", options: [["", "Toutes"], ...(answer.value?.years ?? []).map((y) => [String(y), y])] },
  { key: "sort", label: "Trier par", options: [["recent", "Récentes"], ["light", "Légères"], ["heavy", "Lourdes"]] },
]);

/* ---------- Résultats ---------- */
const answer = shallowRef(null);
const results = shallowRef([]);
const loading = ref(false);
const failed = ref("");
let turn = 0;
async function search(page = 1) {
  const mine = ++turn;
  loading.value = true;
  try {
    const query = Object.fromEntries(Object.entries(filters.value).filter(([k, v]) => k in DEFAULTS && v));
    const found = await api.explore({ ...query, page });
    if (mine !== turn) return;
    answer.value = found;
    results.value = page > 1 ? [...results.value, ...found.results] : found.results;
    failed.value = "";
  } catch (err) {
    if (mine === turn) failed.value = messageOf(err);
  }
  if (mine === turn) loading.value = false;
}
const next = () => search(answer.value.page + 1);
onMounted(() => search());
watch(() => JSON.stringify(filters.value), () => search());
onBeforeUnmount(() => clearTimeout(typing));

const heading = computed(() => {
  if (failed.value) return "Recherche interrompue";
  if (!answer.value) return "Recherche en cours";
  const n = answer.value.total ? count(answer.value.total, "mobilité") : "Aucune mobilité";
  return filters.value.place ? `${n} vers ${city(filters.value.place)}` : n;
});
const heaviest = computed(() => Math.max(1, ...results.value.map((m) => m.totals.carbon)));

/* ---------- Globe : une épingle par destination, cliquable ---------- */
const pins = computed(() => answer.value?.pins ?? []);
const chips = computed(() => {
  const list = [...pins.value].sort((a, b) => b.count - a.count).slice(0, 8);
  const here = filters.value.place;
  return here && !list.some((pin) => pin.place === here) ? [{ place: here, count: 0 }, ...list] : list;
});

const pointed = ref(null);
let timer;
function point(id) {
  clearTimeout(timer);
  timer = setTimeout(() => (pointed.value = id), id ? 180 : 320);
}
onBeforeUnmount(() => clearTimeout(timer));

setScene(() => {
  const one = results.value.find((m) => m.id === pointed.value);
  const scene = one && sceneOfSteps(one.trips.filter((t) => t.counted).flatMap((t) => t.steps));
  if (scene?.legs.length) return scene;
  // La destination choisie d’abord, puis les plus demandées : elles gardent leur étiquette
  const rank = (p) => (p.place === filters.value.place ? 1e9 : p.count);
  const all = pinsOf(
    [...pins.value]
      .sort((a, b) => rank(b) - rank(a))
      .map((p) => ({ id: p.place, name: city(p.place), at: p.at, count: p.count, active: p.place === filters.value.place })),
  );
  return { pins: all, points: all.map((p) => p.at), spin: !filters.value.place, onPick: togglePlace };
});
</script>

<style scoped>
.explore {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.2rem;
}
.lead {
  max-width: 50ch;
  margin-top: 0.7rem;
  text-wrap: pretty;
}
.filters {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr 1.05fr 1.35fr;
  gap: 0.4rem;
  padding: 0.7rem;

  & .wide {
    grid-column: 1 / -1;
  }
  & .field:not(:focus-within) {
    background: rgb(224 241 232 / 0.75);
  }
}
.places {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 2.5rem;
  padding: 0 0.95rem;
  border-radius: 999px;
  background: #fff;
  box-shadow: 0 1px 3px rgb(var(--shadow) / 0.1);
  color: var(--ink);
  font-size: 0.95rem;
  font-weight: 550;
  transition: background-color 0.2s, color 0.2s, transform 0.2s var(--ease-out);

  & span {
    color: var(--ink-soft);
    font-weight: 500;
  }
  &:active {
    transform: scale(0.96);
  }
  &[aria-pressed="true"] {
    background: var(--leaf);
    color: #fff;
  }
}
@media (hover: hover) {
  .chip[aria-pressed="false"]:hover {
    background: #e0f1e8;
  }
}
.count {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  min-height: 2.75rem;
}
.cards {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.8rem;
  transition: opacity 0.2s;

  &.stale {
    opacity: 0.6;
  }
}
.ghost {
  height: 8.6rem;
  border-radius: var(--r-panel);
}
.empty {
  display: grid;
  justify-items: start;
  gap: 1.1rem;
  padding: 1.5rem;
}
.next {
  justify-self: center;
  background: #fff;
}
.card-leave-active {
  display: none;
}
@media (max-width: 640px) {
  .filters {
    grid-template-columns: 1fr 1fr;
  }
}
</style>
