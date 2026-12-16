import { defineConfig } from 'vite'
import { resolve } from 'node:path'

// Entradas HTML independentes publicadas no mesmo Preview.
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: resolve(process.cwd(), 'index.html'),
        ensaios: resolve(process.cwd(), 'ensaios.html'),
        levadas: resolve(process.cwd(), 'levadas.html'),
      },
    },
  },
})
