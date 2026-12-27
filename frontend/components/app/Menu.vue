<template>
  <div ref="root" class="menu-root" @focusout="onLeave">
    <button
      ref="trigger"
      type="button"
      :class="label ? 'pill pill-soft' : 'round-btn'"
      :aria-label="label ? undefined : title"
      :aria-expanded="open"
      @click="open = !open"
    >
      <component :is="icon" :size="19" aria-hidden="true" /><template v-if="label">{{ label }}</template>
    </button>
    <Transition name="pop">
      <div v-if="open" class="menu-list" :class="{ wide }" @click="onPick">
        <slot />
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { Ellipsis } from "lucide-vue-next";

const props = defineProps({
  title: { type: String, default: "Plus d’actions" },
  label: { type: String, default: "" },
  icon: { type: [Object, Function], default: () => Ellipsis },
  wide: Boolean, // panneau de réglages : un clic ne le ferme pas
});

const open = ref(false);
const root = ref(null);
const trigger = ref(null);

function onEscape(event) {
  if (event.key !== "Escape" || !open.value) return;
  event.stopPropagation();
  open.value = false;
  trigger.value.focus();
}
const onPick = (event) => {
  if (!props.wide && event.target.closest("button, a") && !event.defaultPrevented) open.value = false;
};
const onLeave = (event) => {
  if (event.relatedTarget && !root.value.contains(event.relatedTarget)) open.value = false;
};
const onOutside = (event) => {
  if (!root.value?.contains(event.target)) open.value = false;
};
onMounted(() => {
  document.addEventListener("pointerdown", onOutside);
  document.addEventListener("keydown", onEscape);
});
onBeforeUnmount(() => {
  document.removeEventListener("pointerdown", onOutside);
  document.removeEventListener("keydown", onEscape);
});
</script>

<!-- Non scopé : les entrées viennent du parent -->
<style>
.menu-root {
  position: relative;

  /* Panneau large : aligné sur toute la barre d’outils, sinon il sort de l’écran d’un téléphone */
  &:has(> .wide) {
    position: static;
  }
}
.menu-list {
  position: absolute;
  top: calc(100% + 0.4rem);
  right: 0;
  z-index: 30;
  display: grid;
  min-width: 15rem;
  padding: 0.45rem;
  border-radius: 22px;
  background: #fff;
  box-shadow: 0 1px 2px rgb(var(--shadow) / 0.08), 0 26px 60px -18px rgb(var(--shadow) / 0.5);
  transform-origin: 90% 0;

  &.wide {
    width: min(22rem, calc(100vw - 2.5rem));
    padding: 1.2rem;
  }
  &:not(.wide) :is(button, a) {
    display: flex;
    align-items: center;
    gap: 0.7rem;
    min-height: 2.75rem;
    padding: 0 0.85rem;
    border-radius: var(--r-inner);
    color: var(--ink);
    font-size: 0.97rem;
    font-weight: 500;
    text-align: left;
    text-decoration: none;
    white-space: nowrap;
    transition: background-color 0.15s;

    & svg {
      color: var(--ink-soft);
    }
    &:is(:hover, :focus-visible) {
      background: #e9f5ee;
    }
    &.danger,
    &.danger svg {
      color: #b3261e;
    }
    &.danger:is(:hover, :focus-visible) {
      background: #fbeeec;
    }
  }
}
</style>
