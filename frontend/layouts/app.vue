<template>
  <!-- Le globe reste monté d’une page à l’autre : il change de scène, il ne se recharge pas -->
  <div class="app">
    <div class="stage" :class="{ close: free && view.altitude < 1.2 }" :style="free && { '--edge': `${free.edge}px` }">
      <Globe
        v-if="free"
        :legs="scene.legs"
        :pins="scene.pins"
        :view="view"
        :offset="offset"
        :spin="scene.spin && !grabbed"
        :pickable="!!scene.onPick"
        @grab="grabbed = true"
        @pick="scene.onPick?.($event)"
      />
    </div>
    <main ref="column" class="column">
      <slot />
    </main>
  </div>
</template>

<script setup>
const scene = useScene();
const column = ref(null);
const grabbed = ref(false);

// Place laissée au globe : à droite de la colonne, ou au-dessus sur téléphone
const free = ref(null);
const measure = () => {
  if (!column.value) return;
  const { innerWidth: w } = window;
  const right = column.value.getBoundingClientRect().right - parseFloat(getComputedStyle(column.value).paddingRight);
  const side = matchMedia("(min-width: 1025px)").matches;
  const h = innerHeight * (side ? 1 : 0.46);
  const zoom = Math.max(1, h / (side ? w - right : w));
  free.value = side
    ? { edge: right, x: right / w / 2, y: 0.03, zoom }
    : { x: 0, y: 0.06, zoom };
  globeSize.value = { px: h / 2 / Math.tan((25 * Math.PI) / 180), zoom };
};
const offset = computed(() => [free.value.x, free.value.y]);
const view = computed(() => {
  const { altitude, ...center } = viewOf(scene.value.points);
  return { ...center, altitude: (1 + altitude) * free.value.zoom - 1 };
});

// Pas avant la fin du démarrage : un composant .client monté pendant l’hydratation casse la page en production
onMounted(() =>
  onNuxtReady(() => {
    measure();
    addEventListener("resize", measure);
  }),
);
onBeforeUnmount(() => removeEventListener("resize", measure));
</script>

<style scoped>
.app {
  position: relative;
  isolation: isolate;
  margin-top: -73px;
  min-height: 100dvh;
  background: radial-gradient(60vw 90vh at 78% 45vh, #d3f3e3, transparent 75%) fixed, #f3fbf7;
  color: var(--ink);
  font-family: var(--font-brand);
}

.stage {
  position: sticky;
  top: 0;
  z-index: 0;
  isolation: isolate;
  height: 100dvh;
  margin-bottom: -100dvh;
  overflow: hidden;
}

/* Vu de près, le globe déborde sur la colonne : il s’efface avant le texte */
@property --veil {
  syntax: "<number>";
  inherits: false;
  initial-value: 1;
}
@media (min-width: 1025px) {
  .stage {
    mask: linear-gradient(90deg, rgb(0 0 0 / var(--veil)) calc(var(--edge, 0px) - 1rem), rgb(0 0 0 / calc(0.12 + var(--veil))) calc(var(--edge, 0px) + 4rem), rgb(0 0 0 / calc(0.7 + var(--veil))) calc(var(--edge, 0px) + 11rem), #000 calc(var(--edge, 0px) + 17rem));
    transition: --veil 1.2s ease;
  }
  .close {
    --veil: 0;
  }
}

.column {
  position: relative;
  z-index: 1;
  /* Un padding en % se mesure sur la page, pas sur la colonne : on repart donc de --wide */
  --wide: min(100% - 3rem, 1240px);
  width: var(--wide);
  margin: 0 auto;
  padding: calc(73px + 2.75rem) calc(var(--wide) - clamp(30rem, 37vw, 42rem)) 6rem 0;
  pointer-events: none;

  & > :deep(*) {
    pointer-events: auto;
  }
}

@media (max-width: 1024px) {
  .stage {
    height: 46dvh;
    margin-bottom: -1.75rem;
  }
  .column {
    width: 100%;
    min-height: 60dvh;
    padding: 1.75rem 1.5rem 4rem;
    border-radius: var(--r-panel) var(--r-panel) 0 0;
    background: #f3fbf7;
    box-shadow: 0 -18px 40px -24px rgb(var(--shadow) / 0.45);
    pointer-events: auto;
  }
}
@media (max-width: 640px) {
  .column {
    padding-inline: 1rem;
  }
}
</style>
