<template>
  <div class="picker" @mouseleave="emit('preview', null)">
    <div v-if="loading" class="wait" role="status">
      <span class="sr">Comparaison des transports en cours</span>
      <div v-for="n in 5" :key="n" class="skeleton" :style="{ opacity: 1.1 - n * 0.18 }" />
    </div>

    <p v-else-if="problem" class="problem" role="alert">
      <TriangleAlert :size="19" aria-hidden="true" />
      <span>{{ problem }}</span>
      <button type="button" class="quiet-btn" @click="load">Réessayer</button>
    </p>

    <template v-else>
      <ul role="radiogroup" aria-label="Transport">
        <li v-for="row in visible" :key="row.base" :class="{ on: row.base === chosen.base }">
          <button
            type="button"
            role="radio"
            class="option"
            :aria-checked="row.base === chosen.base"
            @click="pick(row)"
            @mouseenter="emit('preview', row.mode)"
            @focus="emit('preview', row.mode)"
          >
            <component :is="row.icon" :size="20" class="icon" aria-hidden="true" />
            <span class="name">
              {{ row.label }}
              <small v-if="row.note">{{ row.note }}</small>
            </span>
            <span class="track" aria-hidden="true">
              <span :style="{ transform: `scaleX(${row.share})`, background: row.color }" />
            </span>
            <b class="num">{{ formatKg(row.carbon) }}</b>
            <span class="num time">{{ formatTime(row.time) }}</span>
          </button>
          <AppUnfold v-if="row.people" :open="row.base === chosen.base">
            <div class="people">
              <span id="people">Personnes à bord</span>
              <button type="button" class="round-btn" aria-label="Une personne de moins" :disabled="row.people < 2" @click="crowd(row, -1)">
                <Minus :size="17" aria-hidden="true" />
              </button>
              <b class="num" aria-live="polite">{{ row.people }}</b>
              <button type="button" class="round-btn" aria-label="Une personne de plus" :disabled="row.people > 4" @click="crowd(row, 1)">
                <Plus :size="17" aria-hidden="true" />
              </button>
            </div>
          </AppUnfold>
        </li>
      </ul>
      <button v-if="rows.length > visible.length" type="button" class="quiet-btn more" @click="all = true">
        Voir les {{ rows.length - visible.length }} autres
      </button>
    </template>
  </div>
</template>

<script setup>
import { Minus, Plus, TriangleAlert } from "lucide-vue-next";
import { api, messageOf } from "~/utils/api";
import { formatKg, formatTime } from "~/utils/format";
import { carMode, modeInfo, splitMode } from "~/utils/modes";

const props = defineProps({ from: { type: String, required: true }, to: { type: String, required: true } });
const mode = defineModel({ type: String, default: null });
const emit = defineEmits(["preview", "ready"]);

const answer = shallowRef(null);
const loading = ref(true);
const problem = ref("");
const all = ref(false);
const chosen = computed(() => splitMode(mode.value));

let turn = 0;
async function load() {
  const mine = ++turn;
  loading.value = true;
  problem.value = "";
  try {
    const found = await api.compare(props.from, props.to);
    if (mine !== turn) return;
    answer.value = found;
    if (!found.options.length) problem.value = "Aucun transport trouvé entre ces deux lieux.";
    emit("ready", found);
  } catch (err) {
    if (mine === turn) problem.value = messageOf(err);
  }
  if (mine === turn) loading.value = false;
}
watch(() => [props.from, props.to], load);
onMounted(load);

// Une voiture tient sur une ligne, quel que soit le nombre de passagers
const rows = computed(() => {
  const options = answer.value?.options ?? [];
  const list = options
    .filter((o) => {
      const { base, people } = splitMode(o.mode);
      return !people || people === (chosen.value.base === base ? chosen.value.people : 1);
    })
    .map((o) => ({ ...modeInfo(splitMode(o.mode).base), ...splitMode(o.mode), ...o }));
  const heaviest = Math.max(...list.map((o) => o.carbon));
  list.sort((a, b) => a.carbon - b.carbon);
  const time = Math.min(...list.map((o) => o.time));
  const fastest = list.find((o) => o.time === time); // à durée égale, le plus léger
  return list.map((o) => ({
    ...o,
    share: Math.max(0.012, o.carbon / heaviest || 0),
    note: list.length < 2 ? "" : o === list[0] ? "le plus léger" : o === fastest ? "le plus rapide" : "",
  }));
});
const visible = computed(() => {
  if (all.value || rows.value.length <= 7) return rows.value;
  return rows.value.filter((row, i) => i < 5 || row.base === chosen.value.base || row.note);
});

const pick = (row) => (mode.value = row.mode);
const crowd = (row, by) => (mode.value = carMode(row.base, row.people + by));
</script>

<style scoped>
.wait {
  display: grid;
  gap: 0.45rem;

  & .skeleton {
    height: 2.75rem;
  }
}
.problem {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  padding: 0.6rem 0.4rem 0.6rem 1rem;
  border-radius: var(--r-inner);
  background: #fbeeec;
  line-height: 1.4;

  & svg {
    flex: none;
    color: #b3261e;
  }
  & span {
    flex: 1;
  }
}

li {
  border-radius: var(--r-inner);
  transition: background-color 0.2s;

  &.on {
    background: #e3f3ea;
  }
}
.option {
  display: grid;
  grid-template-columns: 1.4rem minmax(0, 1.45fr) minmax(3rem, 1fr) 4.6rem 4.4rem;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: 3rem;
  padding: 0.35rem 0.9rem;
  border-radius: inherit;
  color: var(--ink);
  text-align: left;
  transition: background-color 0.2s;
}
@media (hover: hover) {
  li:not(.on) .option:hover {
    background: rgb(11 107 70 / 0.06);
  }
}
.icon {
  color: var(--ink-soft);

  .on & {
    color: var(--leaf);
  }
}
.name {
  font-weight: 550;
  line-height: 1.25;

  & small {
    display: block;
    color: var(--leaf);
    font-size: 0.82rem;
    font-weight: 500;
  }
}
.track {
  display: block;
  height: 8px;

  & span {
    display: block;
    height: 100%;
    border-radius: 0 4px 4px 0;
    transform-origin: 0 50%;
    transition: transform 0.5s var(--ease-out);
  }
}
b {
  font-weight: 650;
  text-align: right;
  white-space: nowrap;
}
.time {
  color: var(--ink-soft);
  font-size: 0.93rem;
  text-align: right;
  white-space: nowrap;
}
.people {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0 0.7rem 0.4rem 3.05rem;

  & span {
    flex: 1;
    color: var(--ink-soft);
    font-size: 0.95rem;
  }
  & b {
    min-width: 1.4rem;
    text-align: center;
  }
}
.more {
  margin-top: 0.25rem;
}
@media (max-width: 640px) {
  .option {
    grid-template-columns: 1.4rem 1fr auto;
    row-gap: 0.3rem;
    padding-block: 0.6rem;
  }
  .name {
    grid-area: 1 / 2;
  }
  .option b {
    grid-area: 1 / 3;
  }
  .track {
    grid-area: 2 / 2;
  }
  .time {
    grid-area: 2 / 3;
  }
}
</style>
