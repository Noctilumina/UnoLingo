import { svelte } from '@sveltejs/vite-plugin-svelte'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

// The add-on's version, shown in Profiel.
const version = readFileSync(new URL('../config.yaml', import.meta.url), 'utf8').match(/^version: "?([^"\n]+)/m)?.[1] ?? 'dev'

// Relative base: under Home Assistant Ingress the app lives at
// /api/hassio_ingress/<token>/, so every URL must be relative.
export default defineConfig({
  base: './',
  plugins: [svelte()],
  define: { __APP_VERSION__: JSON.stringify(version) },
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
