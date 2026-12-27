import gsap from "gsap";

// Renvoie un nombre réactif qui glisse vers la valeur de `source` à chaque changement.
export function useCountTo(source, duration = 0.9) {
  const shown = ref(toValue(source));
  let tween;
  watch(source, (value) => {
    tween?.kill();
    if (!matchMedia(MOTION_OK).matches) return (shown.value = value);
    const state = { n: shown.value };
    tween = gsap.to(state, {
      n: value,
      duration,
      ease: "power3.out",
      onUpdate: () => (shown.value = state.n),
    });
  });
  onBeforeUnmount(() => tween?.kill());
  return shown;
}
