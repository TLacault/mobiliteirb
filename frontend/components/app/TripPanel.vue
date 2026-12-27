<template>
  <section class="trip slab" :class="{ aside: !trip.counted }">
    <header>
      <h2>
        <AppInlineText v-if="canEdit" :value="trip.name" label="Nom du trajet" @save="rename" />
        <template v-else>{{ trip.name }}</template>
      </h2>
      <p class="num total">
        <b>{{ formatKg(trip.totals.carbon) }}</b>
        <span class="soft">{{ formatTime(trip.totals.time) }}</span>
      </p>
      <AppMenu v-if="canEdit" :title="`Actions pour ${trip.name}`">
        <button type="button" @click="copy(false)"><Copy :size="18" aria-hidden="true" />Dupliquer le trajet</button>
        <button type="button" @click="copy(true)"><Undo2 :size="18" aria-hidden="true" />Ajouter le retour</button>
        <AppConfirmButton label="Supprimer le trajet" @confirm="save(() => api.removeTrip(trip.id))" />
      </AppMenu>
    </header>

    <TransitionGroup v-if="trip.steps.length" tag="ol" name="step">
      <li v-for="(step, i) in trip.steps" :key="step.id" :class="{ joined: joined(i) }">
        <p v-if="!joined(i)" class="stop">{{ step.from }}</p>
        <div class="leg" :style="{ '--tone': modeInfo(step.mode).color }">
          <button
            type="button"
            class="step"
            :aria-expanded="editing === step.id"
            :disabled="!canEdit"
            @click="toggle(step.id)"
            @mouseenter="emit('point', step.id)"
            @mouseleave="emit('point', null)"
            @focus="emit('point', step.id)"
            @blur="emit('point', null)"
          >
            <component :is="modeInfo(step.mode).icon" :size="20" aria-hidden="true" />
            <span class="what">
              {{ modeInfo(step.mode).label }}
              <small v-if="step.error" class="error">{{ step.error }}</small>
              <small v-else class="num">
                {{ formatKm(step.distance) }}, {{ formatTime(step.time) }}<template v-if="step.manual">, saisi à la main</template>
              </small>
            </span>
            <b class="num">{{ step.carbon == null ? "à revoir" : formatKg(step.carbon) }}</b>
            <ChevronDown v-if="canEdit" class="chevron" :size="18" aria-hidden="true" />
          </button>
          <p v-if="step.notes && editing !== step.id" class="notes soft">{{ step.notes }}</p>
          <AppUnfold v-if="canEdit" class="drawer" :open="editing === step.id">
            <div class="edit">
              <AppStepEditor
                :step="step"
                @change="(patch) => save(() => api.updateStep(step.id, patch))"
                @preview="emit('preview', $event)"
              >
                <div class="tools">
                  <button type="button" class="round-btn" aria-label="Monter l’étape" :disabled="i === 0" @click="move(i, -1)">
                    <ArrowUp :size="18" aria-hidden="true" />
                  </button>
                  <button type="button" class="round-btn" aria-label="Descendre l’étape" :disabled="i === trip.steps.length - 1" @click="move(i, 1)">
                    <ArrowDown :size="18" aria-hidden="true" />
                  </button>
                  <AppConfirmButton class="quiet-btn" label="Supprimer l’étape" @confirm="drop(step.id)" />
                </div>
              </AppStepEditor>
            </div>
          </AppUnfold>
        </div>
        <p class="stop">{{ step.to }}</p>
        <button v-if="canEdit && gapAfter(i)" type="button" class="quiet-btn gap" @click="link(i)">
          <Spline :size="18" aria-hidden="true" />Relier {{ city(step.to) }} à {{ city(trip.steps[i + 1].from) }}
        </button>
      </li>
    </TransitionGroup>
    <p v-else class="empty soft">
      {{ canEdit ? "Ajoutez la première étape : un train, un vol, un bus jusqu’à la gare. Chacune a son propre bilan." : "Ce trajet n’a pas encore d’étape." }}
    </p>

    <div v-if="canEdit" class="bottom">
      <AppUnfold :open="!!draft">
        <AppStepEditor
          v-if="draft"
          ref="adder"
          :start="draft"
          :busy="busy"
          @add="add"
          @close="close"
          @preview="emit('preview', $event)"
        />
      </AppUnfold>
      <div v-if="!draft" class="row">
        <button type="button" class="quiet-btn" @click="openDraft()"><Plus :size="18" aria-hidden="true" />Ajouter une étape</button>
        <AppSwitch :model-value="trip.counted" @update:model-value="(counted) => save(() => api.updateTrip(trip.id, { counted }))">
          Compté dans le total
        </AppSwitch>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ArrowDown, ArrowUp, ChevronDown, Copy, Plus, Spline, Undo2 } from "lucide-vue-next";
import { api } from "~/utils/api";
import { city, formatKg, formatKm, formatTime } from "~/utils/format";
import { modeInfo } from "~/utils/modes";

const props = defineProps({
  trip: { type: Object, required: true },
  fallback: { type: Object, required: true }, // départ et arrivée de la mobilité, pour la première étape
  canEdit: Boolean,
});
// point : étape survolée. preview : transport survolé dans l’éditeur.
const emit = defineEmits(["point", "preview"]);
const { mobility, save } = useMobility();

const editing = ref(null);
function toggle(id) {
  editing.value = editing.value === id ? null : id;
  emit("preview", null);
}

/* ---------- Trajet ---------- */
async function rename(name, undo) {
  if (!(await save(() => api.updateTrip(props.trip.id, { name })))) undo();
}
const copy = (reverse) => save(() => api.addTrip(mobility.value.id, { copyOf: props.trip.id, reverse }));

