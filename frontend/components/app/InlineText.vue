<template>
  <textarea
    v-model="text"
    class="inline"
    rows="1"
    :aria-label="label"
    maxlength="80"
    spellcheck="false"
    enterkeyhint="done"
    @blur="commit"
    @keydown.enter.prevent="$event.target.blur()"
    @keydown.esc="undo"
  />
</template>

<script setup>
// Un titre qui se modifie sur place : Entrée enregistre, Échap annule
const props = defineProps({ value: { type: String, required: true }, label: { type: String, required: true } });
const emit = defineEmits(["save"]);

const text = ref(props.value);
watch(() => props.value, (value) => (text.value = value));

function commit() {
  const next = text.value.replace(/\s+/g, " ").trim();
  if (next && next !== props.value) emit("save", next, () => (text.value = props.value));
  else text.value = props.value;
}
function undo(event) {
  text.value = props.value;
  nextTick(() => event.target.blur());
}
</script>

<style scoped>
.inline {
  field-sizing: content;
  display: block;
  max-width: calc(100% + 0.8em);
  min-width: 4ch;
  margin: -0.15em -0.4em;
  padding: 0.15em 0.4em;
  border: 0;
  border-radius: 0.45em;
  outline: 0;
  background: none;
  color: inherit;
  font: inherit;
  letter-spacing: inherit;
  line-height: inherit;
  overflow-wrap: anywhere;
  resize: none;
  overflow: hidden;
  transition: background-color 0.2s, box-shadow 0.2s;

  &:focus {
    background: #fff;
    box-shadow: 0 0 0 2px var(--leaf);
  }
}
@media (hover: hover) {
  .inline:hover:not(:focus) {
    background: rgb(11 107 70 / 0.08);
  }
}
</style>
