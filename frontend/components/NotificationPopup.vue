<script setup>
import { Info, AlertTriangle, XCircle, CheckCircle, X } from "lucide-vue-next";

const { current, dismiss } = useNotification();

const ICONS = {
  info: Info,
  warning: AlertTriangle,
  error: XCircle,
  success: CheckCircle,
};
</script>

<template>
  <Teleport to="body">
    <!-- Toujours présent : une zone live ajoutée avec son texte n’est pas annoncée -->
    <div class="notif-zone" role="status">
      <Transition name="notif">
        <div v-if="current" :key="current.id" class="notif glass" :class="current.type">
          <component :is="ICONS[current.type]" :size="21" class="icon" aria-hidden="true" />
          <span class="text">{{ current.message }}</span>
          <button type="button" aria-label="Fermer la notification" @click="dismiss">
            <X :size="17" aria-hidden="true" />
          </button>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>

<style scoped>
.notif-zone {
  position: fixed;
  right: 1.5rem;
  bottom: calc(1.5rem + env(safe-area-inset-bottom, 0px));
  z-index: 10000;
  width: min(24rem, calc(100vw - 1.5rem));
  pointer-events: none;
}

.notif {
  display: flex;
  align-items: flex-start;
  gap: 0.75rem;
  width: 100%;
  padding: 0.85rem 0.85rem 0.85rem 1.1rem;
  border-radius: 22px;
  color: var(--ink);
  font: 500 0.95rem/1.45 var(--font-brand);
  pointer-events: auto;
}

.icon {
  flex: none;
  margin-top: 0.2rem;
  color: var(--leaf);
}
.error .icon {
  color: #b3261e;
}
.warning .icon {
  color: #946200;
}

.text {
  flex: 1;
  min-width: 0;
  padding: 0.15rem 0;
  overflow-wrap: anywhere;
}

button {
  flex: none;
  display: grid;
  place-items: center;
  width: 1.85rem;
  height: 1.85rem;
  border: 0;
  border-radius: 50%;
  background: none;
  color: var(--ink-soft);
  cursor: pointer;
  transition: background-color 0.2s, color 0.2s;
}
@media (hover: hover) {
  button:hover {
    background: rgb(11 107 70 / 0.1);
    color: var(--ink);
  }
}

@media (max-width: 640px) {
  .notif-zone {
    right: 0.75rem;
    bottom: calc(0.75rem + env(safe-area-inset-bottom, 0px));
  }
}

/* Monte depuis le bord bas de l’écran, et repart par là */
.notif-enter-active {
  transition: opacity 0.3s ease, transform 0.5s var(--ease-out);
}
.notif-leave-active {
  position: absolute;
  bottom: 0;
  transition: opacity 0.3s ease, transform 0.3s ease;
}
.notif-enter-from,
.notif-leave-to {
  opacity: 0;
  transform: translateY(calc(100% + 1.5rem));
}
@media (prefers-reduced-motion: reduce) {
  .notif-enter-from,
  .notif-leave-to {
    transform: none;
  }
}
</style>
