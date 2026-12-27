<template>
  <div class="summary">
    <section v-if="!mobility.totals.steps" class="slab block rise" style="--i: 2">
      <h2>Rien à résumer pour l’instant</h2>
      <p class="soft">Ajoutez une étape dans l’onglet Trajets : son bilan apparaîtra ici.</p>
      <NuxtLink :to="`/mobilite/${mobility.id}/trajets`" class="pill pill-main go">Ouvrir les trajets</NuxtLink>
    </section>

    <template v-else>
      <section class="slab block rise" style="--i: 2">
        <h2>Ce qui pèse</h2>
        <ul class="bars">
          <li v-for="row in modes" :key="row.mode">
            <component :is="row.icon" :size="19" aria-hidden="true" />
            <span class="name">{{ row.label }}</span>
            <span class="track" aria-hidden="true">
              <span :style="{ transform: `scaleX(${row.share})`, background: row.color }" />
            </span>
            <b class="num">{{ formatKg(row.carbon) }}</b>
            <span class="soft num side">{{ formatPercent(row.part) }}, {{ formatKm(row.distance) }}</span>
          </li>
        </ul>
        <template v-if="trips.length > 1">
          <h3>Par trajet</h3>
          <ul class="bars">
            <li v-for="trip in trips" :key="trip.id">
              <Route :size="19" aria-hidden="true" />
              <span class="name">{{ trip.name }}</span>
              <span class="track"><AppModeBar :by-mode="trip.steps" :share="trip.share" /></span>
              <b class="num">{{ formatKg(trip.totals.carbon) }}</b>
              <span class="soft num side">{{ formatTime(trip.totals.time) }}</span>
            </li>
          </ul>
        </template>
        <AppModeLegend class="legend" />
      </section>

      <section v-if="mobility.canEdit" class="slab block rise" style="--i: 3">
        <h2>{{ savings > 0 ? `Jusqu’à ${formatKg(savings)} de moins` : "Alléger" }}</h2>
        <AppUnfold>
          <div v-if="searching && !swaps.length" class="hold" role="status">
            <span class="sr">Recherche d’alternatives</span>
            <div class="skeleton" /><div class="skeleton" />
          </div>
          <p v-else-if="!swaps.length" class="soft">
            {{ undone ? "Aucune autre alternative nettement plus légère." : "Aucun transport nettement plus léger à moins de six heures de plus." }}
          </p>
          <ul v-else class="swaps">
            <li v-for="swap in swaps" :key="swap.step.id">
              <component :is="modeInfo(swap.to.mode).icon" :size="20" aria-hidden="true" />
              <p>
                <b>{{ city(swap.step.from) }} à {{ city(swap.step.to) }} : {{ modeInfo(swap.to.mode).label }}</b>
                <span class="soft num">
                  {{ formatKg(swap.saved) }} de moins, {{ delay(swap) }}
                </span>
              </p>
              <button type="button" class="quiet-btn" :disabled="busy" @click="apply(swap)">Remplacer</button>
            </li>
          </ul>
          <p v-if="undone" class="undo">
            <span>{{ undone.text }}</span>
            <button type="button" class="quiet-btn" :disabled="busy" @click="undo">Annuler</button>
          </p>
        </AppUnfold>
      </section>

      <section class="slab block rise" style="--i: 4">
        <h2>Pour situer</h2>
        <p class="fact">
          <b class="num">{{ formatPercent(mobility.totals.carbon / FRENCH_YEARLY_KG) }}</b>
          <span class="soft">de ce qu’un Français émet en un an, soit {{ formatKg(FRENCH_YEARLY_KG) }} en moyenne</span>
        </p>
        <p class="fact">
          <b class="num">{{ count(Math.round(mobility.totals.carbon / PARIS_KG), "trajet") }}</b>
          <span class="soft">Bordeaux à Paris en TGV pour le même poids de CO₂</span>
        </p>
      </section>

      <section class="files rise" style="--i: 5">
        <button v-for="file in FILES" :key="file.format" type="button" class="slab file" :disabled="!!exporting" @click="download(file.format)">
          <component :is="file.icon" :size="22" aria-hidden="true" />
          <span><b>{{ file.name }}</b><span class="soft">{{ exporting === file.format ? "Préparation du fichier" : file.text }}</span></span>
        </button>
      </section>
    </template>
  </div>
</template>

<script setup>
import { FileText, Route, Table2 } from "lucide-vue-next";
import { api } from "~/utils/api";
import { city, count, formatKg, formatKm, formatPercent, formatTime, FRENCH_YEARLY_KG } from "~/utils/format";
import { FACTORS } from "~/utils/landingExamples";
import { modeInfo, splitMode } from "~/utils/modes";

const PARIS_KG = 580 * FACTORS.tgv;
const FILES = [
  { format: "pdf", name: "Rapport PDF", text: "À joindre à un dossier", icon: FileText },
  { format: "csv", name: "Tableau CSV", text: "Une ligne par étape", icon: Table2 },
];

const { mobility, save, exportFile } = useMobility();

/* ---------- Répartition ---------- */
const modes = computed(() => {
  const rows = [...mobility.value.byMode].sort((a, b) => b.carbon - a.carbon);
  const total = mobility.value.totals.carbon || 1;
  return rows.map((row) => ({
    ...modeInfo(row.mode),
    ...row,
    part: row.carbon / total,
    share: Math.max(0.012, row.carbon / (rows[0].carbon || 1)),
  }));
});
const trips = computed(() => {
  const list = mobility.value.trips.filter((trip) => trip.counted && trip.steps.length);
  const heaviest = Math.max(...list.map((trip) => trip.totals.carbon)) || 1;
  return list.map((trip) => ({ ...trip, share: trip.totals.carbon / heaviest }));
});

