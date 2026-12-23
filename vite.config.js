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
      if (ind) h = h.replaceAll('href="../"', `href="../${ind}"`).replaceAll('href="letras/"', `href="letras/${ind}"`)
      if (!sitio) return h
      h = h.replace(/(property="og:image" content=")(?:\.\.?\/)+/g, `$1${sitio}`).replace('"image":"./', `"url":"${sitio}","image":"${sitio}`)
      return h.includes('ld+json') ? h.replace('</head>', `<link rel="canonical" href="${sitio}">\n</head>`) : h
    },
    // lo que leen los buscadores: qué hay, y a qué no entrar
    generateBundle() {
      const no = ['panel/', 'sigue/', 'l/', 'presenta/'].map((c) => `Disallow: ${new URL(c, sitio || 'https://x/').pathname}`).join('\n')
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\n${no}\n${sitio ? `\nSitemap: ${sitio}sitemap.xml\n` : ''}` })
      if (sitio) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['', 'letras/'].map((r) => `  <url><loc>${sitio}${r}</loc></url>`).join('\n')}\n</urlset>\n` })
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
        letras: resolve(import.meta.dirname, 'letras/index.html'),
      },
    },
  },
})
