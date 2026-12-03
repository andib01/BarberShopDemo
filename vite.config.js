import { defineConfig } from 'vite'
import { resolve } from 'node:path'

// Two entry points: the public site and the small admin area.
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        admin: resolve(__dirname, 'admin.html')
      }
    }
  }
})
