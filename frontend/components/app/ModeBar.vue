<template>
  <!-- Longueur : poids face au plus lourd de la liste. Segments : avion, route, rail. -->
  <div class="bar" role="img" :aria-label="summary">
    <span class="fill" :style="{ width: `${Math.max(1.5, share * 100)}%` }">
      <span
        v-for="part in parts"
        :key="part.id"
        :style="{ flexGrow: part.carbon, background: part.color }"
        :title="`${part.label} : ${formatKg(part.carbon)}`"
      />
    </span>
  </div>
</template>

<script setup>
import { formatKg } from "~/utils/format";
import { FAMILIES, modeInfo } from "~/utils/modes";

const props = defineProps({ byMode: { type: Array, required: true }, share: { type: Number, default: 1 } });

const parts = computed(() =>
  FAMILIES.map((family) => ({
    ...family,
    carbon: props.byMode.filter((m) => modeInfo(m.mode).family === family.id).reduce((sum, m) => sum + (m.carbon ?? 0), 0),
  })).filter((family) => family.carbon > 0),
);
const summary = computed(() => parts.value.map((p) => `${p.label} ${formatKg(p.carbon)}`).join(", ") || "Aucune émission");
</script>

<style scoped>
.bar {
  height: 10px;
}
.fill {
  display: flex;
  gap: 2px;
  height: 100%;
  overflow: hidden;
  border-radius: 0 5px 5px 0;
  transition: width 0.6s var(--ease-out);

  & > span {
    flex: 0 0 3px;
    transition: flex-grow 0.6s var(--ease-out);
  }
}
</style>
