<script setup>
import { ArrowUpRight, Github, Linkedin } from "lucide-vue-next";
import { BRAND } from "~/utils/brand";

const navLinks = [
  { name: "Accueil", path: "/" },
  { name: "Mes mobilités", path: "/dashboard" },
  { name: "Explorer", path: "/recherche" },
  { name: "Connexion", path: "/connexion" },
];

const developers = [
  { name: "Tim Lacault", url: "https://linkedin.com/in/tim-lacault/" },
  { name: "Eve Turchet", url: "https://linkedin.com/in/eve-turchet/" },
  {
    name: "Margaux Lopez",
    url: "https://linkedin.com/in/margaux-lopez-ing%C3%A9nieur-info/",
  },
  { name: "Yoann Moresco", url: "https://linkedin.com/in/yoannmoresco/" },
  {
    name: "Mano Domingo",
    url: "https://linkedin.com/in/mano-domingo-753050333/",
  },
];

const route = useRoute();
const year = new Date().getFullYear();
</script>

<template>
  <!-- Sur l’accueil, le globe se fond dans le footer ; ailleurs, il arrive en panneau arrondi -->
  <footer class="footer" :class="{ sheet: route.path !== '/' }">
    <div class="inner">
      <nav aria-label="Pages du site">
        <ul class="pages">
          <li v-for="link in navLinks" :key="link.path" class="up">
            <NuxtLink :to="link.path">
              <span>{{ link.name }}</span>
              <ArrowUpRight aria-hidden="true" />
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <div class="side">
        <h2 class="up">L’équipe</h2>
        <ul class="team">
          <li v-for="dev in developers" :key="dev.name" class="up">
            <a :href="dev.url" target="_blank" rel="noopener">
              {{ dev.name }}<Linkedin :size="18" aria-label="sur LinkedIn" />
            </a>
          </li>
          <li class="up">
            <a href="https://github.com/TLacault/mobiliteirb" target="_blank" rel="noopener">
              Code source<Github :size="18" aria-label="sur GitHub" />
            </a>
          </li>
        </ul>
        <p class="about up">
          Outil pédagogique pour estimer le CO₂ des mobilités internationales des élèves de
          l’ENSEIRB-MATMECA. Résultats indicatifs, calculés avec les facteurs
          <a href="https://impactco2.fr" target="_blank" rel="noopener">ADEME Impact CO₂</a>. Chiffres clés :
          <a href="https://www.ecologie.gouv.fr" target="_blank" rel="noopener">ecologie.gouv.fr</a>.
        </p>
      </div>
    </div>

    <FooterWake class="word" />

    <p class="legal">
      <span>© {{ year }} {{ BRAND }}</span>
      <span>Projet de fin d’année, 2ᵉ année informatique, ENSEIRB-MATMECA</span>
    </p>
  </footer>
</template>