/* ---------- Étapes ---------- */
const joined = (i) => i > 0 && props.trip.steps[i - 1].to === props.trip.steps[i].from;
const gapAfter = (i) => i < props.trip.steps.length - 1 && !joined(i + 1);

function move(i, by) {
  const order = props.trip.steps.map((step) => step.id);
  [order[i], order[i + by]] = [order[i + by], order[i]];
  save(() => api.updateTrip(props.trip.id, { order }));
}
async function drop(id) {
  editing.value = null;
  await save(() => api.removeStep(id));
}

/* ---------- Nouvelle étape ---------- */
const draft = ref(null); // { from, to, after } : `after` = position où l’insérer
const adder = ref(null);
const busy = ref(false);
async function openDraft(start) {
  const last = props.trip.steps.at(-1);
  editing.value = null;
  draft.value = start ?? (last ? { from: last.to } : { from: props.fallback.from, to: props.fallback.to });
  await nextTick();
  if (!start && last) adder.value?.focus();
}
function close() {
  draft.value = null;
  emit("preview", null);
}
const link = (i) => openDraft({ from: props.trip.steps[i].to, to: props.trip.steps[i + 1].from, after: i });

async function add(body, hand) {
  busy.value = true;
  const { after } = draft.value;
  const find = (fresh) => fresh.trips.find((trip) => trip.id === props.trip.id).steps;
  const fresh = await save(async () => {
    let result = await api.addStep(props.trip.id, body);
    const id = find(result).at(-1).id;
    if (hand) result = await api.updateStep(id, hand);
    if (after === undefined) return result;
    const order = find(result).map((step) => step.id).filter((other) => other !== id);
    order.splice(after + 1, 0, id);
    return api.updateTrip(props.trip.id, { order });
  });
  busy.value = false;
  if (!fresh) return;
  close();
}
</script>

<style scoped>
.trip {
  padding: 1.35rem 1.4rem 0.9rem;
  transition: background-color 0.3s;

  &.aside {
    background: #fafdfb;

    & ol,
    & .total {
      opacity: 0.6;
    }
  }
}
header {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  margin-bottom: 1rem;
}
h2 {
  flex: 1;
  min-width: 0;
}
.total {
  display: flex;
  align-items: baseline;
  gap: 0.7rem;
  white-space: nowrap;

  & b {
    font-size: 1.15rem;
    font-weight: 650;
    letter-spacing: -0.02em;
  }
}
header .menu-root {
  margin-right: -0.7rem;
}

/* ---------- Frise ---------- */
ol {
  position: relative;
  transition: opacity 0.3s;
}
.stop {
  position: relative;
  padding-left: 2rem;
  font-weight: 600;
  line-height: 1.4;
  overflow-wrap: anywhere;

  &::before {
    content: "";
    position: absolute;
    left: 0.3rem;
    top: 0.33em;
    width: 0.8rem;
    height: 0.8rem;
    border-radius: 50%;
    background: #fff;
    box-shadow: inset 0 0 0 3px var(--ink);
  }
}
li:not(:first-child, .joined) {
  margin-top: 0.75rem;
}
.leg {
  position: relative;
  padding: 0.3rem 0 0.3rem 1.35rem;

  &::before {
    content: "";
    position: absolute;
    left: calc(0.7rem - 2px);
    top: -0.2rem;
    bottom: -0.2rem;
    width: 4px;
    border-radius: 4px;
    background: var(--tone);
    transition: background-color 0.3s;
  }
}
.step {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  width: 100%;
  min-height: 3.25rem;
  padding: 0.4rem 0.65rem;
  border-radius: var(--r-inner);
  color: var(--ink);
  text-align: left;
  transition: background-color 0.2s;

  & > svg:first-child {
    flex: none;
    color: var(--leaf);
  }
  & b {
    font-weight: 650;
    white-space: nowrap;
  }
  &[aria-expanded="true"] .chevron {
    transform: rotate(180deg);
  }
}
@media (hover: hover) {
  .step:hover:not(:disabled) {
    background: #edf7f1;
  }
}
.what {
  flex: 1;
  min-width: 0;
  font-weight: 550;
  line-height: 1.35;

  & small {
    display: block;
    color: var(--ink-soft);
    font-size: 0.89rem;
    font-weight: 450;
  }
  & .error {
    color: #b3261e;
  }
}
.chevron {
  flex: none;
  color: var(--ink-soft);
  transition: transform 0.35s var(--ease-out);
}
.notes {
  padding: 0 0.65rem 0.4rem 2.7rem;
  font-size: 0.93rem;
  white-space: pre-line;
  overflow-wrap: anywhere;
}
.edit {
  padding: 0.4rem 0 0.6rem 0.65rem;
}
.tools {
  display: flex;
  align-items: center;

  & > :last-child {
    margin-left: auto;
  }
}
.gap {
  margin: 0.2rem 0 0 1rem;
}
.empty {
  max-width: 46ch;
  padding-bottom: 0.6rem;
}

.bottom {
  margin-top: 0.7rem;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0 1rem;

  & .quiet-btn {
    margin-left: -0.6rem;
  }
}

/* Les étapes glissent à leur nouvelle place */
.step-move,
.step-enter-active {
  transition: transform 0.45s var(--ease-out), opacity 0.3s;
}
.step-leave-active {
  position: absolute;
  width: 100%;
  transition: opacity 0.18s;
}
.step-enter-from,
.step-leave-to {
  opacity: 0;
}
.step-enter-from {
  transform: translateY(-10px);
}
@media (max-width: 640px) {
  .trip {
    padding-inline: 1rem;
  }
  .total .soft {
    display: none;
  }
  .drawer {
    margin-left: -1.35rem;
  }
  .edit {
    padding-left: 0;
  }
  .edit :deep(.editor) {
    position: relative;
    background: #fff;
  }
}
</style>
