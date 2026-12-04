export default defineNuxtConfig({
  compatibilityDate: "2026-01-01",
  modules: ["@vite-pwa/nuxt"],
  pwa: {
    registerType: "autoUpdate",
    manifest: {
      name: "Project application",
      short_name: "Project",
      description: "The project application",
      display: "standalone",
      start_url: "/",
    },
  },
});
