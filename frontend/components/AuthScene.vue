<template>
  <!-- Décor commun aux pages de compte : le globe suit l’étape, le contenu est dans le verre -->
  <section class="auth">
    <Globe
      :legs="legs"
      :pins="PINS"
      :view="view"
      :offset="narrow ? [0, -0.24] : [0.17, 0.03]"
      :spin="step === 'idle'"
    />
    <div class="auth-inner">
      <div class="auth-panel glass">
        <slot />
      </div>
    </div>
  </section>
</template>

<script setup>
// step : "idle" (le globe tourne), "leaving" (il plonge sur Bordeaux), "arrived" (tout repart)
const props = defineProps({ step: { type: String, default: "idle" } });

const BORDEAUX = [44.84, -0.58];
const PINS = [{ id: "bordeaux", name: "Bordeaux", at: BORDEAUX }];
const leg = (id, b) => ({ id, a: BORDEAUX, b, flies: true });
const LEGS = [
  leg("montreal", [45.47, -73.74]),
  leg("stockholm", [59.65, 17.93]),
  leg("athenes", [37.94, 23.94]),
  leg("dakar", [14.67, -17.07]),
  leg("tokyo", [35.55, 139.78]),
];
const legs = computed(() => (props.step === "leaving" ? [] : LEGS));

const narrow = ref(false);
const view = computed(() => {
  const far = narrow.value ? 1.7 : 1;
  if (props.step === "leaving") return { lat: 44.84, lng: -0.58, altitude: 0.5 * far };
  return { lat: 30, lng: -18, altitude: 1.75 * far };
});

let media;
const onMedia = () => (narrow.value = media.matches);
onMounted(() => {
  media = matchMedia("(max-width: 1024px)");
  onMedia();
  media.addEventListener("change", onMedia);
});
onBeforeUnmount(() => media?.removeEventListener("change", onMedia));
</script>

<!-- Non scopé : le contenu du panneau vient des pages, sous le préfixe .auth -->
<style>
.auth {
  position: relative;
  isolation: isolate;
  display: grid;
  margin-top: -73px;
  min-height: 100dvh;
  padding: calc(73px + 1.5rem) 1.5rem 1.5rem;
  overflow: hidden;
  background: radial-gradient(60% 70% at 70% 45%, #d3f3e3, transparent 75%),
    radial-gradient(40% 50% at 10% 100%, #e0f6ea, transparent 80%), #f3fbf7;
  color: var(--ink);
  font-family: var(--font-brand);
}

.auth-inner {
  position: relative;
  z-index: 10; /* au-dessus des étiquettes du globe */
  display: flex;
  align-items: center;
  width: 100%;
  max-width: 1240px;
  margin: 0 auto;
  pointer-events: none;
}

.auth-panel {
  width: min(100%, 30rem);
  padding: 2.5rem;
  pointer-events: auto;

  & h1 {
    font-size: clamp(1.9rem, 2.9vw, 2.6rem);
    font-weight: 650;
    letter-spacing: -0.042em;
    line-height: 1.08;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  & h1 + p {
    margin-top: 0.9rem;
    color: var(--ink-soft);
    font-size: 1.05rem;
    line-height: 1.55;
    text-wrap: pretty;
  }
  & :is(a, button):focus-visible {
    outline: 2px solid var(--leaf);
    outline-offset: 3px;
  }
  & .pill {
    border: 0;
    font-size: 1.02rem;
    cursor: pointer;
  }
}

@media (prefers-reduced-motion: no-preference) {
  .auth-panel {
    animation: auth-rise 0.9s var(--ease-out) backwards;
  }
  .auth-panel .rise {
    animation: auth-rise 0.7s var(--ease-out) calc(var(--i, 0) * 70ms + 0.15s) backwards;
  }
}
@keyframes auth-rise {
  from {
    opacity: 0;
    transform: translateY(22px);
  }
}

@media (max-width: 1024px) {
  .auth-inner {
    align-items: flex-end;
    justify-content: center;
  }
}
@media (max-width: 640px) {
  .auth {
    padding-inline: 0.75rem;
    padding-bottom: 0.75rem;
  }
  .auth-panel {
    padding: 1.75rem 1.5rem 1.5rem;
  }
}
</style>
