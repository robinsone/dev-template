export default defineNuxtConfig({
  compatibilityDate: "2026-01-01",
  modules: ["@vite-pwa/nuxt"],
  pwa: {
    registerType: "autoUpdate",
    manifest: {
      name: "{{PROJECT_NAME}}",
      short_name: "{{PROJECT_NAME}}",
      description: "{{PROJECT_NAME}} application",
      display: "standalone",
      start_url: "/",
      icons: [
        {
          src: "/icon.svg",
          sizes: "any",
          type: "image/svg+xml",
          purpose: "any maskable",
        },
      ],
    },
  },
});
