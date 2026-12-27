<template>
  <section ref="root" class="features">
    <h2 data-lines>Du premier trajet au rapport final</h2>

    <div class="grid">
      <article class="cell report" data-reveal>
        <h3>Un rapport prêt à rendre</h3>
        <p>Trajets, distances et émissions réunis dans un PDF. Un export CSV garde les données brutes.</p>
        <div class="sheet">
          <img
            src="/images/rapport.webp"
            width="1404"
            height="1075"
            loading="lazy"
            alt="Rapport PDF d’un semestre à Montréal : total des émissions et tableau des trajets aller et retour"
          />
        </div>
      </article>

      <article class="cell choice" data-reveal>
        <h3>Comparez avant de réserver</h3>
        <p>Gardez plusieurs trajets dans la même mobilité, puis choisissez.</p>
        <svg viewBox="0 0 400 150" class="map" aria-hidden="true">
          <path v-for="(o, id) in OPTIONS" :key="id" :d="o.path" :class="{ on: id === mode }" />
          <circle cx="30" cy="122" r="6" />
          <circle cx="370" cy="96" r="6" />
          <text x="22" y="147">Bordeaux</text>
          <text x="378" y="121" text-anchor="end">Munich</text>
          <g :key="mode" class="traveller" :style="{ offsetPath: `path('${OPTIONS[mode].path}')` }">
            <circle r="17" />
            <component :is="OPTIONS[mode].icon" x="-10" y="-10" :size="20" />
          </g>
        </svg>
        <p class="kg">
          <strong>{{ formatKg(shownKg) }}</strong> de CO₂e, exemple pour un aller
        </p>
        <fieldset class="switch">
          <legend class="sr">Exemple de Bordeaux à Munich</legend>
          <span class="thumb" :style="{ transform: `translateX(${mode === 'plane' ? 100 : 0}%)` }" aria-hidden="true" />
          <label v-for="(o, id) in OPTIONS" :key="id">
            <input v-model="mode" type="radio" name="mode-munich" :value="id" class="sr" />
            <span>{{ o.label }}</span>
          </label>
        </fieldset>
      </article>

      <article class="cell modes" data-reveal>
        <h3>25 modes de transport</h3>
        <p>De la marche à l’avion, avec le facteur ADEME de chacun.</p>
        <ul @pointerleave="held = false">
          <li
            v-for="([name, icon, tag], i) in MODES"
            :key="name"
            :class="{ on: i === lit }"
            @pointerenter="hold(i)"
            @pointerdown="hold(i)"
          >
            <component :is="icon" :size="22" :stroke-width="1.75" aria-hidden="true" />
            <small v-if="tag" aria-hidden="true">{{ tag }}</small>
            <span class="sr">{{ name }}</span>
          </li>
        </ul>
        <p class="name" aria-hidden="true">
          <Transition name="roll">
            <span :key="lit">{{ MODES[lit][0] }}</span>
          </Transition>
        </p>
      </article>

      <article class="cell public" data-reveal>
        <div>
          <h3>Partagez, avec ou sans votre nom</h3>
          <p>Une mobilité publiée aide les suivants à préparer la leur. Vous décidez si elle est signée.</p>
          <NuxtLink to="/recherche" class="pill pill-mint">Parcourir les mobilités</NuxtLink>
        </div>
        <div class="card">
          <small>Exemple</small>
          <b>Semestre à Montréal</b>
          <span class="author" :class="{ hidden: anonymous }">
            <component :is="anonymous ? UserRoundX : UserRound" :size="18" aria-hidden="true" />
            <span class="names">
              <span>Publié par Inès G.</span>
              <span>Publié anonymement</span>
            </span>
          </span>
          <button type="button" role="switch" :aria-checked="anonymous" @click="anonymous = !anonymous">
            Rester anonyme <span class="track"><i /></span>
          </button>
        </div>
      </article>
    </div>
  </section>
</template>

<script setup>
import {
  Bike,
  BusFront,
  CarFront,
  Footprints,
  Motorbike,
  Plane,
  PlugZap,
  TrainFront,
  TramFront,
  UserRound,
  UserRoundX,
} from "lucide-vue-next";
import { formatKg } from "~/utils/format";
import { EXAMPLES } from "~/utils/landingExamples";

/* Train ou avion pour Munich */
const munich = EXAMPLES.find((ex) => ex.id === "munich");
const OPTIONS = {
  tgv: { label: "En train", icon: TrainFront, kg: munich.oneWay, path: "M30 122 C90 60 150 78 200 88 S310 116 370 96" },
  plane: { label: "En avion", icon: Plane, kg: munich.alternative.kg, path: "M30 122 C110 -14 280 -20 370 96" },
};
const mode = ref("tgv");
const shownKg = useCountTo(() => OPTIONS[mode.value].kg);

