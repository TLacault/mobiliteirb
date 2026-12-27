<template>
  <nav class="navbar" aria-label="Navigation principale">
    <div class="bar">
      <NuxtLink to="/" class="logo" :aria-label="`${BRAND}, accueil`">
        <BrandMark />
      </NuxtLink>

      <div ref="linksEl" class="links" @mouseleave="moveMarker()" @focusout="moveMarker()">
        <span class="marker" :class="{ on: marker }" :style="marker" aria-hidden="true" />
        <NuxtLink
          v-for="link in navLinks"
          :key="link.path"
          :to="link.path"
          class="link"
          :class="{ here: isHere(link) }"
          :aria-current="isHere(link) ? 'page' : undefined"
          @mouseenter="moveMarker($event.currentTarget)"
          @focus="moveMarker($event.currentTarget)"
        >
          {{ link.name }}
        </NuxtLink>
      </div>

      <div class="account">
        <NuxtLink v-if="!mounted || !isAuthenticated" to="/connexion" class="pill pill-main login" :class="{ off: onAuthPage }">
          Connexion
        </NuxtLink>

        <div v-else class="user-menu">
          <button
            type="button"
            class="user-button"
            aria-haspopup="true"
            :aria-expanded="isMenuOpen"
            @click="toggleMenu"
          >
            <span class="avatar">{{ initials }}</span>
            <span class="user-name">{{ displayName }}</span>
            <ChevronDown class="chevron" :size="18" :class="{ open: isMenuOpen }" />
          </button>

          <Transition name="drop">
            <div v-if="isMenuOpen" class="menu dropdown">
              <div class="who">
                <span class="avatar big">{{ initials }}</span>
                <div>
                  <div class="who-name">{{ displayName }}</div>
                  <div class="who-mail">{{ user?.email }}</div>
                </div>
              </div>
              <NuxtLink to="/dashboard" class="item" @click="closeMenu">
                <Luggage :size="19" /> Mes mobilités
              </NuxtLink>
              <NuxtLink to="/connexion" class="item" @click="closeMenu">
                <CircleUserRound :size="19" /> Mon profil
              </NuxtLink>
              <button type="button" class="item logout" @click="handleLogout">
                <LogOut :size="19" /> Se déconnecter
              </button>
            </div>
          </Transition>
        </div>
      </div>

      <button
        type="button"
        class="burger"
        :class="{ open: isMobileMenuOpen }"
        :aria-expanded="isMobileMenuOpen"
        aria-label="Menu navigation"
        @click.stop="toggleMobileMenu"
      >
        <span /><span />
      </button>

      <Transition name="drop">
        <div v-if="isMobileMenuOpen" class="menu sheet">
          <NuxtLink
            v-if="isAuthenticated"
            to="/connexion"
            class="who"
            @click="closeMobileMenu"
          >
            <span class="avatar big">{{ initials }}</span>
            <div>
              <div class="who-name">{{ displayName }}</div>
              <div class="who-mail">{{ user?.email }}</div>
            </div>
          </NuxtLink>
          <NuxtLink
            v-for="link in navLinks"
            :key="link.path"
            :to="link.path"
            class="item"
            :class="{ here: isHere(link) }"
            @click="closeMobileMenu"
          >
            <component :is="link.icon" :size="19" /> {{ link.name }}
          </NuxtLink>
          <button
            v-if="isAuthenticated"
            type="button"
            class="item logout"
            @click="() => { handleLogout(); closeMobileMenu(); }"
          >
            <LogOut :size="19" /> Se déconnecter
          </button>
          <NuxtLink v-else to="/connexion" class="pill pill-main" @click="closeMobileMenu">
            Connexion
          </NuxtLink>
        </div>
      </Transition>
    </div>
  </nav>
</template>

<script setup>
const { user, isAuthenticated, displayName, initials, logout, checkAuth } = useAuth();
const { last, recall } = useMobility();
const isMenuOpen = ref(false);
const isMobileMenuOpen = ref(false);
// Le HTML du serveur ignore la session : on ne montre le compte qu’une fois la page montée
const mounted = ref(false);
import { BRAND } from "~/utils/brand";
import {
  CircleUserRound,
  LogOut,
  ChevronDown,
  Home,
  Earth,
  Luggage,
  Route,
} from "lucide-vue-next";

