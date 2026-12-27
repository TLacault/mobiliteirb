<template>
  <article class="card slab" :class="{ away: dimmed }">
    <div class="head">
      <div class="title">
        <h3><NuxtLink :to="`/mobilite/${mobility.id}/trajets`">{{ mobility.name }}</NuxtLink></h3>
        <p class="soft">
          <span class="cities">
            {{ city(mobility.from) }}
            <component :is="twoWay ? ArrowLeftRight : ArrowRight" :size="15" aria-label="vers" />
            {{ city(mobility.to) }}
          </span>
        </p>
      </div>
      <p class="weight num">{{ mobility.totals.steps ? formatKg(mobility.totals.carbon) : "à remplir" }}</p>
      <div v-if="$slots.menu" class="tools"><slot name="menu" /></div>
    </div>
    <AppModeBar v-if="mobility.totals.carbon" :by-mode="mobility.byMode" :share="share" />
    <p class="foot soft num">
      <span>{{ mobility.year }}</span>
      <span v-if="mobility.totals.steps">{{ formatKm(mobility.totals.distance) }}</span>
      <span>{{ count(mobility.totals.steps, "étape") }}</span>
      <span v-if="mobility.totals.missing" class="warn">{{ count(mobility.totals.missing, "étape") }} sans estimation</span>
      <span v-if="$slots.author" class="author"><slot name="author" /></span>
    </p>
  </article>
</template>

<script setup>
import { ArrowLeftRight, ArrowRight } from "lucide-vue-next";
import { city, count, formatKg, formatKm } from "~/utils/format";

const props = defineProps({
  mobility: { type: Object, required: true },
  share: { type: Number, default: 1 }, // poids face au plus lourd de la liste, de 0 à 1
  dimmed: Boolean,
});
const twoWay = computed(() => props.mobility.trips.filter((trip) => trip.counted).length > 1);
</script>

<style scoped>
.card {
  padding: 1.25rem 1.4rem 1.15rem;
  transition: opacity 0.3s, box-shadow 0.3s, transform 0.4s var(--ease-out);

  &.away {
    opacity: 0.62;
  }
}
.head {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
}
.title {
  flex: 1;
  min-width: 0;
}
h3 {
  font-size: 1.12rem;
  font-weight: 650;
  letter-spacing: -0.02em;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
a {
  color: inherit;
  text-decoration: none;

  /* Toute la carte est cliquable */
  &::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: var(--r-panel);
  }
}
.app a:focus-visible {
  outline: none;

  &::after {
    outline: 2px solid var(--leaf);
    outline-offset: 2px;
  }
}
.cities {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 0.4rem;
}
.weight {
  font-size: 1.45rem;
  font-weight: 650;
  letter-spacing: -0.035em;
  line-height: 1.15;
  white-space: nowrap;
}
.tools {
  position: relative;
  z-index: 1;
  margin: -0.45rem -0.7rem 0 -0.4rem;
}
.bar {
  margin-top: 1rem;
}
.foot {
  display: flex;
  flex-wrap: wrap;
  gap: 0.1rem 1.1rem;
  margin-top: 0.8rem;
  font-size: 0.92rem;
}
.warn {
  color: #8a5a00;
}
.author {
  margin-left: auto;
}
@media (hover: hover) {
  .card:hover {
    transform: translateY(-2px);
    box-shadow: 0 1px 2px rgb(var(--shadow) / 0.06), 0 26px 54px -26px rgb(var(--shadow) / 0.55);
  }
}
</style>
