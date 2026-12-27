<template>
  <form class="editor" @submit.prevent="add">
    <AppRouteFields ref="fields" v-model:from="from" v-model:to="to" />

    <AppUnfold :open="!manual">
      <AppModePicker
        v-if="!manual && from && to"
        v-model="mode"
        :from="from"
        :to="to"
        @ready="ends = { a: $event.a, b: $event.b }"
        @preview="preview"
      />
      <p v-else-if="!manual" class="hint soft">Donnez un départ et une arrivée pour comparer les transports.</p>
    </AppUnfold>

    <AppUnfold :open="manual">
      <div class="hand">
        <div class="field">
          <label :for="`${id}-m`">Transport</label>
          <select :id="`${id}-m`" v-model="mode">
            <option v-if="!mode" :value="null" disabled>À choisir</option>
            <option v-if="mode && !known" :value="mode">
              <component :is="modeInfo(mode).icon" :size="18" aria-hidden="true" />{{ modeInfo(mode).label }}
            </option>
            <option v-for="m in ALL_MODES" :key="m.id" :value="m.id">
              <component :is="m.icon" :size="18" aria-hidden="true" />{{ m.label }}
            </option>
          </select>
        </div>
        <div class="field">
          <label :for="`${id}-d`">Kilomètres</label>
          <input :id="`${id}-d`" v-model.number="distance" type="number" inputmode="decimal" min="0.1" max="40000" step="any" @change="saveHand" />
        </div>
        <div class="field">
          <label :for="`${id}-t`">Minutes</label>
          <input :id="`${id}-t`" v-model.number="time" type="number" inputmode="numeric" min="0" max="20000" step="1" @change="saveHand" />
        </div>
      </div>
    </AppUnfold>

    <AppSwitch v-model="manual">Saisir la distance et la durée à la main</AppSwitch>

    <template v-if="step">
      <div class="field">
        <label :for="`${id}-n`">Notes</label>
        <textarea :id="`${id}-n`" v-model="notes" maxlength="500" rows="2" placeholder="Numéro de vol, correspondance, prix" @change="change({ notes })" />
      </div>
      <slot />
    </template>
    <div v-else class="actions">
      <button type="button" class="quiet-btn" @click="emit('close')">Annuler</button>
      <button type="submit" class="pill pill-main" :disabled="!complete || busy">{{ busy ? "Ajout" : "Ajouter l’étape" }}</button>
    </div>
  </form>
</template>

<script setup>
import { ALL_MODES, modeInfo } from "~/utils/modes";

// Avec `step` : chaque changement part tout de suite. Sans : on remplit, puis on ajoute.
const props = defineProps({
  step: { type: Object, default: null },
  start: { type: Object, default: () => ({}) }, // { from, to } proposés pour une nouvelle étape
  busy: Boolean,
});
const emit = defineEmits(["change", "add", "close", "preview"]);

const id = useId();
const from = ref("");
const to = ref("");
const mode = ref(null);
const manual = ref(false);
const distance = ref(null);
const time = ref(null);
const notes = ref("");
const known = computed(() => ALL_MODES.some((m) => m.id === mode.value));

// Le transport survolé se dessine sur le globe
let ends = null;
const preview = (hovered) => emit("preview", hovered && ends && { ...ends, from: from.value, to: to.value, mode: hovered });

// Les champs suivent l’étape ; `syncing` évite de renvoyer au serveur ce qu’il vient de nous donner
let syncing = false;
watch(
  () => props.step ?? props.start,
  (s) => {
    syncing = true;
    from.value = s.from ?? "";
    to.value = s.to ?? "";
    mode.value = s.mode ?? null;
    manual.value = !!s.manual;
    distance.value = s.distance == null ? null : Math.round(s.distance * 10) / 10;
    time.value = s.time == null ? null : Math.round(s.time);
    notes.value = s.notes ?? "";
    nextTick(() => (syncing = false));
  },
  { immediate: true },
);

const change = (patch) => props.step && !syncing && emit("change", patch);
watch([from, to, mode], ([f, t, m], [f0, t0, m0]) => {
  const patch = {};
  if (f !== f0) patch.from = f;
  if (t !== t0) patch.to = t;
  if (m !== m0) patch.mode = m;
  if (manual.value && distance.value) Object.assign(patch, { distance: distance.value, time: time.value || 0 });
  change(patch);
});
watch(manual, (on) => {
  if (!on && props.step?.manual) change({ manual: false });
});
function saveHand() {
  if (manual.value && distance.value > 0) change({ distance: distance.value, time: time.value || 0 });
}

const complete = computed(() => from.value && to.value && mode.value && (!manual.value || distance.value > 0));
function add() {
  if (props.step || !complete.value || props.busy) return;
  const body = { from: from.value, to: to.value, mode: mode.value };
  emit("add", body, manual.value ? { distance: distance.value, time: time.value || 0 } : null);
}

const fields = ref(null);
defineExpose({ focus: () => fields.value.focus() });
</script>

<style scoped>
.editor {
  display: grid;
  gap: 0.6rem;
}
.hint {
  padding: 0.6rem 0.4rem;
}
.hand {
  display: grid;
  grid-template-columns: 1.5fr 1fr 1fr;
  gap: 0.4rem;
}
.actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;
}
@media (max-width: 640px) {
  .hand {
    grid-template-columns: 1fr 1fr;

    & .field:first-child {
      grid-column: 1 / -1;
    }
  }
}
</style>