// La dernière mobilité ouverte garde son onglet
const navLinks = computed(() => [
  { name: "Accueil", path: "/", icon: Home },
  { name: "Mes mobilités", path: "/dashboard", icon: Luggage },
  ...(isAuthenticated.value && last.value
    ? [{ name: last.value.name, path: `/mobilite/${last.value.id}/trajets`, icon: Route }]
    : []),
  { name: "Explorer", path: "/recherche", icon: Earth },
]);
const isHere = (link) =>
  link.path.startsWith("/mobilite/") ? route.path.startsWith(link.path.replace("trajets", "")) : route.path === link.path;

onMounted(async () => {
  mounted.value = true;
  recall();
  await checkAuth();
});

// Pastille qui glisse sous le lien survolé, puis revient sur la page active
const route = useRoute();
// Sur les pages de connexion, le bouton de la navbar ferait doublon
const onAuthPage = computed(() => /^\/(connexion|auth)\b/.test(route.path));
const linksEl = ref(null);
const marker = ref(null);
const moveMarker = (link) => {
  const el = link ?? linksEl.value?.querySelector(".here");
  marker.value = el?.offsetWidth
    ? { transform: `translateX(${el.offsetLeft}px)`, width: `${el.offsetWidth}px` }
    : null;
};
watch([() => route.path, navLinks], () => moveMarker(), { flush: "post" });
onMounted(async () => {
  moveMarker();
  await document.fonts?.ready;
  moveMarker();
});

const toggleMenu = () => {
  isMenuOpen.value = !isMenuOpen.value;
};

const closeMenu = () => {
  isMenuOpen.value = false;
};

const toggleMobileMenu = () => {
  isMobileMenuOpen.value = !isMobileMenuOpen.value;
  if (isMobileMenuOpen.value) isMenuOpen.value = false;
};

const closeMobileMenu = () => {
  isMobileMenuOpen.value = false;
};

const handleLogout = () => {
  closeMenu();
  logout();
};

onMounted(() => {
  const handleClickOutside = (event) => {
    const path = event.composedPath();
    const isInsideUserMenu = path.some((el) =>
      el?.classList?.contains?.("user-menu")
    );
    const isInsideNavbar = path.some((el) =>
      el?.classList?.contains?.("navbar")
    );

    if (!isInsideUserMenu) isMenuOpen.value = false;
    if (!isInsideNavbar) isMobileMenuOpen.value = false;
  };

  const handleEscape = (event) => {
    if (event.key !== "Escape") return;
    isMenuOpen.value = false;
    isMobileMenuOpen.value = false;
  };

  document.addEventListener("click", handleClickOutside);
  document.addEventListener("keydown", handleEscape);

  onUnmounted(() => {
    document.removeEventListener("click", handleClickOutside);
    document.removeEventListener("keydown", handleEscape);
  });
});
</script>

<style scoped>
/* 73px de haut : les pages et popups de l’application comptent dessus */
.navbar {
  position: sticky;
  top: 0;
  z-index: 1000;
  height: 73px;
  padding: 8px 1.5rem 0;
  font-family: var(--font-brand);
  pointer-events: none;
}

.bar {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  max-width: 1240px;
  height: 58px;
  margin: 0 auto;
  padding: 0 0.5rem 0 1rem;
  color: var(--ink);
  pointer-events: auto;

  /* Le verre est sur ::before : un flou sur .bar empêcherait celui du menu déroulant */
  &::before {
    content: "";
    position: absolute;
    inset: 0;
    z-index: -1;
    border-radius: 999px;
    background: linear-gradient(rgb(255 255 255 / 0.78), rgb(250 255 252 / 0.6));
    -webkit-backdrop-filter: blur(20px) saturate(180%);
    backdrop-filter: blur(20px) saturate(180%);
    box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.95),
      0 1px 2px rgb(var(--shadow) / 0.07), 0 14px 34px -16px rgb(var(--shadow) / 0.32);
  }
}

.logo {
  display: flex;
  justify-self: start;
  color: inherit;
  text-decoration: none;
  border-radius: 999px;
}

/* ---------- Liens ---------- */
.links {
  position: relative;
  display: flex;
}

.marker {
  position: absolute;
  inset: 0 auto 0 0;
  z-index: -1;
  border-radius: 999px;
  background: rgb(11 107 70 / 0.1);
  opacity: 0;
  transition: transform 0.45s var(--ease-out), width 0.45s var(--ease-out), opacity 0.25s;

  &.on {
    opacity: 1;
  }
}

.link {
  max-width: 13rem;
  overflow: hidden;
  padding: 0.55rem 1.15rem;
  border-radius: 999px;
  color: var(--ink-soft);
  font-size: 0.97rem;
  font-weight: 500;
  line-height: 1.4;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.25s;

  &:hover,
  &.here {
    color: var(--leaf);
  }
}