/* ---------- Alternatives : les étapes les plus lourdes, face au plus léger des transports réalistes ---------- */
const swaps = ref([]);
const searching = ref(true);
const savings = computed(() => swaps.value.reduce((sum, swap) => sum + swap.saved, 0));

function better(step, options) {
  const fits = options.filter((o) => {
    if (["bike", "bike_electric", "walk"].includes(o.mode) && o.distance > 15) return false;
    if (splitMode(o.mode).people > 1) return false; // le nombre de passagers ne se décide pas d’ici
    return o.time <= step.time + 360;
  });
  const to = fits.sort((a, b) => a.carbon - b.carbon)[0];
  const saved = to ? step.carbon - to.carbon : 0;
  return saved >= 1 && saved / step.carbon >= 0.2 ? { step, to, saved } : null;
}
let turn = 0;
watch(
  () => mobility.value.trips,
  async (list) => {
    if (!mobility.value.canEdit) return;
    const mine = ++turn;
    searching.value = true;
    const heavy = list
      .filter((trip) => trip.counted)
      .flatMap((trip) => trip.steps)
      .filter((step) => step.carbon >= 1 && !step.manual)
      .sort((a, b) => b.carbon - a.carbon)
      .slice(0, 5);
    const found = await Promise.all(
      heavy.map((step) => api.compare(step.from, step.to).then(({ options }) => better(step, options), () => null)),
    );
    if (mine !== turn) return;
    swaps.value = found.filter(Boolean);
    searching.value = false;
  },
  { immediate: import.meta.client },
);
const delay = ({ step, to }) => {
  const more = Math.round(to.time - step.time);
  if (Math.abs(more) < 5) return "pour la même durée";
  return more > 0 ? `${formatTime(more)} de plus` : `${formatTime(-more)} gagnées`;
};

const busy = ref(false);
const undone = ref(null); // dernier remplacement, annulable
async function change(step, mode) {
  busy.value = true;
  const ok = await save(() => api.updateStep(step.id, { mode }));
  busy.value = false;
  return ok;
}
async function apply({ step, to, saved }) {
  if (await change(step, to.mode)) {
    undone.value = { step, text: `Nouveau transport : ${modeInfo(to.mode).label}, ${formatKg(saved)} de moins.` };
  }
}
async function undo() {
  if (await change(undone.value.step, undone.value.step.mode)) undone.value = null;
}

const exporting = ref("");
async function download(format) {
  exporting.value = format;
  await exportFile(mobility.value.id, format);
  exporting.value = "";
}

setScene(() => sceneOfSteps(mobility.value ? mobility.value.trips.filter((t) => t.counted).flatMap((t) => t.steps) : []));
</script>

<style scoped>
.summary {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.9rem;
}
.block {
  padding: 1.35rem 1.4rem;

  & h2 + * {
    margin-top: 0.7rem;
  }
}
.go {
  margin-top: 1.1rem;
}
h3 {
  margin: 1.4rem 0 0.2rem;
  font-size: 1rem;
  font-weight: 650;
}
.bars li {
  display: grid;
  grid-template-columns: 1.4rem minmax(0, 1.2fr) minmax(4rem, 1fr) 5rem;
  align-items: center;
  gap: 0.1rem 0.75rem;
  padding: 0.55rem 0;

  & svg {
    color: var(--ink-soft);
  }
  & b {
    font-weight: 650;
    text-align: right;
    white-space: nowrap;
  }
}
.name {
  font-weight: 550;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.side {
  grid-column: 2 / -1;
  font-size: 0.89rem;
}
.track {
  display: block;

  & > span {
    display: block;
    height: 10px;
    border-radius: 0 5px 5px 0;
    transform-origin: 0 50%;
    transition: transform 0.6s var(--ease-out);
  }
}
.legend {
  margin-top: 0.8rem;
}

.hold {
  display: grid;
  gap: 0.5rem;

  & .skeleton {
    height: 3rem;
  }
}
.swaps li {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.5rem 0;

  & > svg {
    flex: none;
    color: var(--leaf);
  }
  & p {
    flex: 1;
    min-width: 0;
    line-height: 1.4;
  }
  & b {
    display: block;
    font-weight: 600;
  }
  & span {
    font-size: 0.93rem;
  }
}
.undo {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.8rem;
  margin-top: 0.6rem;
  padding: 0.2rem 0.3rem 0.2rem 1rem;
  border-radius: var(--r-inner);
  background: #e3f3ea;
  font-size: 0.95rem;
}

.fact {
  display: grid;
  grid-template-columns: minmax(7.6rem, auto) 1fr;
  align-items: baseline;
  gap: 0 1rem;
  padding: 0.35rem 0;

  & b {
    font-size: 1.35rem;
    font-weight: 650;
    letter-spacing: -0.03em;
    white-space: nowrap;
  }
}

.files {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.8rem;
}
.file {
  display: flex;
  align-items: center;
  gap: 0.9rem;
  padding: 1.1rem 1.2rem;
  color: var(--ink);
  text-align: left;
  transition: transform 0.4s var(--ease-out);

  & svg {
    flex: none;
    color: var(--leaf);
  }
  & b,
  & span > span {
    display: block;
    line-height: 1.35;
  }
  & span > span {
    font-size: 0.92rem;
  }
}
@media (hover: hover) {
  .file:hover:not(:disabled) {
    transform: translateY(-2px);
  }
}
@media (max-width: 640px) {
  .files {
    grid-template-columns: 1fr;
  }
  .bars li {
    grid-template-columns: 1.4rem 1fr auto;
  }
  .bars .track {
    grid-area: 2 / 2 / auto / -1;
  }
  .fact {
    grid-template-columns: 1fr;
  }
}
</style>
