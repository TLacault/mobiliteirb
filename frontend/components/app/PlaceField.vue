<template>
  <div ref="root" class="field">
    <label :for="id">{{ label }}</label>
    <input
      :id="id"
      ref="input"
      v-model="text"
      type="text"
      role="combobox"
      autocomplete="off"
      spellcheck="false"
      enterkeyhint="next"
      maxlength="120"
      :placeholder="placeholder"
      :aria-expanded="open"
      :aria-controls="`${id}-list`"
      aria-autocomplete="list"
      :aria-activedescendant="open && active >= 0 ? `${id}-${active}` : undefined"
      @input="onInput"
      @focus="$event.target.select()"
      @blur="leave"
      @keydown.down.prevent="move(1)"
      @keydown.up.prevent="move(-1)"
      @keydown.enter="onEnter"
      @keydown.esc="onEscape"
    />
    <Transition name="pop">
      <ul v-if="open" :id="`${id}-list`" class="list" role="listbox" :aria-label="label">
        <li
          v-for="(place, i) in places"
          :id="`${id}-${i}`"
          :key="place.label"
          role="option"
          :aria-selected="i === active"
          :class="{ on: i === active }"
          @pointerdown.prevent
          @pointermove="active = i"
          @click="choose(place)"
        >
          <MapPin :size="18" aria-hidden="true" />
          <span><b>{{ place.name }}</b><small>{{ place.detail }}</small></span>
        </li>
      </ul>
    </Transition>
  </div>
</template>

<script setup>
import { MapPin } from "lucide-vue-next";
import { api } from "~/utils/api";

const model = defineModel({ type: String, default: "" });
defineProps({ label: { type: String, required: true }, placeholder: { type: String, default: "Ville ou adresse" } });

const id = useId();
const input = ref(null);
const text = ref(model.value);
const places = ref([]);
const open = ref(false);
const active = ref(-1);
watch(model, (value) => (text.value = value));

let timer;
let asked = 0;
function onInput() {
  clearTimeout(timer);
  const q = text.value.trim();
  const turn = ++asked;
  if (q.length < 2) return (open.value = false);
  timer = setTimeout(async () => {
    const found = await api.places(q).catch(() => []);
    if (turn !== asked) return; // une réponse en retard n’écrase pas la dernière
    places.value = found;
    active.value = found.length ? 0 : -1;
    open.value = found.length > 0;
  }, 220);
}

function close() {
  clearTimeout(timer);
  asked++;
  open.value = false;
}
function choose(place) {
  close();
  text.value = place.label;
  model.value = place.label;
}
function move(by) {
  if (!open.value) return onInput();
  active.value = (active.value + by + places.value.length) % places.value.length;
}
function onEnter(event) {
  if (!open.value || active.value < 0) return leave();
  event.preventDefault();
  choose(places.value[active.value]);
}
function onEscape(event) {
  if (open.value) event.stopPropagation();
  close();
  text.value = model.value;
}
// Un texte libre est accepté : le serveur dira s’il ne trouve pas le lieu
function leave() {
  close();
  const value = text.value.trim();
  if (value) model.value = value;
  else text.value = model.value;
}
onBeforeUnmount(close);

defineExpose({ focus: () => input.value.focus() });
</script>

<style scoped>
.list {
  position: absolute;
  top: calc(100% + 0.5rem);
  left: 0;
  z-index: 20;
  width: max(100%, 19rem);
  max-width: calc(100vw - 3rem);
  max-height: 20rem;
  padding: 0.45rem;
  overflow-y: auto;
  border-radius: 22px;
  background: #fff;
  box-shadow: 0 1px 2px rgb(var(--shadow) / 0.08), 0 26px 60px -18px rgb(var(--shadow) / 0.5);
  scrollbar-width: thin;
  transform-origin: 20% 0;
}
li {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-height: 2.9rem;
  padding: 0.4rem 0.75rem;
  border-radius: var(--r-inner);
  cursor: pointer;

  &.on {
    background: #e6f4ec;
  }
  & svg {
    flex: none;
    color: var(--leaf);
  }
  & span {
    min-width: 0;
    line-height: 1.3;
  }
  & b {
    display: block;
    font-weight: 600;
    overflow-wrap: anywhere;
  }
  & small {
    color: var(--ink-soft);
    font-size: 0.85rem;
  }
}
</style>