/* ---------- Compte ---------- */
.account {
  justify-self: end;
}

.login {
  height: 2.65rem;
  padding: 0 1.35rem;
  font-size: 0.95rem;
}

.login.off {
  visibility: hidden;
}

.user-menu {
  position: relative;
}

.user-button {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  padding: 0.25rem 0.8rem 0.25rem 0.25rem;
  border-radius: 999px;
  color: inherit;
  transition: background-color 0.25s;

  &:hover,
  &[aria-expanded="true"] {
    background: rgb(11 107 70 / 0.1);
  }
}

.avatar {
  display: grid;
  place-items: center;
  flex-shrink: 0;
  width: 2.15rem;
  height: 2.15rem;
  border-radius: 50%;
  background: var(--leaf);
  color: #fff;
  font-size: 0.82rem;
  font-weight: 650;

  &.big {
    width: 2.75rem;
    height: 2.75rem;
    font-size: 1rem;
  }
}

.user-name {
  max-width: 11rem;
  overflow: hidden;
  font-size: 0.95rem;
  font-weight: 550;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.chevron {
  transition: transform 0.35s var(--ease-out);

  &.open {
    transform: rotate(180deg);
  }
}

/* ---------- Menus (compte et mobile) ---------- */
.menu {
  position: absolute;
  top: calc(100% + 0.75rem);
  right: 0;
  display: grid;
  gap: 0.15rem;
  padding: 0.6rem;
  border-radius: var(--r-panel);
  background: linear-gradient(rgb(255 255 255 / 0.88), rgb(248 254 251 / 0.8));
  -webkit-backdrop-filter: blur(24px) saturate(180%);
  backdrop-filter: blur(24px) saturate(180%);
  box-shadow: inset 0 1px 0 #fff, 0 28px 60px -20px rgb(var(--shadow) / 0.45);
  transform-origin: 85% 0;
}

.dropdown {
  width: 18rem;
}

.sheet {
  left: 0;
}

.who {
  display: flex;
  align-items: center;
  gap: 0.8rem;
  padding: 0.6rem 0.7rem 0.9rem;
  color: inherit;
  text-decoration: none;

  & > div {
    min-width: 0;
  }
}

.who-name {
  font-weight: 650;
}

.who-mail {
  overflow: hidden;
  color: var(--ink-soft);
  font-size: 0.85rem;
  text-overflow: ellipsis;
}

.item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  width: 100%;
  min-height: 2.9rem;
  padding: 0 0.9rem;
  border-radius: 1.3rem;
  color: var(--ink);
  font-weight: 500;
  text-align: left;
  text-decoration: none;
  transition: background-color 0.2s, color 0.2s;

  @media (hover: hover) {
    &:hover {
      background: rgb(11 107 70 / 0.08);
    }
  }
}

.sheet .here {
  background: rgb(11 107 70 / 0.1);
  color: var(--leaf);
}

.logout {
  color: #b3261e;

  @media (hover: hover) {
    &:hover {
      background: rgb(179 38 30 / 0.08);
    }
  }
}

.sheet .pill {
  margin-top: 0.4rem;
}

/* ---------- Burger ---------- */
.burger {
  display: none;
  justify-self: end;
  position: relative;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 50%;

  & span {
    position: absolute;
    left: 0.8rem;
    right: 0.8rem;
    top: calc(50% - 1px);
    height: 2px;
    border-radius: 2px;
    background: var(--ink);
    transform: translateY(-4px);
    transition: transform 0.35s var(--ease-out);

    & + span {
      transform: translateY(4px);
    }
  }
  &.open span {
    transform: rotate(45deg);

    & + span {
      transform: rotate(-45deg);
    }
  }
}

.navbar :is(a, button):focus-visible {
  outline: 2px solid var(--leaf);
  outline-offset: 2px;
}

.drop-enter-active {
  transition: opacity 0.25s, transform 0.4s var(--ease-out);
}
.drop-leave-active {
  transition: opacity 0.15s, transform 0.15s ease-in;
}
.drop-enter-from,
.drop-leave-to {
  opacity: 0;
  transform: translateY(-10px) scale(0.96);
}

@media (max-width: 768px) {
  .navbar {
    padding-inline: 1rem;
  }
  .bar {
    grid-template-columns: 1fr auto;
  }
  .links,
  .account {
    display: none;
  }
  .burger {
    display: block;
  }
}

@media (prefers-reduced-transparency: reduce) {
  .bar::before,
  .menu {
    background: #fbfefc;
    -webkit-backdrop-filter: none;
    backdrop-filter: none;
  }
}
</style>
