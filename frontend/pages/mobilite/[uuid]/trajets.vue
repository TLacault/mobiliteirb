<template>
  <div class="trips">
    <AppTripPanel
      v-for="(trip, i) in mobility.trips"
      :key="trip.id"
      class="rise"
      :style="{ '--i': i + 2 }"
      :trip="trip"
      :can-edit="mobility.canEdit"
      :fallback="mobility"
      @point="pointed = $event"
      @preview="preview = $event"
    />
    <button v-if="mobility.canEdit" type="button" class="quiet-btn" :disabled="adding" @click="addTrip">
      <Plus :size="18" aria-hidden="true" />Nouveau trajet
    </button>
  </div>
</template>

<script setup>
import { Plus } from "lucide-vue-next";
import { api } from "~/utils/api";

const { mobility, save } = useMobility();

const adding = ref(false);
async function addTrip() {
  adding.value = true;
  await save(() => api.addTrip(mobility.value.id));
  adding.value = false;
}

const pointed = ref(null);
const preview = ref(null);
const legId = (step) => `${step.a}|${step.b}|${step.mode === "plane"}`;
setScene(() => {
  if (preview.value) return sceneOfSteps([preview.value]);
  const steps = (mobility.value?.trips ?? []).flatMap((trip) => trip.steps);
  const scene = sceneOfSteps(steps);
  const one = steps.find((step) => step.id === pointed.value);
  const target = one?.a && one.b && legId(one);
  if (!target || !scene.legs.some((leg) => leg.id === target)) return scene;
  return { ...scene, legs: scene.legs.map((leg) => ({ ...leg, dim: leg.id !== target })) };
});
</script>

<style scoped>
.trips {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  justify-items: start;
  gap: 0.9rem;

  & > .trip {
    width: 100%;
  }
}
</style>
