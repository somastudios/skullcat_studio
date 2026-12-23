import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import sitio from './herramientas/sitio.mjs'

const hoja = (r) => resolve(import.meta.dirname, r, 'index.html')
export default defineConfig({
  base: './', // rutas relativas: funciona igual en la raíz de un dominio o adentro de una carpeta
  plugins: [sitio(), react()],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 620, // la escena 3D llega después de que ya se puede leer
    rollupOptions: { input: { pagina: hoja('.'), sigue: hoja('sigue'), regalo: hoja('l'), panel: hoja('panel'), presenta: hoja('presenta'), letras: hoja('letras') } },
  },
})
