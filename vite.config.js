import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Rutas relativas: el sitio funciona igual en la raíz de un dominio o adentro de una carpeta.
/** Las apps que enseñan una vista previa piden la imagen con su dirección completa. Se dice al construir: VITE_SITIO=https://… */
const ligasEnteras = () => {
  const sitio = process.env.VITE_SITIO?.replace(/\/?$/, '/')
  const ind = process.env.VITE_INDICE
  return {
    name: 'ligas-enteras',
    transformIndexHtml(h) {
      if (ind) h = h.replaceAll('href="../"', `href="../${ind}"`)
      return sitio ? h.replace(/(property="og:image" content=")(?:\.\.?\/)+/g, `$1${sitio}`) : h
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [ligasEnteras(), react()],
  build: {
    target: 'es2022',
    rollupOptions: {
      input: {
        pagina: resolve(import.meta.dirname, 'index.html'),
        sigue: resolve(import.meta.dirname, 'sigue/index.html'),
        regalo: resolve(import.meta.dirname, 'l/index.html'),
        panel: resolve(import.meta.dirname, 'panel/index.html'),
        presenta: resolve(import.meta.dirname, 'presenta/index.html'),
      },
    },
  },
})
