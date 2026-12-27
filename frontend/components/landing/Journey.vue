<template>
  <section ref="root" class="journey" :class="{ telling: active >= 0 }">
    <!-- Le globe et le panneau restent à l’écran pendant que le texte défile -->
    <div class="stage">
      <Globe
        :legs="legs"
        :pins="pins"
        :view="view"
        :offset="offset"
        :spin="active < 0"
        @grab="autoplay = false"
      />

      <div
        class="panel glass"
        @pointerdown="autoplay = false"
        @focusin="autoplay = false"
      >
        <fieldset class="cities">
          <legend>Exemple au départ de Bordeaux</legend>
          <span class="thumb" :style="{ transform: `translateX(${index * 100}%)` }" aria-hidden="true" />
          <label v-for="(ex, i) in EXAMPLES" :key="ex.id">
            <input v-model="index" type="radio" name="ville" :value="i" class="sr" />
            <span>{{ ex.city }}</span>
          </label>
        </fieldset>

        <div class="steps" :style="{ height: `${trip.steps.length * 3.5}rem` }">
          <Transition name="swap">
            <ol :key="trip.id">
              <li
                v-for="(s, i) in trip.steps"
                :key="i"
                :style="{ '--i': i }"
                :class="{ next: active >= 0 && i > active, now: i === active }"
              >
                <component :is="ICONS[s.mode]" class="mode" :size="19" aria-hidden="true" />
                <span class="route">
                  <span class="places">
                    {{ s.from }} <ArrowRight :size="13" aria-label="vers" /> {{ s.to }}
                  </span>
                  <small>{{ LABELS[s.mode] }}, {{ formatKm(s.km) }}</small>
                </span>
                <b>{{ formatKg(s.kg) }}</b>
              </li>
            </ol>
          </Transition>
        </div>

        <div class="sum">
          <p>
            <strong>{{ formatKg(shownTotal) }}</strong>
            <span>de CO₂e par personne</span>
          </p>
          <button
            type="button"
            role="switch"
            class="return"
            :aria-checked="isReturn"
            @click="wantsReturn = !wantsReturn"
          >
            <span class="track"><i /></span>
            Aller-retour
          </button>
        </div>
      </div>
    </div>

    <div class="copy">
      <div class="hero">
        <h1>
          <span class="line"><span>Pesez votre mobilité,</span></span>
          <span class="line"><span>trajet par trajet</span></span>
        </h1>
        <p class="lead">
          Décrivez votre départ à l’étranger, {{ BRAND }} calcule ses émissions de CO₂ avec les
          facteurs de l’ADEME.
        </p>
        <div class="actions">
          <NuxtLink to="/dashboard" class="pill pill-main">
            Créer ma mobilité <ArrowRight :size="18" aria-hidden="true" />
          </NuxtLink>
          <NuxtLink to="/recherche" class="pill pill-soft">Parcourir les mobilités</NuxtLink>
        </div>
      </div>

      <div v-for="(c, i) in chapters" :key="i" class="chapter" :data-step="i">
        <div class="note glass" :class="{ on: active === i }">
          <component :is="c.icon" :size="26" :stroke-width="1.75" aria-hidden="true" />
          <h2>{{ c.title }}</h2>
          <p>{{ c.text }}</p>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowRight,
  BusFront,
  Plane,
  Repeat,
  TrainFront,
  TramFront,
} from "lucide-vue-next";
import { BRAND } from "~/utils/brand";
import { FRENCH_YEARLY_KG, formatKg, formatKm } from "~/utils/format";
import { EXAMPLES } from "~/utils/landingExamples";

const ICONS = { tram: TramFront, tgv: TrainFront, plane: Plane, bus: BusFront };
const LABELS = { tram: "Tram", tgv: "TGV", plane: "Avion", bus: "Autocar" };
const HOME = { id: "home", name: "Bordeaux", at: [44.84, -0.58], left: true };

const root = ref(null);
const index = ref(0);
const active = ref(-1); // -1 : haut de page, sinon étape racontée
const wantsReturn = ref(false);
const autoplay = ref(true);
const narrow = ref(false);

const trip = computed(() => EXAMPLES[index.value]);
const last = computed(() => trip.value.steps.length); // chapitre du bilan
const isReturn = computed(() => wantsReturn.value || active.value === last.value);

/* ---------- Récit ---------- */
const pct = (n) => `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: n < 1 ? 1 : 0 }).format(n)} %`;