/* Les 25 modes du sélecteur de l’application */
const MODES = [
  ["Marche", Footprints],
  ["Vélo", Bike],
  ["Vélo électrique", Bike],
  ["Métro", TramFront],
  ["Tramway", TramFront],
  ["Avion", Plane],
  ["TGV", TrainFront],
  ["Intercités", TrainFront],
  ["TER", TrainFront],
  ["RER", TrainFront],
  ["Autocar", BusFront],
  ["Bus essence", BusFront],
  ["Bus électrique", BusFront],
  ["Moto", Motorbike],
  ["Scooter", Motorbike],
  ["Voiture essence", CarFront],
  ["Voiture essence, 1 personne", CarFront, 1],
  ["Voiture essence, 2 personnes", CarFront, 2],
  ["Voiture essence, 3 personnes", CarFront, 3],
  ["Voiture essence, 4 personnes", CarFront, 4],
  ["Voiture électrique", PlugZap],
  ["Voiture électrique, 1 personne", PlugZap, 1],
  ["Voiture électrique, 2 personnes", PlugZap, 2],
  ["Voiture électrique, 3 personnes", PlugZap, 3],
  ["Voiture électrique, 4 personnes", PlugZap, 4],
];
const lit = ref(5);
const held = ref(false);
const hold = (i) => {
  held.value = true;
  lit.value = i;
};

const anonymous = ref(false);

// La liste se parcourt seule tant que personne ne la survole
const root = ref(null);
let timer, sight;
onMounted(() => {
  if (!matchMedia(MOTION_OK).matches) return;
  let inView = false;
  sight = new IntersectionObserver(([entry]) => (inView = entry.isIntersecting));
  sight.observe(root.value);
  timer = setInterval(() => {
    if (inView && !held.value && !document.hidden) lit.value = (lit.value + 1) % MODES.length;
  }, 1500);
});
onBeforeUnmount(() => {
  clearInterval(timer);
  sight?.disconnect();
});
</script>

<style scoped>
.features {
  max-width: calc(1240px + 3rem);
  margin: 0 auto;
  padding: clamp(4rem, 10vh, 7rem) 1.5rem;
}

h2 {
  max-width: 14ch;
  font-size: clamp(2.1rem, 4.4vw, 3.6rem);
  font-weight: 650;
  letter-spacing: -0.045em;
  line-height: 1.06;
}

.grid {
  display: grid;
  grid-template-columns: 7fr 5fr;
  gap: 1.25rem;
  margin-top: 3rem;
}

.cell {
  position: relative;
  overflow: clip;
  padding: clamp(1.5rem, 2.6vw, 2.25rem);
  border-radius: var(--r-panel);
  background: #fff;
  box-shadow: 0 1px 2px rgb(var(--shadow) / 0.05), 0 24px 50px -30px rgb(var(--shadow) / 0.3);
}

h3 {
  font-size: clamp(1.4rem, 2vw, 1.75rem);
  font-weight: 650;
  letter-spacing: -0.035em;
  line-height: 1.15;
  text-wrap: balance;

  & + p {
    max-width: 25rem;
    margin-top: 0.6rem;
    color: var(--ink-soft);
    line-height: 1.5;
    text-wrap: pretty;
  }
}

