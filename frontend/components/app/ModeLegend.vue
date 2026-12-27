<template>
  <ul class="legend">
    <li v-for="family in FAMILIES" :key="family.id"><span :style="{ background: family.color }" />{{ family.label }}</li>
  </ul>
</template>

<script setup>
import { FAMILIES } from "~/utils/modes";
</script>

<style scoped>
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1.1rem;
  color: var(--ink-soft);
  font-size: 0.86rem;
}
li {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}
span {
  width: 0.75rem;
  height: 0.75rem;
  border-radius: 3px;
}
</style>