const chapters = computed(() => {
  const { steps, oneWay, roundTrip, city, alternative } = trip.value;
  const list = steps.map((s) => {
    const part = (s.kg / oneWay) * 100;
    const share = part > 99 ? "presque tout le poids" : pct(part);
    const text = {
      tram: `Quelques arrêts, ${formatKg(s.kg)} de CO₂e. C’est si peu que la ligne ne se voit pas sur le globe.`,
      tgv: `${formatKm(s.km)} sur les rails et seulement ${formatKg(s.kg)}. Le train compte peu, même quand il va loin.`,
      bus: `${formatKm(s.km)} de route pour ${formatKg(s.kg)}. C’est ${share} de l’aller, mais presque sept fois moins qu’en avion.`,
      plane: `${formatKm(s.km)} de vol et ${formatKg(s.kg)}. À lui seul, l’avion fait ${share} de l’aller.`,
    }[s.mode];
    const title = {
      tram: "Le tram jusqu’à la gare",
      tgv: `Le TGV jusqu’à ${s.to}`,
      bus: `L’autocar jusqu’à ${s.to}`,
      plane: `Le vol jusqu’à ${s.to}`,
    }[s.mode];
    return { icon: ICONS[s.mode], title, text };
  });
  const share = `${pct((roundTrip / FRENCH_YEARLY_KG) * 100)} de ce qu’une personne émet en moyenne en un an en France`;
  list.push({
    icon: Repeat,
    title: `${city}, aller et retour`,
    text: alternative
      ? `${formatKg(roundTrip)} au total, soit ${share}. En avion direct, le même voyage pèserait ${formatKg(alternative.kg * 2)}.`
      : `${formatKg(roundTrip)} au total, soit ${share}.`,
  });
  return list;
});

const total = computed(() => {
  const { steps, oneWay, roundTrip } = trip.value;
  if (active.value >= 0 && active.value < last.value)
    return steps.slice(0, active.value + 1).reduce((sum, s) => sum + s.kg, 0) * (wantsReturn.value ? 2 : 1);
  return isReturn.value ? roundTrip : oneWay;
});
const shownTotal = useCountTo(total);

/* ---------- Globe ---------- */
const current = computed(() => trip.value.steps[active.value]);

const legs = computed(() => {
  if (active.value < 0 || active.value >= last.value) return trip.value.legs;
  const done = trip.value.steps.slice(0, active.value + 1).filter((s) => s.a).length;
  return trip.value.legs.slice(0, done);
});

const pins = computed(() => {
  const all = [HOME];
  const steps = trip.value.steps.filter((s) => s.b);
  steps.forEach((s, i) => {
    const isEnd = i === steps.length - 1;
    // Paris n’est nommé que de près : de loin, son étiquette recouvrirait Bordeaux
    if (active.value < 0 || active.value >= last.value ? isEnd : i < legs.value.length)
      all.push({ id: isEnd ? trip.value.id : s.to, name: isEnd ? trip.value.city : s.to, at: s.b });
  });
  return all;
});

const view = computed(() => {
  const s = current.value;
  const { focus } = trip.value;
  const far = narrow.value ? 1.25 : 1;
  const near = narrow.value ? 1.9 : 1;
  if (!s) return { ...focus, altitude: focus.altitude * far };
  if (!s.a) return { lat: 45, lng: 1, altitude: 0.62 * near };
  if (s.mode === "plane") return { ...focus, altitude: 1.55 * far };
  return { lat: (s.a[0] + s.b[0]) / 2, lng: (s.a[1] + s.b[1]) / 2, altitude: 0.75 * near };
});

const offset = computed(() => {
  if (narrow.value) return active.value < 0 ? [0, 0.16] : [0, -0.06];
  return active.value < 0 ? [0.2, 0.02] : [0.1, 0];
});

/* ---------- Défilement et lecture automatique ---------- */
let triggers = [];
const buildTriggers = () => {
  triggers.forEach((t) => t.kill());
  triggers = [...root.value.querySelectorAll(".chapter")].map((el, i) =>
    ScrollTrigger.create({
      trigger: el,
      start: "top 62%",
      end: "bottom 62%",
      onToggle: ({ isActive }) => isActive && (active.value = i),
      onLeaveBack: () => i === 0 && (active.value = -1),
    }),
  );
};
watch(last, buildTriggers, { flush: "post" });

let timer, sight, media;
const onMedia = () => (narrow.value = media.matches);

