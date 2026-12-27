<template>
  <div class="mine">
    <header class="rise">
      <template v-if="failed">
        <h1>Vos mobilités n’ont pas pu être chargées</h1>
        <p class="soft lead">{{ failed }}</p>
        <button type="button" class="pill pill-main retry" @click="refresh">Réessayer</button>
      </template>
      <template v-else-if="!list">
        <span class="sr" role="status">Chargement de vos mobilités</span>
        <div class="skeleton line" /><div class="skeleton line short" />
      </template>
      <template v-else-if="list.length">
        <h1>Vos mobilités pèsent <span class="num total">{{ formatKg(shown) }}</span> de CO₂</h1>
        <p class="soft lead">
          Un Français émet en moyenne {{ formatKg(FRENCH_YEARLY_KG) }} en un an.
          {{ count(list.length, "mobilité") }}, c’est {{ formatPercent(total / FRENCH_YEARLY_KG) }} de cette année type.
        </p>
      </template>
      <template v-else>
        <h1>Où partez-vous ?</h1>
        <p class="soft lead">Donnez un départ et une arrivée : chaque transport s’affiche avec son poids en CO₂ et sa durée.</p>
      </template>
    </header>

    <AppCreateBar ref="bar" class="rise" style="--i: 1" @preview="draft = $event" @created="open" />

    <div v-if="list && !list.length" class="ideas rise" style="--i: 2">
      <p class="soft">Pour essayer, partez d’un exemple :</p>
      <button v-for="[from, to] in IDEAS" :key="to" type="button" class="idea slab" @click="bar.fill(from, to)">
        {{ city(from) }} <ArrowRight :size="17" aria-label="vers" /> {{ city(to) }}
      </button>
    </div>

    <section v-if="!list && !failed" class="cards" aria-hidden="true">
      <div v-for="n in 3" :key="n" class="skeleton ghost" />
    </section>
    <section v-else-if="list?.length" aria-labelledby="cards-title">
      <div class="bar-title rise" style="--i: 2">
        <h2 id="cards-title">Toutes vos mobilités</h2>
        <AppModeLegend />
      </div>
      <TransitionGroup tag="div" name="card" class="cards">
        <AppMobilityCard
          v-for="(m, i) in list"
          :key="m.id"
          class="rise"
          :style="{ '--i': Math.min(i, 6) + 3 }"
          :mobility="m"
          :share="heaviest ? m.totals.carbon / heaviest : 0"
          @mouseenter="point(m.id)"
          @mouseleave="point(null)"
          @focusin="point(m.id)"
          @focusout="point(null)"
        >
          <template #menu>
            <AppMenu :title="`Actions pour ${m.name}`">
              <button type="button" @click="duplicate(m.id)"><Copy :size="18" aria-hidden="true" />Dupliquer</button>
              <button type="button" @click="exportFile(m.id, 'pdf')"><FileText :size="18" aria-hidden="true" />Télécharger le PDF</button>
              <AppConfirmButton @confirm="remove(m.id)" />
            </AppMenu>
          </template>
        </AppMobilityCard>
      </TransitionGroup>
    </section>
  </div>
</template>

<script setup>
import { ArrowRight, Copy, FileText } from "lucide-vue-next";
import { messageOf } from "~/utils/api";
import { city, count, formatKg, formatPercent, FRENCH_YEARLY_KG } from "~/utils/format";

definePageMeta({ layout: "app", middleware: "auth" });
useHead({ title: "Mes mobilités" });

const IDEAS = [
  ["Bordeaux, France", "Barcelone, Espagne"],
  ["Bordeaux, France", "Montréal, Québec, Canada"],
  ["Bordeaux, France", "Berlin, Allemagne"],
];

const { list, loadList, duplicate, remove, exportFile } = useMobility();
const failed = ref("");
const bar = ref(null);
async function refresh() {
  failed.value = "";
  try {
    await loadList();
  } catch (err) {
    if (!list.value) failed.value = messageOf(err);
  }
}
onMounted(refresh);

const total = computed(() => (list.value ?? []).reduce((sum, m) => sum + m.totals.carbon, 0));
const heaviest = computed(() => Math.max(0, ...(list.value ?? []).map((m) => m.totals.carbon)));
const shown = useCountTo(total);

const open = (mobility) => navigateTo(`/mobilite/${mobility.id}/trajets`);

/* ---------- Globe ---------- */
const draft = ref(null); // trajet en cours de création
const pointed = ref(null); // carte survolée, après une courte pause pour ne pas faire tourner le globe au passage
let timer;
function point(id) {
  clearTimeout(timer);
  timer = setTimeout(() => (pointed.value = id), id ? 180 : 320);
}
onBeforeUnmount(() => clearTimeout(timer));

const stepsOf = (m) => m.trips.filter((trip) => trip.counted).flatMap((trip) => trip.steps);
const world = computed(() => sceneOfSteps((list.value ?? []).flatMap(stepsOf)));
setScene(() => {
  if (draft.value) return sceneOfSteps([draft.value]);
  const one = list.value?.find((m) => m.id === pointed.value);
  if (!one) return world.value.legs.length ? world.value : {};
  const scene = sceneOfSteps(stepsOf(one));
  if (!scene.legs.length) return world.value;
  const mine = new Set(scene.legs.map((leg) => leg.id));
  return { ...scene, legs: world.value.legs.map((leg) => ({ ...leg, dim: !mine.has(leg.id) })) };
});
</script>

<style scoped>
.mine {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.6rem;
}
.lead {
  max-width: 52ch;
  margin-top: 0.7rem;
  text-wrap: pretty;
}
.total {
  color: var(--leaf);
  white-space: nowrap;
}
.retry {
  margin-top: 1.1rem;
}
.line {
  height: 2.4rem;

  &.short {
    width: 60%;
    height: 1.2rem;
    margin-top: 0.9rem;
  }
}
.create {
  z-index: 3;
}
.ideas {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;

  & p {
    width: 100%;
  }
}
.idea {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  min-height: 2.9rem;
  padding: 0 1.1rem;
  border-radius: 999px;
  color: var(--ink);
  font-weight: 550;
  transition: color 0.2s, transform 0.3s var(--ease-out);

  @media (hover: hover) {
    &:hover {
      color: var(--leaf);
      transform: translateY(-2px);
    }
  }
}
.bar-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.3rem 1rem;
  margin: 0.6rem 0 0.9rem;
}
.cards {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.8rem;
}
.ghost {
  height: 8.6rem;
  border-radius: var(--r-panel);
}
.card-move {
  transition: transform 0.45s var(--ease-out);
}
.card-leave-active {
  position: absolute;
  width: 100%;
  transition: opacity 0.2s, transform 0.2s;
}
.card-leave-to {
  opacity: 0;
  transform: scale(0.97);
}
</style>
