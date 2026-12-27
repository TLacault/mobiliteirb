<script setup>
import { BRAND } from "~/utils/brand";
</script>

<!-- Un trajet qui laisse son sillage sur le globe. Même dessin que /favicon/favicon.svg -->
<template>
  <span class="brand">
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <circle class="world" cx="16" cy="16" r="16" />
      <path class="trail" d="M5 25.4C7 15.2 13.2 7.2 21.9 6.5L23.7 14.3C16.4 14.5 10.3 18.6 5 25.4Z" />
      <circle class="tip" cx="22.8" cy="10.4" r="4" />
    </svg>
    <span>{{ BRAND }}</span>
  </span>
</template>

<style scoped>
.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.6rem;
  font-family: var(--font-brand);
  font-size: 1.3rem;
  font-weight: 700;
  letter-spacing: -0.035em;
  line-height: 1;
}
svg {
  width: 1.9rem;
  height: 1.9rem;
  overflow: visible;
}
.world {
  fill: #0b5a3c;
}
.trail {
  fill: var(--mint);
  transform-origin: 5.600px 23.400px;
}
.tip {
  fill: #fff;
}
.trail,
.tip {
  transition: transform 0.6s var(--ease-out);
}
/* Au survol, le point repart et le sillage s'étire derrière lui */
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .brand:hover .trail {
    animation: trail 0.7s var(--ease-out);
  }
  .brand:hover .tip {
    animation: tip 0.7s var(--ease-out);
  }
}
@keyframes trail {
  from {
    transform: scale(0.15);
  }
}
@keyframes tip {
  from {
    transform: translate(-15px, 11px);
  }
}
</style>
