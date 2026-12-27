<template>
  <!-- La hauteur glisse quand on ouvre, quand on ferme, et quand le contenu change de taille -->
  <div v-if="open || mounted" ref="box">
    <div ref="inner" class="inner"><slot /></div>
  </div>
</template>

<script setup>
import gsap from "gsap";

const props = defineProps({ open: { type: Boolean, default: true } });
const mounted = ref(props.open);
const box = ref(null);
const inner = ref(null);
let last = 0;
let tween;
let sizes;

function glide() {
  if (!box.value) return;
  const to = props.open ? inner.value.offsetHeight : 0;
  if (to === last && props.open) return;
  tween?.kill();
  const done = () => {
    tween = null;
    if (props.open) box.value && Object.assign(box.value.style, { height: "", overflow: "" });
    else mounted.value = false;
  };
  if (!matchMedia(MOTION_OK).matches) {
    last = to;
    return done();
  }
  box.value.style.overflow = "clip";
  const state = { h: last };
  box.value.style.height = `${last}px`;
  tween = gsap.to(state, {
    h: to,
    duration: props.open ? 0.42 : 0.28,
    ease: "power3.out",
    onUpdate: () => {
      last = state.h;
      if (box.value) box.value.style.height = `${last}px`;
    },
    onComplete: () => {
      last = to;
      done();
    },
  });
}

function follow() {
  sizes?.disconnect();
  if (!inner.value) return;
  sizes = new ResizeObserver(glide);
  sizes.observe(inner.value);
}

onMounted(() => {
  last = inner.value?.offsetHeight ?? 0; // déjà ouvert au chargement : pas d’animation
  follow();
});
watch(
  () => props.open,
  (open) => {
    if (!open) return glide();
    if (mounted.value) return glide(); // rouvert pendant la fermeture
    mounted.value = true;
    last = 0;
    follow();
  },
  { flush: "post" },
);
onBeforeUnmount(() => {
  sizes?.disconnect();
  tween?.kill();
});
</script>

<style scoped>
/* Garde les marges du contenu à l’intérieur de la hauteur mesurée */
.inner {
  display: flow-root;
}
</style>
