import { defineConfig } from 'vite'
import { resolve } from 'node:path'

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        viewer: resolve(import.meta.dirname, 'index.html'),
        companion: resolve(import.meta.dirname, 'companion.html'),
      },
    },
  },
})
