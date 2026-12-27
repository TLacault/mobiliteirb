<template>
  <section class="compare">
    <h2 data-lines>À distance égale, tout dépend du transport</h2>

    <div class="control" data-reveal>
      <label for="distance">Distance</label>
      <output for="distance">{{ formatKm(km) }}</output>
      <input
        id="distance"
        v-model.number="km"
        type="range"
        min="100"
        max="950"
        step="10"
        :aria-valuetext="formatKm(km)"
      />
    </div>

    <ul ref="balls" class="balls" :class="{ flat: !grown }">
      <li v-for="(m, i) in modes" :key="m.name" :style="{ '--i': i, '--s': m.size }">
        <div class="float"><div class="ball" /></div>
        <div class="text">
          <b>{{ formatKg(m.kg) }}</b>
          <span><component :is="m.icon" :size="17" aria-hidden="true" />{{ m.name }}</span>
          <small>{{ m.ratio }}</small>
        </div>
      </li>
    </ul>
    <p class="source">
      Surface des sphères proportionnelle aux émissions par passager. Facteurs
      <a href="https://impactco2.fr" target="_blank" rel="noopener">ADEME Impact CO₂</a>, avion
      court-courrier avec traînées.
    </p>
  </section>
</template>

<script setup>
import { BusFront, CarFront, Plane, TrainFront, Users } from "lucide-vue-next";
import { formatKg, formatKm } from "~/utils/format";
import { FACTORS } from "~/utils/landingExamples";

const MODES = [
  { name: "TGV", icon: TrainFront, factor: FACTORS.tgv },
  { name: "Autocar", icon: BusFront, factor: FACTORS.bus },
  { name: "Covoiturage à deux", icon: Users, factor: FACTORS.carpool },
  { name: "Voiture, seul à bord", icon: CarFront, factor: FACTORS.car },
  { name: "Avion", icon: Plane, factor: FACTORS.plane_short },
];
const HEAVIEST = 950 * FACTORS.plane_short;

const km = ref(580);
const modes = computed(() =>
  MODES.map((m) => {
    const kg = km.value * m.factor;
    return {
      ...m,
      kg,
      size: Math.sqrt(kg / HEAVIEST).toFixed(4), // l'œil compare des surfaces, pas des diamètres
      ratio: m.factor === FACTORS.tgv ? "la référence" : `${Math.round(m.factor / FACTORS.tgv)} fois le TGV`,
    };
  }),
);

// Les sphères gonflent quand elles entrent à l’écran
const balls = ref(null);
const grown = ref(true);
let sight;
onMounted(() => {
  if (!matchMedia(MOTION_OK).matches) return;
  grown.value = false;
  sight = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      grown.value = true;
      sight.disconnect();
    },
    { rootMargin: "0px 0px -30% 0px" },
  );
  sight.observe(balls.value);
});
onBeforeUnmount(() => sight?.disconnect());
</script>

<style scoped>
.compare {
  max-width: calc(1240px + 3rem);
  margin: 0 auto;
  padding: clamp(6rem, 14vh, 9rem) 1.5rem clamp(4rem, 9vh, 6rem);
}

h2 {
  max-width: 15ch;
  font-size: clamp(2.1rem, 4.4vw, 3.6rem);
  font-weight: 650;
  letter-spacing: -0.045em;
  line-height: 1.06;
}

.control {
  display: grid;
  grid-template-columns: auto auto;
  align-items: baseline;
  justify-content: space-between;
  max-width: 30rem;
  margin-top: 2.2rem;

  & label {
    color: var(--ink-soft);
  }
  & output {
    font-size: 1.5rem;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.03em;
  }
  & input {
    grid-column: 1 / -1;
  }
}

input[type="range"] {
  width: 100%;
  height: 2.75rem;
  background: none;
  appearance: none;
  cursor: grab;
  touch-action: pan-y;

  &:active {
    cursor: grabbing;
  }
  &::-webkit-slider-runnable-track {
    height: 4px;
    border-radius: 4px;
    background: #b5d9c7;
  }
  &::-moz-range-track {
    height: 4px;
    border-radius: 4px;
    background: #b5d9c7;
  }
  &::-webkit-slider-thumb {
    width: 2rem;
    height: 2rem;
    margin-top: calc(2px - 1rem);
    border: 7px solid #fff;
    border-radius: 50%;
    background: var(--leaf);
    box-shadow: 0 2px 5px rgb(var(--shadow) / 0.2), 0 10px 22px -8px rgb(var(--shadow) / 0.5);
    appearance: none;
    transition: transform 0.35s var(--ease-out);
  }
  &::-moz-range-thumb {
    width: 1.15rem;
    height: 1.15rem;
    border: 7px solid #fff;
    border-radius: 50%;
    background: var(--leaf);
    box-shadow: 0 10px 22px -8px rgb(var(--shadow) / 0.5);
  }
  &:active::-webkit-slider-thumb {
    transform: scale(1.15);
  }
  &:focus-visible {
    outline: 2px solid var(--leaf);
    outline-offset: 4px;
    border-radius: 999px;
  }
}

.balls {
  --max: min(26vw, 20.5rem);
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
  min-height: calc(var(--max) + 7rem);
  margin-top: 1.5rem;
  list-style: none;

  & li {
    display: grid;
    justify-items: center;
    gap: 1.4rem;
    min-width: 7.5rem;
  }
}

/* Même matière que le globe : lumière en haut à gauche, liseré menthe */
.ball {
  width: calc(var(--s) * var(--max));
  aspect-ratio: 1;
  border-radius: 50%;
  background: radial-gradient(circle at 32% 24%, #2a9a6c, #0f6143 42%, #08301f 95%);
  box-shadow: inset 0 0 calc(var(--s) * 34px) rgb(127 232 185 / 0.6),
    0 calc(var(--s) * 40px) calc(var(--s) * 60px) calc(var(--s) * -22px) rgb(var(--shadow) / 0.55);
  transition: transform 1.1s calc(var(--i) * 90ms) cubic-bezier(0.3, 1.25, 0.5, 1);

  .flat & {
    transform: scale(0);
  }
}

.float {
  animation: float 5s calc(var(--i) * -1.3s) ease-in-out infinite alternate;
}
@keyframes float {
  to {
    transform: translateY(-10px);
  }
}

.text {
  text-align: center;

  & b {
    display: block;
    font-size: 1.55rem;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.035em;
  }
  & span {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    margin-top: 0.1rem;
    font-weight: 550;
    white-space: nowrap;

    & svg {
      color: var(--leaf);
    }
  }
  & small {
    color: var(--ink-soft);
    font-size: 0.88rem;
  }
}

.source {
  margin-top: 2.5rem;
  color: var(--ink-soft);
  font-size: 0.88rem;

  & a {
    color: var(--leaf);
    text-underline-offset: 3px;
  }
}

@media (max-width: 1000px) {
  .balls {
    --max: 20vw;
    gap: 0.5rem;

    & li {
      min-width: 0;
    }
  }
  .text span {
    font-size: 0.88rem;
  }
}

/* Une ligne par transport : sphère à gauche, chiffres à droite */
@media (max-width: 680px) {
  .balls {
    --max: 9.5rem;
    flex-direction: column;
    align-items: stretch;
    gap: 0.9rem;

    & li {
      grid-template-columns: 9.5rem 1fr;
      align-items: center;
      gap: 1.25rem;
    }
  }
  .text {
    justify-self: start;
    text-align: left;

    & span {
      font-size: 1rem;
      justify-content: flex-start;
    }
  }
}
</style>
