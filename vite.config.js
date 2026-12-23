import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Rutas relativas: el sitio funciona igual en la raíz de un dominio o adentro de una carpeta.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        pagina: resolve(import.meta.dirname, 'index.html'),
        sigue: resolve(import.meta.dirname, 'sigue/index.html'),
        regalo: resolve(import.meta.dirname, 'l/index.html'),
        panel: resolve(import.meta.dirname, 'panel/index.html'),
      },
    },
  },
})