onMounted(() => {
  buildTriggers();
  media = matchMedia("(max-width: 1024px)");
  onMedia();
  media.addEventListener("change", onMedia);

  // Les destinations défilent seules jusqu’à la première interaction
  let inView = true;
  sight = new IntersectionObserver(([entry]) => (inView = entry.isIntersecting));
  sight.observe(root.value);
  if (matchMedia(MOTION_OK).matches) {
    timer = setInterval(() => {
      if (autoplay.value && inView && active.value < 0 && !document.hidden)
        index.value = (index.value + 1) % EXAMPLES.length;
    }, 6500);
  }
});

onBeforeUnmount(() => {
  clearInterval(timer);
  sight?.disconnect();
  media?.removeEventListener("change", onMedia);
  triggers.forEach((t) => t.kill());
});
</script>

<style scoped>
.journey {
  position: relative;
  margin-top: -73px;
}

.stage {
  position: sticky;
  top: 0;
  height: 100dvh;
  overflow: clip;
  background: radial-gradient(60% 70% at 72% 45%, #d3f3e3, transparent 75%),
    radial-gradient(40% 50% at 10% 100%, #e0f6ea, transparent 80%);

  /* Le décor se fond dans la section suivante, sans arête */
  &::after {
    content: "";
    position: absolute;
    inset: auto 0 0;
    height: 14vh;
    background: linear-gradient(rgb(243 251 247 / 0), #f3fbf7);
    pointer-events: none;
  }
}

/* ---------- Panneau d’exemple ---------- */
.panel {
  position: absolute;
  z-index: 1;
  right: max(1.5rem, calc(50vw - 620px));
  bottom: clamp(1.5rem, 6vh, 4rem);
  width: 25.5rem;
  padding: 1.1rem;
  animation: rise 1s 0.75s var(--ease-out) backwards;
}

.cities {
  position: relative;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  border: 0;

  & legend {
    padding: 0 0.4rem 0.75rem;
    color: var(--ink-soft);
    font-size: 0.88rem;
  }
  & label {
    position: relative;
    z-index: 1;
    display: grid;
    place-items: center;
    height: 2.6rem;
    border-radius: 999px;
    color: var(--ink-soft);
    font-size: 0.92rem;
    font-weight: 550;
    cursor: pointer;
    transition: color 0.3s;

    @media (hover: hover) {
      &:hover {
        color: var(--leaf);
      }
    }
    &:has(:checked) {
      color: #fff;
    }
    &:has(:focus-visible) {
      outline: 2px solid var(--leaf);
      outline-offset: 2px;
    }
  }
}

.thumb {
  position: absolute;
  left: 0;
  bottom: 0;
  width: 25%;
  height: 2.6rem;
  border-radius: 999px;
  background: var(--leaf);
  box-shadow: 0 8px 18px -8px rgb(11 107 70 / 0.8);
  transition: transform 0.55s var(--ease-out);
}

.steps {
  position: relative;
  margin: 0.7rem 0;
  transition: height 0.6s var(--ease-out);

  & ol {
    position: absolute;
    inset: 0 0 auto;
    list-style: none;
  }
  & li {
    display: grid;
    grid-template-columns: 2.4rem 1fr auto;
    align-items: center;
    gap: 0.75rem;
    height: 3.5rem;
    padding: 0 0.6rem 0 0.4rem;
    border-radius: var(--r-inner);
    transition: background-color 0.5s, opacity 0.5s;
  }
  & .next {
    opacity: 0.4;
  }
  & .now {
    background: rgb(11 107 70 / 0.1);
  }
  & b {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
}

.mode {
  justify-self: center;
  color: var(--leaf);
}

.route {
  min-width: 0;
  line-height: 1.35;

  & small {
    color: var(--ink-soft);
    font-size: 0.83rem;
  }
}

.places {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 0.95rem;
  font-weight: 550;
  white-space: nowrap;

  & svg {
    flex-shrink: 0;
    color: var(--leaf);
  }
}

.sum {
  display: flex;
  align-items: end;
  justify-content: space-between;
  padding: 0.4rem 0.5rem 0.3rem;

  & strong {
    display: block;
    font-size: 2.5rem;
    font-weight: 650;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.045em;
    line-height: 1.05;
    white-space: nowrap;
  }
  & p span {
    color: var(--ink-soft);
    font-size: 0.88rem;
  }
}

.return {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-height: 2.75rem;
  color: var(--ink);
  font-size: 0.92rem;
  font-weight: 550;
  border-radius: 999px;

  & .track {
    width: 2.5rem;
    height: 1.5rem;
    padding: 3px;
    border-radius: 999px;
    background: #6b8a7c;
    transition: background-color 0.3s;
  }
  & i {
    display: block;
    width: 1.125rem;
    height: 1.125rem;
    border-radius: 50%;
    background: #fff;
    transition: transform 0.4s var(--ease-out);
  }
  &[aria-checked="true"] .track {
    background: var(--leaf);
  }
  &[aria-checked="true"] i {
    transform: translateX(1rem);
  }
  &:focus-visible {
    outline: 2px solid var(--leaf);
    outline-offset: 3px;
  }
}

.swap-enter-active li {
  transition: opacity 0.4s calc(0.12s + var(--i) * 70ms), transform 0.6s calc(0.12s + var(--i) * 70ms) var(--ease-out);
}
.swap-leave-active li {
  transition: opacity 0.18s, transform 0.18s ease-in;
}
.swap-enter-active,
.swap-leave-active {
  transition: opacity 0.75s;
}
.swap-leave-active {
  transition-duration: 0.2s;
}
.swap-enter-from li {
  opacity: 0;
  transform: translateY(14px);
}
.swap-leave-to li {
  opacity: 0;
  transform: translateY(-8px);
}

/* ---------- Textes ---------- */
.copy {
  position: relative;
  max-width: calc(1240px + 3rem);
  margin: -100dvh auto 0;
  padding: 0 1.5rem;
  pointer-events: none;

  & > * {
    max-width: 36rem;
  }
  & :is(a, .note) {
    pointer-events: auto;
  }
}

.hero {
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: 100dvh;
  padding-top: 73px;
}

h1 {
  font-size: clamp(2.5rem, 4.1vw, 3.75rem);
  font-weight: 650;
  letter-spacing: -0.048em;
  line-height: 1.04;
}

.line {
  display: block;
  overflow: clip;
  overflow-clip-margin: 0.1em;
  padding-bottom: 0.08em;

  & > span {
    display: block;
    animation: line 1.1s 0.1s var(--ease-out) backwards;
  }
  & + .line > span {
    animation-delay: 0.2s;
  }
}

.lead {
  max-width: 29rem;
  margin: 1.4rem 0 2.1rem;
  color: var(--ink-soft);
  font-size: 1.16rem;
  line-height: 1.55;
  animation: rise 1s 0.4s var(--ease-out) backwards;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  animation: rise 1s 0.55s var(--ease-out) backwards;
}

.chapter {
  display: flex;
  align-items: center;
  height: 95dvh;

  &:last-child {
    height: 100dvh;
  }
}

.note {
  width: 26rem;
  padding: 1.9rem;
  transform: translateY(28px);
  opacity: 0;
  transition: opacity 0.6s, transform 0.9s var(--ease-out);

  &.on {
    opacity: 1;
    transform: none;
  }
  & svg {
    color: var(--leaf);
  }
  & h2 {
    margin: 1rem 0 0.6rem;
    font-size: 1.75rem;
    font-weight: 650;
    letter-spacing: -0.035em;
    line-height: 1.12;
    text-wrap: balance;
  }
  & p {
    color: var(--ink-soft);
    font-size: 1.06rem;
    line-height: 1.55;
  }
}

@keyframes line {
  from {
    transform: translateY(110%);
  }
}
@keyframes rise {
  from {
    opacity: 0;
    transform: translateY(26px);
  }
}

@media (max-width: 1180px) and (min-width: 1025px) {
  .panel {
    width: 22.5rem;
  }
  .places {
    font-size: 0.88rem;
  }
  .steps li {
    grid-template-columns: 2rem 1fr auto;
    gap: 0.5rem;
  }
  .lead {
    max-width: 25rem;
  }
  .copy > * {
    max-width: 30rem;
  }
}

/* Téléphone et tablette : texte en haut, globe au milieu, panneau compact en bas */
@media (max-width: 1024px) {
  .panel {
    left: 1rem;
    right: 1rem;
    bottom: 1rem;
    width: auto;
    max-width: 30rem;
    margin: 0 auto;
    padding: 0.8rem;
  }
  .steps {
    display: none;
  }
  .sum {
    padding-top: 0.8rem;
  }
  .hero {
    justify-content: flex-start;
    padding-top: 6.5rem;
  }
  h1 {
    font-size: clamp(2.1rem, 9.2vw, 3.2rem);
  }
  .lead {
    margin: 1rem 0 1.4rem;
    font-size: 1.05rem;
  }
  .chapter {
    align-items: flex-start;
    justify-content: center;
    max-width: none;
    padding-top: 5.5rem;
  }
  .note {
    width: 100%;
    max-width: 30rem;
    padding: 1.4rem;

    & h2 {
      font-size: 1.45rem;
    }
  }
}

@media (max-height: 720px) and (min-width: 1025px) {
  .panel {
    bottom: 1rem;
  }
}
</style>
