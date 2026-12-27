<template>
  <form class="create glass" @submit.prevent="create">
    <AppRouteFields ref="fields" v-model:from="from" v-model:to="to" v-model:year="year" />
    <AppUnfold :open="ready">
      <div class="more">
        <AppModePicker
          v-if="ready"
          v-model="mode"
          :from="from"
          :to="to"
          @preview="hovered = $event"
          @ready="ends = { a: $event.a, b: $event.b }"
        />
        <div class="actions">
          <AppSwitch v-model="roundTrip">Aller-retour</AppSwitch>
          <button type="submit" class="pill pill-main" :disabled="sending">
            {{ sending ? "Création" : mode ? "Créer la mobilité" : "Créer sans transport" }}
            <ArrowRight :size="18" aria-hidden="true" />
          </button>
        </div>
      </div>
    </AppUnfold>
  </form>
</template>

<script setup>
import { ArrowRight } from "lucide-vue-next";
import { api, messageOf } from "~/utils/api";

const emit = defineEmits(["preview", "created"]);
const { notify } = useNotification();

const from = ref("");
const to = ref("");
const year = ref(new Date().getFullYear());
const mode = ref(null);
const roundTrip = ref(true);
const hovered = ref(null);
const ends = ref(null);
const sending = ref(false);
const ready = computed(() => !!from.value && !!to.value);

watch([from, to], () => {
  ends.value = null;
  mode.value = null;
});
// Le globe trace le trajet pendant qu’on choisit
watch([ends, mode, hovered], () => {
  emit("preview", ends.value && { ...ends.value, from: from.value, to: to.value, mode: hovered.value ?? mode.value });
});

async function create() {
  if (!ready.value || sending.value) return;
  sending.value = true;
  try {
    emit("created", await api.createMobility({
      from: from.value,
      to: to.value,
      year: year.value,
      roundTrip: roundTrip.value,
      ...(mode.value && { mode: mode.value }),
    }));
  } catch (err) {
    notify("error", messageOf(err));
  }
  sending.value = false;
}

const fields = ref(null);
defineExpose({
  fill(start, end) {
    from.value = start;
    to.value = end;
  },
  focus: () => fields.value.focus(),
});
</script>

<style scoped>
.create {
  position: relative;
  padding: 0.7rem;

  & :deep(.field:not(:focus-within)) {
    background: rgb(224 241 232 / 0.75);
  }
}
.more {
  padding-top: 0.8rem;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem 1rem;
  padding: 0.8rem 0.3rem 0.3rem 0.9rem;
}
</style>
