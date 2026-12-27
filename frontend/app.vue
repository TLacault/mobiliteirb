<template>
  <div>
    <Navbar />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
    <Footer v-if="route.meta.layout !== 'app'" />
    <NotificationPopup />
  </div>
</template>

<script setup>
import Footer from "./components/Footer.vue";
import NotificationPopup from "./components/NotificationPopup.vue";
import { BRAND } from "./utils/brand";

const route = useRoute();

// Configuration globale de l'application
useHead({
  htmlAttrs: { lang: "fr" },
  titleTemplate: BRAND,
  meta: [
    { charset: "utf-8" },
    { name: "viewport", content: "width=device-width, initial-scale=1" },
  ],
});
</script>