/* ---------- Rapport ---------- */
.report {
  min-height: 34rem;
  background: linear-gradient(160deg, #b9ecd3, #7fd9ae);

  & h3 + p {
    color: #1c4636;
  }
}

.sheet {
  position: absolute;
  top: 11.5rem;
  left: 14%;
  width: 98%;
  perspective: 1400px;

  & img {
    display: block;
    width: 100%;
    height: auto;
    border-radius: var(--r-inner);
    box-shadow: 0 40px 70px -30px rgb(var(--shadow) / 0.6), 0 4px 10px rgb(var(--shadow) / 0.12);
    transform: rotateX(16deg) rotateZ(-7deg);
    transform-origin: 0 0;
    transition: transform 0.9s var(--ease-out);
  }
  @media (hover: hover) {
    .report:hover & img {
      transform: rotateX(0) rotateZ(-2deg) translateY(-14px);
    }
  }
}

/* ---------- Train ou avion ---------- */
.choice {
  display: flex;
  flex-direction: column;
}

.map {
  width: 100%;
  margin: auto 0;
  overflow: visible;

  & path {
    fill: none;
    stroke: #b5d9c7;
    stroke-width: 2.5;
    stroke-linecap: round;
    stroke-dasharray: 1 8;
    transition: stroke 0.4s;

    &.on {
      stroke: var(--leaf);
    }
  }
  & > circle {
    fill: var(--ink);
  }
  & text {
    fill: var(--ink-soft);
    font-size: 15px;
  }
}

.traveller {
  offset-distance: 50%;
  offset-rotate: 0deg;
  color: #fff;

  & circle {
    fill: var(--leaf);
  }
  & :deep(path),
  & :deep(rect) {
    stroke: currentColor;
    stroke-width: 2;
    stroke-dasharray: none;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .traveller {
    animation: travel 5s var(--ease-in-out) infinite alternate;
  }
}
@keyframes travel {
  from {
    offset-distance: 0%;
  }
  to {
    offset-distance: 100%;
  }
}

.kg {
  margin: 1rem 0 1.2rem;
  color: var(--ink-soft);

  & strong {
    display: block;
    color: var(--ink);
    font-size: 3rem;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.05em;
    line-height: 1.05;
  }
}

.switch {
  position: relative;
  display: grid;
  grid-template-columns: 1fr 1fr;
  border: 0;
  border-radius: 999px;
  background: #e3f3ea;

  & .thumb {
    position: absolute;
    inset: 0 50% 0 0;
    border-radius: 999px;
    background: var(--leaf);
    transition: transform 0.5s var(--ease-out);
  }
  & label {
    position: relative;
    display: grid;
    place-items: center;
    height: 2.9rem;
    border-radius: 999px;
    color: var(--ink);
    font-weight: 600;
    cursor: pointer;
    transition: color 0.3s;
  }
  & label:has(:checked) {
    color: #fff;
  }
  & label:has(:focus-visible) {
    outline: 2px solid var(--leaf);
    outline-offset: 3px;
  }
}

/* ---------- Modes de transport ---------- */
.modes {
  order: 3;

  & ul {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 0.35rem;
    margin: 1.4rem 0 1rem;
    list-style: none;
  }
  & li {
    position: relative;
    display: grid;
    place-items: center;
    height: 3.1rem;
    border-radius: var(--r-inner);
    color: var(--leaf);
    transition: background-color 0.5s, color 0.3s, transform 0.5s var(--ease-out);

    &.on {
      background: var(--leaf);
      color: #fff;
      transform: scale(1.06);
      transition-duration: 0.15s, 0.15s, 0.5s;
    }
    & small {
      position: absolute;
      top: 0.5rem;
      left: calc(50% + 0.85rem);
      font-size: 0.75rem;
      font-weight: 650;
    }
  }
}

.name {
  position: relative;
  height: 1.9rem;
  overflow: clip;
  font-size: 1.3rem;
  font-weight: 600;
  letter-spacing: -0.03em;
  line-height: 1.9rem;

  & span {
    position: absolute;
    inset: 0;
  }
}
.roll-enter-active,
.roll-leave-active {
  transition: transform 0.4s var(--ease-out), opacity 0.25s;
}
.roll-enter-from {
  opacity: 0;
  transform: translateY(100%);
}
.roll-leave-to {
  opacity: 0;
  transform: translateY(-100%);
}

/* ---------- Partage ---------- */
.public {
  order: 2;
  display: grid;
  grid-template-columns: 1fr 19rem;
  gap: 2rem;
  background: radial-gradient(90% 120% at 100% 0%, #14714c, transparent 70%), var(--deep);
  color: #fff;

  & h3 + p {
    color: #c3e4d5;
  }
  & > div:first-child {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
  }
  & .pill {
    margin-top: auto;
  }
  & :focus-visible {
    outline: 2px solid var(--mint);
    outline-offset: 3px;
  }
}

.pill-mint {
  background: var(--mint);
  color: var(--deep);

  @media (hover: hover) {
    &:hover {
      background: #a5f3d0;
    }
  }
}

.card {
  display: grid;
  align-self: end;
  gap: 0.35rem;
  padding: 1.3rem;
  border-radius: var(--r-inner);
  background: rgb(255 255 255 / 0.12);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.2);

  & small {
    color: #c3e4d5;
  }
  & b {
    font-size: 1.2rem;
    font-weight: 600;
    letter-spacing: -0.02em;
  }
  & button {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 2.75rem;
    margin-top: 0.8rem;
    border-radius: 999px;
    color: #fff;
    font-weight: 550;
  }
}

.author {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  color: #c3e4d5;

  & .names {
    display: grid;
    height: 1.5em;
    line-height: 1.5;
    overflow: clip;

    & span {
      transition: transform 0.5s var(--ease-out);
    }
  }
  &.hidden .names span {
    transform: translateY(-100%);
  }
}

.track {
  width: 2.75rem;
  height: 1.65rem;
  padding: 3px;
  border-radius: 999px;
  background: rgb(255 255 255 / 0.3);
  transition: background-color 0.3s;

  & i {
    display: block;
    width: 1.275rem;
    height: 1.275rem;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.4s var(--ease-out);
  }
  [aria-checked="true"] & {
    background: var(--mint);
  }
  [aria-checked="true"] & i {
    background: var(--deep);
    transform: translateX(1.1rem);
  }
}

@media (max-width: 1000px) {
  .public {
    grid-template-columns: 1fr;

    & .pill {
      margin-top: 1.6rem;
    }
  }
}

@media (max-width: 820px) {
  .grid {
    grid-template-columns: 1fr;
    margin-top: 2rem;
  }
  .report {
    min-height: 27rem;
  }
  .modes {
    order: 0;
  }
  .map {
    max-width: 26rem;
    margin: 2rem auto 0.5rem;
  }
}
@media (max-width: 480px) {
  .sheet {
    left: 8%;
    width: 150%;
  }
}
</style>
