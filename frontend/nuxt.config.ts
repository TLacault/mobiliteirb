// @ts-nocheck
import { BRAND } from "./utils/brand";

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2026-01-31",
  devtools: { enabled: true },

  css: [
    "~/src/assets/reset.css",
    "~/src/assets/brand.css",
    "~/src/assets/app.css",
  ],

  // Ces écrans dépendent de la session, gardée dans le navigateur : préparés à l'avance,
  // ils ne correspondraient pas à ce que Vue affiche ensuite.
  routeRules: {
    "/dashboard": { ssr: false },
    "/recherche": { ssr: false },
    "/mobilite/**": { ssr: false },
  },

  // Configuration du serveur pour le développement
  devServer: {
    port: 8080,
    host: "0.0.0.0",
  },

  app: {
    baseURL: "/",
    head: {
      title: BRAND,
      link: [
        {
          rel: "preload",
          href: "/fonts/onest-latin.woff2",
          as: "font",
          type: "font/woff2",
          crossorigin: "",
        },
        {
          rel: "icon",
          type: "image/png",
          href: "/favicon/favicon-96x96.png",
          sizes: "96x96",
        },
        { rel: "icon", type: "image/svg+xml", href: "/favicon/favicon.svg" },
        { rel: "shortcut icon", href: "/favicon/favicon.ico" },
        {
          rel: "apple-touch-icon",
          sizes: "180x180",
          href: "/favicon/apple-touch-icon.png",
        },
        { rel: "manifest", href: "/favicon/site.webmanifest" },
      ],
      meta: [
        { name: "apple-mobile-web-app-title", content: BRAND },
        { name: "theme-color", content: "#d3f3e3" },
      ],
    },
  },

  vite: {
    // Préparées au démarrage : sinon Vite les découvre à la première visite et la page tombe en 500
    optimizeDeps: {
      include: ["lucide-vue-next", "gsap", "gsap/ScrollTrigger", "gsap/SplitText", "lenis", "globe.gl", "three"],
    },
    server: {
      hmr: {
        clientPort: 8080,
      },
      // En dev, proxie /api vers le backend local pour que les URLs relatives fonctionnent
      proxy: {
        "/api": process.env.NUXT_DEV_PROXY_TARGET || "http://localhost:3001",
      },
    },
  },

  // Configuration du routeur
  router: {
    options: {
      strict: false,
    },
  },

  // Configuration TypeScript
  typescript: {
    strict: true,
  },
});
