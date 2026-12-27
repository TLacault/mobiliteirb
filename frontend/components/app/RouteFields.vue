<template>
  <div class="route" :class="{ dated: year !== undefined }">
    <AppPlaceField ref="start" v-model="from" label="Départ" />
    <button
      type="button"
      class="round-btn swap"
      :class="{ turned }"
      :disabled="!from && !to"
      aria-label="Inverser le départ et l’arrivée"
      @click="swap"
    >
      <ArrowLeftRight :size="17" aria-hidden="true" />
    </button>
    <AppPlaceField ref="end" v-model="to" label="Arrivée" />
    <div v-if="year !== undefined" class="field">
      <label :for="id">Année</label>
      <select :id="id" v-model.number="year">
        <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
      </select>
    </div>
  </div>
</template>

<script setup>
import { ArrowLeftRight } from "lucide-vue-next";

const from = defineModel("from", { type: String, default: "" });
const to = defineModel("to", { type: String, default: "" });
const year = defineModel("year", { type: Number, default: undefined });

const id = useId();
const now = new Date().getFullYear();
const years = computed(() => {
  const list = Array.from({ length: 12 }, (_, i) => now + 2 - i);
  return !year.value || list.includes(year.value) ? list : [...list, year.value].sort((a, b) => b - a);
});

const turned = ref(false);
function swap() {
  turned.value = !turned.value;
  [from.value, to.value] = [to.value, from.value];
}

const start = ref(null);
const end = ref(null);
defineExpose({ focus: () => (from.value ? end : start).value.focus() });
</script>

<style scoped>
.route {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.4rem;

  &.dated {
    grid-template-columns: 1fr 1fr 6.4rem;
  }
}
/* Le bouton chevauche les deux cases */
.route > .field:first-child {
  padding-right: 1.5rem;
}
.route > .field:nth-child(3) {
  padding-left: 1.6rem;
}
.swap {
  position: absolute;
  top: 50%;
  left: calc((100% - 0.4rem) / 2 + 0.2rem);
  z-index: 1;
  width: 2.25rem;
  height: 2.25rem;
  margin: -1.125rem 0 0 -1.125rem;
  background: #fff;
  box-shadow: 0 1px 3px rgb(var(--shadow) / 0.16);

  .dated & {
    left: calc((100% - 6.4rem - 0.8rem) / 2 + 0.2rem);
  }
  & svg {
    transition: transform 0.4s var(--ease-out);
  }
  &.turned svg {
    transform: rotate(180deg);
  }
  &:disabled {
    opacity: 1;
    color: #8fa89b;
  }
  @media (hover: hover) {
    &:hover:not(:disabled) {
      background: #fff;
    }
  }
}
@media (max-width: 640px) {
  .route,
  .route.dated {
    grid-template-columns: 1fr;
  }
  .route > .field:first-child,
  .route > .field:nth-child(3) {
    padding-inline: 1rem 3.5rem;
  }
  .swap,
  .dated .swap {
    top: calc(3.75rem + 0.2rem);
    left: auto;
    right: 0.9rem;

    & svg {
      rotate: 90deg;
    }
  }
}
</style>
