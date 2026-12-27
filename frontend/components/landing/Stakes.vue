<template>
  <div>
    <section class="stakes">
      <p class="statement" data-words>
        Les transports pèsent <b>34 %</b> des émissions de CO₂ en France. En moyenne, chaque
        personne y émet <b>9 tonnes</b> par an. Objectif national d’ici 2030 : <b>moins 55 %</b>.
      </p>
      <p class="source">
        Source :
        <a href="https://www.ecologie.gouv.fr" target="_blank" rel="noopener">ministère de la Transition écologique</a>
      </p>
    </section>

    <section class="end">
      <h2 data-lines>Et votre mobilité, combien pèse-t-elle&nbsp;?</h2>
      <div data-reveal>
        <NuxtLink to="/dashboard" class="pill pill-main">
          Créer ma mobilité <ArrowRight :size="18" aria-hidden="true" />
        </NuxtLink>
      </div>
      <div class="horizon" aria-hidden="true">
        <div data-rise>
          <img src="/globe/horizon.webp" width="2400" height="720" loading="lazy" alt="" />
          <svg viewBox="0 0 2400 720">
            <path pathLength="100" d="M700 345 Q1180 40 1660 365" />
            <path pathLength="100" d="M1330 265 Q1840 90 2190 520" />
          </svg>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup>
import { ArrowRight } from "lucide-vue-next";
</script>

<style scoped>
.stakes {
  max-width: calc(1240px + 3rem);
  margin: 0 auto;
  padding: clamp(6rem, 16vh, 10rem) 1.5rem;
}

.statement {
  max-width: 23ch;
  font-size: clamp(2rem, 5.2vw, 4.4rem);
  font-weight: 600;
  letter-spacing: -0.045em;
  line-height: 1.12;

  & b {
    color: var(--leaf);
    font-weight: 700;
    white-space: nowrap;
  }
}

.source {
  margin-top: 2.2rem;
  color: var(--ink-soft);

  & a {
    color: var(--leaf);
    text-underline-offset: 4px;
  }
}

.end {
  position: relative;
  display: grid;
  justify-items: center;
  overflow: clip;
  padding-top: clamp(5rem, 12vh, 8rem);
  background: linear-gradient(#f3fbf7, #cdf0de);
  text-align: center;
}

h2 {
  max-width: calc(16ch + 3rem);
  padding: 0 1.5rem;
  margin-bottom: 2.2rem;
  font-size: clamp(2.1rem, 5.6vw, 4.6rem);
  font-weight: 650;
  letter-spacing: -0.048em;
  line-height: 1.04;
}

/* Horizon du globe, qui se prolonge dans le footer. L’image est une capture de Globe.client.vue */
.horizon {
  position: relative;
  width: 100%;
  margin-top: clamp(1rem, 4vh, 3rem);
  overflow: clip;

  & > div {
    position: relative;
    left: 50%;
    width: max(100%, 56rem);
    translate: -50% 0;

    /* Assombrit le globe seul (même cercle que l’image), pas le ciel autour */
    &::after {
      content: "";
      position: absolute;
      inset: 0;
      background: linear-gradient(transparent 30%, var(--deep) 98%);
      clip-path: ellipse(81.1% 270.3% at 50% 286.7%);
    }
  }
  & :is(img, svg) {
    display: block;
    width: 100%;
    height: auto;
  }
  & img {
    mask-image: linear-gradient(transparent, #000 17%);
  }
  & svg {
    position: absolute;
    inset: 0;
  }
  & path {
    fill: none;
    stroke: #fff;
    stroke-width: 5;
    stroke-linecap: round;
    stroke-dasharray: 0 200;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .horizon path {
    animation: wake 5s var(--ease-in-out) infinite;

    & + path {
      animation-delay: 2.5s;
    }
  }
}
/* Un trajet part, s’étire, puis rattrape sa destination */
@keyframes wake {
  from {
    stroke-dasharray: 0 200;
    stroke-dashoffset: 0;
  }
  50% {
    stroke-dasharray: 38 200;
    stroke-dashoffset: -30;
  }
  90%,
  to {
    stroke-dasharray: 0 200;
    stroke-dashoffset: -101;
  }
}
</style>
