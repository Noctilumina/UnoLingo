import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

// Relative base: under Home Assistant Ingress the app lives at
// /api/hassio_ingress/<token>/, so every URL must be relative.
export default defineConfig({
  base: './',
  plugins: [svelte()],
  build: {
    outDir: '../backend/UnoLingo.Api/wwwroot',
    emptyOutDir: true,
  },
  server: {
    proxy: {
      '/api': 'http://localhost:5213',
    },
  },
})
