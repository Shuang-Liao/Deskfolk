import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
export default defineConfig({
  base: './',
  plugins: [vue()],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        assetFileNames(asset) {
          // The desktop template exporter also needs predictable paths inside app.asar.
          const original = asset.originalFileNames.find((name) =>
            /^themes\/(pine|harbor)\/(street|lake|ridge|grove|rooms|cabin|harvest)\.png$/.test(name),
          )
          return original ?? 'assets/[name]-[hash][extname]'
        },
      },
    },
  },
})