<style scoped>
.footer {
  position: relative;
  overflow: clip;
  background: radial-gradient(75% 60% at 50% 104%, #10694a, transparent) var(--deep);
  color: #b9d3c7;
  font-family: var(--font-brand);
}
.sheet {
  border-radius: var(--r-panel) var(--r-panel) 0 0;
}

.inner {
  display: grid;
  grid-template-columns: minmax(0, 0.75fr) minmax(0, 1.25fr);
  gap: 3rem;
  align-items: end;
  max-width: calc(1240px + 3rem);
  margin: 0 auto;
  padding: 3.75rem 1.5rem 2.75rem;
}

ul {
  list-style: none;
}

/* ---------- Pages ---------- */
.pages {
  margin-left: -0.04em;
  font-size: clamp(2.9rem, 4.6vw, 4rem);
  font-weight: 650;
  letter-spacing: -0.05em;
  line-height: 1.12;

  & a {
    display: inline-flex;
    align-items: center;
    gap: 0.18em;
    color: #fff;
    text-decoration: none;
    transition: color 0.35s;
  }
  & svg {
    width: 0.72em;
    height: 0.72em;
    color: var(--mint);
    opacity: 0;
    transform: translate(-0.35em, 0.35em);
    transition: opacity 0.25s, transform 0.45s var(--ease-out);
  }
  & :is(a:hover, a:focus-visible) svg {
    opacity: 1;
    transform: none;
  }
  & .router-link-exact-active {
    color: var(--mint);
  }
}
@media (hover: hover) {
  /* Le lien survolé reste seul en lumière */
  .pages:has(a:hover) a:not(:hover) {
    color: #5d8574;
  }
}

/* ---------- Équipe ---------- */
h2 {
  margin-bottom: 1rem;
  color: #fff;
  font-size: 1.15rem;
  font-weight: 600;
  letter-spacing: -0.02em;
}

.team {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.6rem;

  & a {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    height: 3.75rem;
    padding: 0 1.2rem;
    overflow: clip;
    isolation: isolate;
    border-radius: var(--r-inner);
    background: linear-gradient(155deg, rgb(255 255 255 / 0.13), rgb(255 255 255 / 0.06));
    box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.1);
    color: #fff;
    font-weight: 550;
    text-decoration: none;
    white-space: nowrap;
    transition: color 0.3s, transform 0.25s var(--ease-out);

    /* Vague menthe qui monte au survol */
    &::before {
      content: "";
      position: absolute;
      inset: 0;
      z-index: -1;
      background: var(--mint);
      border-radius: 50% 50% 0 0 / 40% 40% 0 0;
      transform: translateY(102%);
      transition: transform 0.5s var(--ease-out), border-radius 0.5s var(--ease-out);
    }
    &:active {
      transform: scale(0.97);
    }
  }
  & svg {
    flex-shrink: 0;
    color: var(--mint);
    transition: color 0.3s;
  }
  & a:focus-visible {
    color: var(--ink);
  }
  & a:focus-visible::before {
    border-radius: 0;
    transform: none;
  }
  & a:focus-visible svg {
    color: var(--ink);
  }
}
@media (hover: hover) {
  .team a:hover {
    color: var(--ink);

    &::before {
      border-radius: 0;
      transform: none;
    }
    & svg {
      color: var(--ink);
    }
  }
}

.about {
  max-width: 68ch;
  margin-top: 1.6rem;
  font-size: 0.97rem;
  line-height: 1.65;

  & a {
    color: #fff;
    text-decoration-color: rgb(127 232 185 / 0.5);
    text-underline-offset: 4px;
    transition: text-decoration-color 0.25s;

    &:hover {
      text-decoration-color: var(--mint);
    }
  }
}

/* ---------- Nom et mentions ---------- */
.word {
  width: calc(100% - 3rem);
  max-width: 1240px;
  margin: 0 auto;
}

.legal {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem 2rem;
  max-width: calc(1240px + 3rem);
  margin: 0 auto;
  padding: 1.5rem;
  color: #c5e2d5;
  font-size: 0.87rem;
}

.footer a:focus-visible {
  outline: 2px solid var(--mint);
  outline-offset: 3px;
  border-radius: var(--r-inner);
}

/* Chaque élément monte en entrant à l’écran, et a fini dès qu’il y est en entier */
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .up {
      animation: up linear both;
      animation-timeline: view();
      animation-range: entry 0% entry 260%;
    }
  }
}
@keyframes up {
  from {
    opacity: 0;
    transform: translateY(2.5rem);
  }
}

/* Les mentions se logent sous « Silla », à gauche de la queue du g */
@media (min-width: 961px) {
  .legal {
    margin-top: -2.9rem;
    padding: 0 1.5rem 1.75rem;
    pointer-events: none;
  }
}

@media (max-width: 960px) {
  .inner {
    grid-template-columns: minmax(0, 1fr);
    padding-top: 3.5rem;
  }
}

@media (max-width: 620px) {
  .team {
    grid-template-columns: 1fr 1fr;
    gap: 0.5rem;

    & a {
      gap: 0.4rem;
      padding: 0 0.9rem;
      font-size: 0.93rem;
    }
  }
}
</style>
