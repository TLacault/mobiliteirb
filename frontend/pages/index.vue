<template>
  <main ref="root" class="landing">
    <LandingJourney />
    <LandingCompare />
    <LandingFeatures />
    <LandingStakes />
  </main>
</template>

<script setup>
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import Lenis from "lenis";
import { BRAND } from "~/utils/brand";

useHead({
  meta: [
    {
      name: "description",
      content: `${BRAND} calcule les émissions de CO₂ de votre mobilité internationale, étape par étape, avec les facteurs de l’ADEME.`,
    },
  ],
  // Sans JavaScript, les chapitres du récit restent lisibles
  noscript: [{ innerHTML: "<style>.journey .note{opacity:1!important;transform:none!important}</style>" }],
});

if (import.meta.client) gsap.registerPlugin(ScrollTrigger, SplitText);

const root = ref(null);

useGsap(root, (mm) => {
  mm.add(MOTION_OK, () => {
    const lenis = new Lenis({ lerp: 0.1 });
    lenis.on("scroll", ScrollTrigger.update);
    const raf = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    // Titres : ligne par ligne. Reste : une montée, décalée d’un voisin à l’autre.
    gsap.utils.toArray("[data-lines]").forEach((el) => {
      SplitText.create(el, {
        type: "lines",
        mask: "lines",
        autoSplit: true,
        onSplit: ({ lines, masks }) => {
          // Le masque couperait le bas des g et des p : on l’agrandit sans décaler les lignes
          gsap.set(lines, { paddingBottom: "0.16em" });
          gsap.set(masks, { marginBottom: "-0.16em" });
          return gsap.from(lines, {
            yPercent: 110,
            stagger: 0.12,
            ease: "power2.out",
            scrollTrigger: { trigger: el, ...REVEAL },
          });
        },
      });
    });
    gsap.utils.toArray("[data-reveal]").forEach((el) => {
      gsap.from(el, {
        y: 60,
        autoAlpha: 0,
        ease: "power2.out",
        scrollTrigger: { trigger: el, ...REVEAL, end: "clamp(top 55%)" },
      });
    });
    gsap.utils.toArray("[data-rise]").forEach((el) => {
      gsap.from(el, {
        yPercent: 45,
        ease: "power2.out",
        scrollTrigger: { trigger: el.parentElement, start: "top bottom", end: "clamp(bottom bottom)", scrub: 0.6 },
      });
    });
    gsap.utils.toArray("[data-words]").forEach((el) => {
      SplitText.create(el, {
        type: "words",
        autoSplit: true,
        onSplit: ({ words }) =>
          gsap.from(words, {
            opacity: 0.16,
            stagger: 0.1,
            ease: "none",
            scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 50%", scrub: 0.4 },
          }),
      });
    });

    // La hauteur bouge (choix de ville, police chargée) : on recale les repères
    let wait;
    const resize = new ResizeObserver(() => {
      clearTimeout(wait);
      wait = setTimeout(() => {
        ScrollTrigger.sort();
        ScrollTrigger.refresh();
      }, 200);
    });
    resize.observe(root.value);

    return () => {
      clearTimeout(wait);
      resize.disconnect();
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  });
});
</script>

<style scoped>
.landing {
  background: #f3fbf7;
  color: var(--ink);
  font-family: var(--font-brand);
}
</style>
