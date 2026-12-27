<template>
  <label class="switch">
    <input v-model="on" type="checkbox" role="switch" />
    <span class="rail" aria-hidden="true" />
    <span class="words"><slot /></span>
  </label>
</template>

<script setup>
const on = defineModel({ type: Boolean });
</script>

<style scoped>
.switch {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  min-height: 2.75rem;
  cursor: pointer;
}
input {
  position: absolute;
  inset: 0;
  opacity: 0;
  cursor: pointer;
}
.rail {
  position: relative;
  flex: none;
  width: 2.7rem;
  height: 1.6rem;
  border-radius: 999px;
  background: #a9c5b7;
  transition: background-color 0.25s;

  &::after {
    content: "";
    position: absolute;
    top: 3px;
    left: 3px;
    width: calc(1.6rem - 6px);
    aspect-ratio: 1;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 3px rgb(var(--shadow) / 0.35);
    transition: transform 0.3s var(--ease-out);
  }
}
input:checked + .rail {
  background: var(--leaf);

  &::after {
    transform: translateX(1.1rem);
  }
}
input:focus-visible + .rail {
  outline: 2px solid var(--leaf);
  outline-offset: 2px;
}
.words {
  font-size: 0.95rem;
  font-weight: 500;
  line-height: 1.35;
}
</style>
