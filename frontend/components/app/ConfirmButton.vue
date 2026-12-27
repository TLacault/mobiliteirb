<template>
  <!-- Deux clics pour supprimer ; sans second clic, le bouton redevient normal -->
  <button type="button" class="danger" @click="click" @blur="armed = false">
    <Trash2 :size="18" aria-hidden="true" />
    <span aria-live="polite">{{ armed ? sure : label }}</span>
  </button>
</template>

<script setup>
import { Trash2 } from "lucide-vue-next";

defineProps({ label: { type: String, default: "Supprimer" }, sure: { type: String, default: "Confirmer la suppression" } });
const emit = defineEmits(["confirm"]);

const armed = ref(false);
let timer;
function click(event) {
  clearTimeout(timer);
  if (armed.value) {
    armed.value = false;
    return emit("confirm");
  }
  event.preventDefault(); // le menu qui nous contient reste ouvert
  armed.value = true;
  timer = setTimeout(() => (armed.value = false), 4000);
}
onBeforeUnmount(() => clearTimeout(timer));
</script>
